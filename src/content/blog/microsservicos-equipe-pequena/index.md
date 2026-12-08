---
title: "Microsserviços em equipe pequena: quando separar"
description: "O que se paga ao dividir um sistema e os sinais de que chegou a hora."
date: "Dec 8 2026"
---

Microsserviços resolvem um problema real: muita gente mexendo no mesmo sistema e um time travando o outro. Uma equipe de três pessoas raramente tem esse problema. Ainda assim, há casos em que separar uma parte vale a pena, mesmo com pouca gente.

A questão não é ser contra ou a favor. É saber o que se paga e o que se recebe.

## O que se paga

Ao tirar um módulo de dentro do sistema e colocar em outro serviço, uma chamada de função vira uma chamada de rede. Isso traz uma lista de tarefas novas:

- **Falhas parciais.** O outro serviço pode estar fora do ar, lento, ou ter feito o trabalho sem conseguir responder.
- **Dados espalhados.** O que era uma transação no banco vira uma combinação entre dois bancos, com um momento em que eles discordam.
- **Deploys que dependem de ordem.** Mudar o formato de um campo exige que a versão antiga e a nova convivam por um tempo.
- **Operação multiplicada.** Cada serviço tem log, monitoramento, backup, variáveis de ambiente e atualização de segurança.

Em uma empresa grande, há times para dividir isso. Em uma equipe pequena, são as mesmas pessoas que desenvolvem, atendem o cliente e cuidam do servidor.

Martin Fowler chama esse custo de [microservice premium](https://martinfowler.com/bliki/MicroservicePremium.html), e recomenda [começar pelo monólito](https://martinfowler.com/bliki/MonolithFirst.html) na maioria dos casos.

## Sinais de que vale separar

Alguns motivos se sustentam mesmo com pouca gente:

1. **O ritmo de trabalho é outro.** Um processo que envia mensagens ou gera relatórios por horas não deveria disputar memória com a tela que o usuário está usando.
2. **A falha precisa ficar isolada.** Se a integração com um sistema externo cair, o resto tem que continuar de pé.
3. **A tecnologia certa é outra.** O sistema principal está em PHP, mas a tarefa pede uma biblioteca que só existe em Python ou Node.js.
4. **Mais de um produto usa a mesma coisa.** Emissão de nota ou envio de mensagem, por exemplo, quando dois sistemas já precisam dela hoje. "Talvez um dia precisem" não conta.

## Sinais de que ainda não

- O motivo é "o código está bagunçado". Separar espalha a bagunça pela rede, onde ela é mais difícil de arrumar.
- Os dois serviços precisam ler e gravar nas mesmas tabelas.
- Toda mudança em um obriga a mudar o outro no mesmo dia.

Os dois últimos descrevem o monólito distribuído: todos os custos de separar, sem a independência que justificaria o trabalho.

## O meio do caminho

Entre o sistema único e dez serviços, há duas opções que costumam bastar.

**Organizar por dentro.** Cada módulo tem sua pasta, suas tabelas e algumas funções públicas. O módulo de pedidos não lê a tabela do financeiro; ele pede ao financeiro. Se um dia for preciso separar, o corte já está marcado.

**Separar só o trabalho pesado.** O sistema continua inteiro e um worker, em outro processo, consome uma fila. O código pode até ficar no mesmo repositório. Isso já atende aos dois primeiros sinais da lista, o ritmo diferente e a falha isolada. Em [outro artigo](/blog/fila-de-envios-mysql) mostro uma fila dessas usando só o MySQL.

## Cinco perguntas antes de separar

1. Qual problema de hoje isso resolve?
2. O que acontece com o usuário quando o novo serviço estiver fora do ar?
3. Quem é o dono de cada tabela?
4. Dá para publicar um sem publicar o outro?
5. Quem vai ser avisado quando ele parar, e como?

Se a primeira não tiver uma resposta concreta, as outras podem esperar.

A arquitetura boa para uma equipe pequena é a que ela consegue manter em uma semana ruim: com alguém de férias, um cliente parado e um prazo vencendo.
