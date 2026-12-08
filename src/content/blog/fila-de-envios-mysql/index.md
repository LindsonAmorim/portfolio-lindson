---
title: "Como enviar em massa sem duplicar mensagens"
description: "Uma fila com Node.js e MySQL que aceita pausa e retomada."
date: "Dec 8 2026"
---

Disparar uma campanha para milhares de contatos parece um `for` com uma chamada de API dentro. Funciona no teste com dez números. Em produção aparecem as perguntas difíceis: e se o processo cair no meio? E se alguém quiser pausar? E se dois workers pegarem o mesmo contato?

Campanhas em massa são o assunto do [ZL Send](/projects/zl-send), um dos produtos em que trabalho. O código abaixo não é o do produto. É uma versão reduzida, escrita para este artigo, que mostra a ideia central: **a fila pode ser uma tabela do banco que você já usa.**

## A tabela

Cada linha é uma mensagem para um contato, e o status diz em que ponto ela está.

```sql
CREATE TABLE campanhas (
  id     BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  status ENUM('ativa', 'pausada') NOT NULL DEFAULT 'ativa'
);

CREATE TABLE envios (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  campanha_id  BIGINT UNSIGNED NOT NULL,
  telefone     VARCHAR(20) NOT NULL,
  status       ENUM('pendente', 'enviando', 'enviado', 'falhou')
               NOT NULL DEFAULT 'pendente',
  reservado_em DATETIME NULL,
  erro         VARCHAR(500) NULL,
  UNIQUE KEY um_por_telefone (campanha_id, telefone),
  KEY fila (campanha_id, status, id)
);
```

A chave única resolve a primeira duplicação, a da planilha com o mesmo número em duas linhas. O índice `fila` deixa o banco achar os próximos pendentes sem ler a tabela inteira.

## O erro mais comum

O caminho natural é buscar os pendentes e depois marcar como "enviando". Com um worker só, tudo bem. Com vários, há um intervalo entre o `SELECT` e o `UPDATE` em que todos enxergam as mesmas linhas.

Em um teste com 1.000 contatos e três workers começando juntos, essa versão fez 3.000 envios. Cada pessoa teria recebido a mensagem três vezes.

## Reservar antes de enviar

A correção é buscar e marcar na mesma transação, travando as linhas escolhidas:

```js
async function reservarLote(pool, campanhaId, tamanho) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [envios] = await conn.query(
      `SELECT id, telefone
         FROM envios
        WHERE campanha_id = ? AND status = 'pendente'
        ORDER BY id
        LIMIT ?
        FOR UPDATE SKIP LOCKED`,
      [campanhaId, tamanho],
    );

    if (envios.length > 0) {
      await conn.query(
        `UPDATE envios
            SET status = 'enviando', reservado_em = NOW()
          WHERE id IN (?)`,
        [envios.map((envio) => envio.id)],
      );
    }

    await conn.commit();
    return envios;
  } catch (erro) {
    await conn.rollback();
    throw erro;
  } finally {
    conn.release();
  }
}
```

O `FOR UPDATE` trava as linhas lidas. O `SKIP LOCKED` faz os outros workers pularem essas linhas em vez de esperar por elas, e cada um sai com um lote diferente. No mesmo teste, foram 1.000 envios para 1.000 contatos, com três e também com dez workers.

A chamada à API fica **fora** da transação. Se ela ficasse dentro, uma resposta lenta seguraria a trava e a conexão com o banco.

**Confira a versão do servidor antes de adotar.** O `SKIP LOCKED` existe no MySQL a partir do 8.0.1. O MariaDB 10.4, que vem em instalações do XAMPP, recusa o comando com erro de sintaxe.

## Ritmo, pausa e retomada

Com a reserva pronta, o worker é um laço curto:

```js
async function processarCampanha(pool, campanhaId, enviar, ritmo) {
  const { tamanho, intervalo } = ritmo;

  while (await estaAtiva(pool, campanhaId)) {
    const lote = await reservarLote(pool, campanhaId, tamanho);
    if (lote.length === 0) return;

    await Promise.all(
      lote.map((envio) => processarEnvio(pool, envio, enviar)),
    );
    await esperar(intervalo);
  }
}
```

A função `estaAtiva` lê o status da campanha, `processarEnvio` chama a API e grava o resultado, e `esperar` é um `setTimeout` dentro de uma Promise.

- **Pausar** é mudar o status da campanha. Cada worker termina o lote que já reservou e para.
- **Retomar** é voltar o status e iniciar os workers. Os pendentes continuam lá.
- **O ritmo** sai do tamanho do lote e do intervalo, multiplicado pelo número de workers. Se o limite da API é por conta, some todos eles.

## E se o processo cair no meio?

As linhas do lote ficam presas em "enviando", e o banco não sabe dizer se a mensagem saiu. Talvez a API tenha recebido o pedido e o processo tenha caído antes de gravar a resposta. O mesmo vale para um timeout: ele não prova que o envio falhou.

Dá para encontrar essas linhas pelo horário da reserva:

```sql
SELECT id, telefone
  FROM envios
 WHERE status = 'enviando'
   AND reservado_em < NOW() - INTERVAL 10 MINUTE;
```

O que fazer com elas é decisão de negócio:

- **Reenviar** garante que todos recebam, mas alguém pode receber duas vezes.
- **Não reenviar** garante que ninguém receba duas vezes, mas alguém pode ficar sem.

Para uma promoção, costuma ser melhor não reenviar. Para um aviso importante, a repetição incomoda menos que o silêncio. Se a API aceitar uma chave de idempotência, use: ela permite repetir o pedido sem repetir o efeito.

## Quando trocar por uma fila de verdade

RabbitMQ, SQS e BullMQ existem por bons motivos: volume muito alto, muitos tipos de tarefa, novas tentativas com espera crescente. Mas cada um é mais um serviço para instalar, monitorar e atualizar.

Se o banco já está lá e dá conta do volume, uma tabela com a trava certa vai longe. E ainda responde com um `SELECT` à pergunta que o cliente sempre faz: "quantas já foram?"

**Para ler mais:** [leituras com trava no manual do MySQL](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html), em inglês.
