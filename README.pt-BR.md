# who-decides

[Jogue no navegador](https://sheeparcadegames.com/who-decides/?lang=pt)

![O mesmo duelo em lockstep, rollback e host](page/preview.jpg)

[English](README.md)

Num jogo online, quem decide o que aconteceu? Aqui o mesmo duelo roda de três
jeitos, na mesma conexão lenta, para comparar lado a lado.

## Na maioria dos jogos, use um host

Para a maioria dos jogos, o melhor é deixar uma máquina decidir: o PC de quem
criou a sala ou um servidor próprio. Os outros mandam as teclas e mostram o que
volta. Se um lado errar a conta, não importa, porque só um lado faz a conta.

O preço é a espera. Neste exemplo, a tecla do convidado vai até o host e o
resultado volta: com 150 ms de ida, ele vê o próprio movimento 300 ms depois.
Jogos de verdade escondem parte disso com previsão, que aqui ainda não tem.

E quem decide pode trapacear. Se isso importa no seu jogo, quem decide deve ser
um servidor seu, não o PC de um jogador.

## Quando vale sincronizar

Em alguns gêneros compensa todo mundo calcular o jogo inteiro:

- **Estratégia com muitas unidades (lockstep).** Só as teclas viajam, então mil
  unidades custam à rede o mesmo que dez.
- **Luta (rollback).** Cada lado chuta a tecla que ainda não chegou e refaz as
  contas se errou o chute.

O rollback é o lockstep que chuta em vez de esperar, então o que quebra um quebra o
outro. Mas nem todo jogo de lockstep pode virar rollback: refazer o passado é rodar
vários ticks no tempo de um, e mil unidades pesam demais para isso.

Lockstep puro não remove o atraso: ele segura a sua tecla por alguns ticks, para
dar tempo de a outra chegar. Aqui são 3 ticks, 150 ms, ou a viagem inteira quando
ela é maior. Se uma tecla demora mais do que isso, os dois param e esperam. Quem
esconde o atraso é o rollback.

O rollback às vezes erra o chute, e dá para fazer isso aparecer menos. Aqui a sua
tecla é segurada por 2 ticks, então numa viagem de até 100 ms não há o que chutar, e
por mais ticks quando a viagem passa de 200 ms, para nunca chutar mais de 2.
Acima de 100 ms, o adversário desliza para o lugar certo em vez de pular, e a vida só
cai quando as duas teclas chegaram, então nunca volta atrás.

E os dois lados têm que chegar exatamente no mesmo resultado. Um `Math.random()`
no lugar errado separa as telas, e elas não voltam a se encontrar sozinhas.

## Veja acontecer

```sh
python -m http.server 8000
```

Abra `http://localhost:8000` e clique em **Plantar o erro**. O botão faz um dos
lados escolher o dano com `Math.random()`. Com lockstep e rollback, as telas
se separam. Com host, elas continuam iguais. Depois arraste o atraso até 500 ms.

Ligue **Jogar eu mesmo** para enfrentar um bot: `A` e `D` ou as setinhas andam, `Espaço`
ou clique ataca. Você escolhe lockstep, rollback ou host e, no host, qual dos lados ser.

## O código

| Arquivo | O que faz |
| --- | --- |
| [`src/game.js`](src/game.js) | O duelo. Recebe um estado e duas jogadas, devolve o próximo estado. |
| [`src/link.js`](src/link.js) | Uma conexão de mentira, com atraso. |
| [`src/lockstep.js`](src/lockstep.js) | Os dois calculam e esperam um pelo outro. |
| [`src/rollback.js`](src/rollback.js) | Os dois calculam, chutam e refazem. |
| [`src/host.js`](src/host.js) | O host decide. |

Os testes precisam só do Node:

```sh
npm test
```

## O que ele não é

É para estudar, não para usar num jogo. A conexão nunca perde nem embaralha
mensagens, o host manda o estado inteiro a cada tick e são sempre dois jogadores.

Para ir além em lockstep e rollback, veja o
[lockstep-lab](https://github.com/pisan-labs/lockstep-lab).

## Créditos

Modelo do duelista gerado com [Tripo](https://www.tripo3d.ai). 3D com
[three.js](https://threejs.org) (MIT). Fonte Archivo (OFL).

MIT
