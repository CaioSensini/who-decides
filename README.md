# who-decides

[Play it in your browser](https://sheeparcadegames.com/who-decides/)

![The same duel in lockstep, rollback and host](page/preview.jpg)

[Português](README.pt-BR.md)

In an online game, who decides what happened? Here the same duel runs in three
ways, over the same slow connection, so you can compare them side by side.

## For most games, use a host

In most games it is better to let one machine decide: the PC of whoever opened
the room, or a server of your own. The others send their keys and show what
comes back. If one side gets the math wrong it does not matter, because only one
side does the math.

The price is the wait. In this example, the guest's key travels to the host and
the result travels back: with 150 ms each way, they see their own move 300 ms
later. Real games hide part of that with prediction, which is not here yet.

And whoever decides can cheat. If that matters in your game, the one deciding
should be a server you run, not a player's PC.

## When keeping in sync is worth it

In some genres it pays to have everyone compute the whole game:

- **Strategy with many units (lockstep).** Only keys travel, so a thousand units
  cost the network the same as ten.
- **Fighting (rollback).** Each side guesses the key that has not arrived
  yet, and redoes the math if the guess was wrong.

Rollback is lockstep that guesses instead of waiting, so what breaks one breaks the
other. But not every lockstep game can become rollback: redoing the past means running
several ticks in the time of one, and a thousand units are too heavy for that.

Plain lockstep does not remove the delay: it holds your key for a few ticks, to
give the other one time to arrive. Here it is 3 ticks, 150 ms, or the whole trip when
that is longer. If a key takes longer than it was held, both sides stop and wait.
Rollback is what hides the delay.

Rollback guesses wrong sometimes, and there are ways to make it show less. Here your
key is held for 2 ticks, so on a trip of up to 100 ms there is nothing to guess, and
for more ticks when the trip passes 200 ms, so it never guesses more than 2. Above
100 ms, the opponent slides to the right place instead of jumping, and health only
drops when both keys have arrived, so it never goes back up.

And both sides have to reach exactly the same result. One `Math.random()` in the
wrong place splits the screens, and they will not meet again on their own.

## See it happen

```sh
python -m http.server 8000
```

Open `http://localhost:8000` and click **Plant the bug**. It makes one side pick
the damage with `Math.random()`. With lockstep and rollback, the screens
split. With a host, they stay the same. Then drag the delay up to 500 ms.

Turn on **Play it myself** to face a bot: `A` and `D` or the arrows walk, `Space` or a
click lunges. You pick lockstep, rollback or host, and in host you can be either side.

## The code

| File | What it does |
| --- | --- |
| [`src/game.js`](src/game.js) | The duel. Takes a state and two inputs, returns the next state. |
| [`src/link.js`](src/link.js) | A fake connection, with delay. |
| [`src/lockstep.js`](src/lockstep.js) | Both sides compute and wait for each other. |
| [`src/rollback.js`](src/rollback.js) | Both sides compute, guess and redo. |
| [`src/host.js`](src/host.js) | The host decides. |

The tests only need Node:

```sh
npm test
```

## What it is not

It is for studying, not for shipping in a game. The connection never loses or
reorders messages, the host sends the whole state every tick, and there are
always two players.

To go further with lockstep and rollback, see
[lockstep-lab](https://github.com/pisan-labs/lockstep-lab).

## Credits

Duelist model generated with [Tripo](https://www.tripo3d.ai). 3D with
[three.js](https://threejs.org) (MIT). Archivo font (OFL).

MIT
