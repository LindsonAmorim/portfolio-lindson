---
title: "Por que o timer atrasa quando você troca de aba"
description: "O que o Chrome faz com o setInterval e como contar o tempo certo."
date: "Dec 8 2026"
---

O [Fasiko](/projects/fasiko) é um timer de foco que fiz com o método 52/17: 52 minutos de trabalho, 17 de descanso. A ideia é iniciar, trocar de aba e trabalhar. E é justamente ao trocar de aba que um timer desses começa a errar.

## O jeito direto

Quase todo timer começa assim, e o do Fasiko também:

```js
let restante = 52 * 60;

setInterval(() => {
  restante = restante - 1;
}, 1000);
```

O código supõe que a função roda a cada segundo. Só que o `setInterval` não promete isso. Ele promete tentar, e o navegador pode atrasar a chamada para economizar bateria e processador.

## O que o Chrome faz

Com a página visível, nada muda. Com ela escondida e sem tocar som, há duas fases, [descritas pela equipe do Chrome](https://developer.chrome.com/blog/timer-throttling-in-chrome-88):

1. **Nos primeiros 5 minutos**, os timers são verificados uma vez por segundo.
2. **Depois disso**, os que se repetem passam a ser verificados uma vez por minuto.

Na segunda fase, o código acima desconta um segundo a cada minuto.

## Medindo

Um teste no Chrome 158, com as duas páginas escondidas por cerca de 10 minutos:

| | Tempo contado |
| --- | --- |
| Relógio | 10 min 09 s |
| `setInterval` simples | 5 min 05 s |
| Fasiko | 5 min 22 s |

O contador simples foi bem até os 5 minutos e praticamente parou. O Fasiko errou de outro jeito: andou na metade da velocidade desde o começo. Nesse ritmo, 52 minutos de foco levariam cerca de 1 hora e 44.

A diferença está no React. A cada segundo, o estado muda, o `useEffect` limpa o intervalo e cria outro. O novo nasce alguns milissegundos depois da verificação do Chrome, então ainda não venceu quando chega a próxima, e só roda na seguinte. Um segundo contado a cada dois.

## Guarde o fim, não a contagem

A correção é parar de contar chamadas. Ao iniciar, calcule a hora em que o timer termina. Depois, a cada atualização, pergunte ao relógio quanto falta:

```js
function criarTimer({ duracao, aoAtualizar, aoTerminar }) {
  let restante = duracao; // em milissegundos
  let fim = 0;
  let intervalo = null;

  function atualizar() {
    const falta = Math.max(0, fim - Date.now());
    aoAtualizar(Math.ceil(falta / 1000));

    if (falta === 0) {
      pausar();
      aoTerminar();
    }
  }

  function iniciar() {
    if (intervalo) return;
    fim = Date.now() + restante;
    intervalo = setInterval(atualizar, 250);
    document.addEventListener("visibilitychange", atualizar);
  }

  function pausar() {
    if (!intervalo) return;
    restante = Math.max(0, fim - Date.now());
    clearInterval(intervalo);
    intervalo = null;
    document.removeEventListener("visibilitychange", atualizar);
  }

  return { iniciar, pausar };
}
```

O `setInterval` continua ali, mas só para redesenhar a tela. Se ele atrasar, a próxima chamada mostra o valor certo. O `visibilitychange` atualiza o número assim que a pessoa volta para a aba.

## Falta o aviso sonoro

A conta ficou certa, mas o fim ainda depende de uma chamada que pode demorar até um minuto. No teste, um timer de 6 min 20 s só avisou aos 7 min 20 s. Para quem está esperando o som para descansar, é muito.

Um Web Worker resolve, porque o timer dele não entrou nessa limitação:

```js
// aviso-worker.js
let aviso;

self.onmessage = ({ data }) => {
  clearTimeout(aviso);
  if (data.fim) {
    aviso = setTimeout(() => self.postMessage("fim"), data.fim - Date.now());
  }
};
```

Na página, o worker recebe a hora do fim ao iniciar e `null` ao pausar:

```js
const worker = new Worker("/aviso-worker.js");
worker.onmessage = () => tocarAviso();

worker.postMessage({ fim: Date.now() + duracao }); // ao iniciar
worker.postMessage({ fim: null }); // ao pausar
```

No mesmo teste, quatro timers com worker avisaram com menos de 20 milissegundos de atraso. Deixe o som só com o worker e use o `aoTerminar` para a tela. Assim o aviso não toca duas vezes.

## O que fica

`setInterval` serve para lembrar de olhar o relógio. Ele não é o relógio.

A regra vale para qualquer contagem na web: tempo de sessão, prazo de um pagamento, cronômetro de prova. E, se o prazo tiver consequência de verdade, quem decide é o servidor, porque o relógio do computador pode ser alterado por quem está usando.
