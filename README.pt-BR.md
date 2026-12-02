# who-decides

[Jogue no navegador](https://sheeparcadegames.com/who-decides/?lang=pt)

![A versão amadora do duelo, com as duas telas já mostrando vidas diferentes](page/preview.jpg)

[English](README.md)

Num jogo online, quem decide o que aconteceu? Aqui o mesmo duelo roda de três
jeitos, na mesma conexão lenta, lado a lado:

1. **Amador.** Lockstep, dano sorteado com `Math.random()` e nada conferindo se os
   dois lados continuam iguais. É como a maioria faz da primeira vez.
2. **Profissional.** Rollback, dano sorteado com semente e um checksum em cada tecla.
3. **Servidor.** A outra saída, e a que a maioria dos jogos online usa: uma máquina
   decide e os jogadores só mostram. Na demonstração, o PC do azul faz o papel de servidor.

## O que o profissional tem a mais

Sem servidor, cada lado calcula a luta inteira e só as teclas viajam. O amador faz isso e
quebra de três jeitos. O profissional resolve cada um com uma peça diferente, e
nenhuma substitui as outras.

| Peça | Amador | Profissional |
| --- | --- | --- |
| **Rollback** | Sua tecla espera a do outro chegar. | A tecla age bem antes, e os chutes errados são corrigidos. |
| **Sorteio com semente** | Cada computador sorteia o seu dano, e as telas se separam no primeiro golpe. | Os dois lados sorteiam o mesmo dano, que continua parecendo aleatório. |
| **Checksum** | As telas se separam por diferenças pequenas que ninguém nota nos testes, e o jogo sai com o erro. | Enquanto o jogo é testado, os dois lados param no tick exato em que ficaram diferentes, e o erro é achado e corrigido antes do lançamento. |

### O rollback esconde o atraso

O lockstep segura a sua tecla por alguns ticks, para dar tempo de a outra chegar.
Aqui são 3 ticks, 150 ms, ou a viagem inteira quando ela é maior.

O rollback age na sua tecla mais cedo. Cada lado chuta a tecla que ainda não chegou
e, se errou o chute, volta e refaz os ticks. A tecla ainda espera 2 ticks, 100 ms:
esperar zero faria o adversário pular de lugar na tela, e os jogos de luta de verdade
também seguram a tecla um pouco. Numa viagem longa ela espera mais, para nunca chutar
mais de 2 ticks. Acima de 100 ms, o adversário desliza para o lugar certo em vez de
pular, e a vida só cai quando as duas teclas chegaram, então nunca volta atrás.

O rollback corrige chute errado, não conta errada. Se os dois lados calculam o mesmo
tick de jeitos diferentes, as teclas estavam certas e não há o que refazer.

### A semente deixa a conta igual

Os dois lados têm que chegar exatamente no mesmo resultado. Um `Math.random()` dá um
número diferente em cada computador, e as telas se separam. Um relógio, ou um número
quebrado que arredonda diferente em outra máquina, faz o mesmo.

O dano continua parecendo aleatório, mas vem de uma semente: os dois lados começam do
mesmo número e usam a mesma fórmula, então sorteiam a mesma sequência. Veja
`nextSeed` em [`src/game.js`](src/game.js).

### O checksum acha os erros enquanto o jogo é testado

Cada tecla também leva um checksum, um número curto que resume o jogo no último tick
sem chute. Cada lado compara com o seu. Se não batem, os dois param a luta naquele
tick em vez de seguir com dois jogos diferentes.

Quando a luta para, é o checksum fazendo o seu trabalho, não o profissional falhando.
Pense no profissional como um jogo ainda em teste: sem checksum, uma diferença de 1 de
vida passa despercebida e vai para o lançamento. Com ele, o alarme toca no tick exato,
e isso mostra ao programador onde procurar. Corrigido o erro, o alarme nunca mais toca,
e é por isso que um jogo de luta pronto não para: os erros dele foram achados assim
antes do lançamento. Se mesmo assim algum escapar, StarCraft e Age of Empires encerram a
partida e avisam.

### Lockstep é amador?

Não. StarCraft e Age of Empires usam lockstep. O que deixa a primeira versão amadora é
o `Math.random()` e a falta de checksum. Lockstep com semente e checksum é uma escolha
profissional para jogos de estratégia com muitas unidades: só as teclas viajam, então
mil unidades custam à rede o mesmo que dez, e refazer o passado com mil unidades, como
o rollback faz, pesaria demais.

## Ou deixe um servidor decidir

Nenhuma das três peças é necessária se só uma máquina calcula o jogo. Os jogadores
mandam as teclas e mostram o que volta. É o que a maioria dos jogos online faz e, se o
seu jogo não é de luta, é o caminho recomendado.

Vantagens:

- Ninguém trapaceia: os jogadores só mandam teclas, e o servidor decide o que aconteceu.
- É justo: ninguém joga sem atraso enquanto os outros esperam.
- A sala continua quando qualquer jogador sai.
- Mais simples de escrever: só o servidor calcula, então um `Math.random()` não faz
  mal, e não há semente, checksum nem rollback para acertar.
- Funciona com qualquer número de jogadores e qualquer tamanho de jogo.

Desvantagens:

- Um servidor custa dinheiro todo mês, e o jogo depende de ele ficar no ar.
- Todo jogador espera a ida e a volta até o servidor a cada tecla. Com 150 ms de ida,
  ele vê o próprio movimento 300 ms depois. Jogos de verdade escondem parte disso com
  previsão, que aqui não tem.
- Viaja o resultado, não só teclas, então a conexão carrega mais.

### Para economizar: o host

Em party, minigames e cooperativo entre amigos, trapaça e uma pequena vantagem quase
não importam. Aí o PC de quem cria a sala pode fazer o papel do servidor. A técnica é
a mesma, e não há servidor para pagar. É o que a demonstração mostra: o PC do azul é o
servidor da sala, o host. O preço:

- Quem criou a sala joga sem atraso, e os outros esperam.
- Ele pode trapacear, porque o PC dele decide tudo.
- Se ele sair, ou se a internet dele for lenta, a sala sofre para todo mundo.

## Veja acontecer

```sh
python -m http.server 8000
```

Abra `http://localhost:8000`. As telas do amador se separam sozinhas no primeiro
golpe, e as do profissional nunca. Clique em **Simular um erro no código** e um lado
do profissional volta a usar `Math.random()`, como se um programador tivesse deixado
ali: o checksum para a luta no tick exato, como faria enquanto o jogo é testado. O
servidor nem percebe. Depois arraste o atraso até 500 ms e compare quando a sua tecla age.

Ligue **Jogar eu mesmo** para enfrentar um bot: `A` e `D` ou as setinhas andam, `Espaço`
ou clique ataca. Você escolhe a versão e, no servidor, qual dos lados ser.

## O código

| Arquivo | O que faz |
| --- | --- |
| [`src/game.js`](src/game.js) | O duelo. Recebe um estado e duas jogadas, devolve o próximo estado. Sorteia com semente. |
| [`src/link.js`](src/link.js) | Uma conexão de mentira, com atraso. |
| [`src/lockstep.js`](src/lockstep.js) | Os dois calculam e esperam um pelo outro. |
| [`src/rollback.js`](src/rollback.js) | Os dois calculam, chutam e refazem. |
| [`src/checksum.js`](src/checksum.js) | Resume um estado e compara os dois lados. |
| [`src/amateur.js`](src/amateur.js) | Lockstep com `Math.random()` e sem checksum. |
| [`src/pro.js`](src/pro.js) | Rollback com a semente e o checksum. |
| [`src/host.js`](src/host.js) | Uma máquina decide: um servidor ou o PC de quem criou a sala. |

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
