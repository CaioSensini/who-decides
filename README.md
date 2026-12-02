# who-decides

[Play it in your browser](https://sheeparcadegames.com/who-decides/)

![The amateur version of the duel, with the two screens already showing different health](page/preview.jpg)

[Português](README.pt-BR.md)

In an online game, who decides what happened? Here the same duel runs three ways,
over the same slow connection, side by side:

1. **Amateur.** Lockstep, damage drawn with `Math.random()`, nothing checking that
   both sides still agree. How most people build it the first time.
2. **Professional.** Rollback, damage drawn from a seed, and a checksum with every key.
3. **Server.** The other way out, and the one most online games take: one machine
   decides and the players only show. In the demo, blue's PC plays the room's server.

## What the professional version adds

Without a server, each side computes the whole fight and only keys travel. The amateur
version does that and breaks in three ways. The professional one fixes each with a
different piece, and none of them replaces the others.

| Piece | Amateur | Professional |
| --- | --- | --- |
| **Rollback** | Your key waits for the other player's to arrive. | The key acts much sooner, and wrong guesses are corrected. |
| **Draw from a seed** | Each computer draws its own damage, and the screens split at the first hit. | Both sides draw the same damage, which still looks random. |
| **Checksum** | The screens split by small amounts nobody notices in testing, and the game ships with the bug. | While the game is tested, both sides stop at the exact tick where they differ, so the bug is found and fixed before release. |

### Rollback hides the delay

Lockstep holds your key for a few ticks, to give the other one time to arrive. Here it
is 3 ticks, 150 ms, or the whole trip when that is longer.

Rollback acts on your key sooner. Each side guesses the key that has not arrived yet
and, if the guess was wrong, goes back and redoes the ticks. The key still waits 2
ticks, 100 ms: waiting zero would make the opponent jump around on screen, and real
fighting games hold the key a little too. On a long trip it waits more, so it never
guesses more than 2 ticks. Above 100 ms, the opponent slides to the right place
instead of jumping, and health only drops when both keys have arrived, so it never
goes back up.

Rollback fixes wrong guesses, not wrong math. If the two sides compute the same tick
differently, the keys were right and there is nothing to redo.

### A seed keeps the math the same

Both sides have to reach exactly the same result. A `Math.random()` gives each
computer a different number, and the screens split. So does a clock, or a decimal
that rounds differently on another machine.

The damage still looks random, but it comes from a seed: both sides start from the
same number and use the same formula, so they draw the same sequence. See `nextSeed`
in [`src/game.js`](src/game.js).

### A checksum finds the bugs while the game is tested

Each key also carries a checksum, a short number that sums up the game at the last
tick with no guess in it. Each side compares it with its own. If they differ, both
stop the fight at that tick instead of going on with two different games.

When the fight stops, that is the checksum doing its job, not the professional version
failing. Think of the professional version as a game still being tested: without a
checksum, a difference of 1 point of health goes unnoticed and ships. With it, the
alarm goes off at the exact tick, which tells the programmer where to look. Once the
bug is fixed, the alarm never goes off again, and that is why a finished fighting game
does not stop: its bugs were found this way before release. If one slips through
anyway, StarCraft and Age of Empires end the match and report it.

### Is lockstep amateur?

No. StarCraft and Age of Empires use lockstep. What makes the first version amateur is
the `Math.random()` and the lack of a checksum. Lockstep with a seed and a checksum is
a professional choice for strategy games with many units: only keys travel, so a
thousand units cost the network the same as ten, and redoing the past with a thousand
units, as rollback does, would be too heavy.

## Or let a server decide

None of the three pieces is needed if only one machine computes the game. The players
send their keys and show what comes back. That is what most online games do and,
unless your game is a fighting game, it is the recommended way.

Advantages:

- Nobody can cheat: the players only send keys, and the server decides what happened.
- It is fair: nobody plays without delay while the others wait.
- The room stays open when any player leaves.
- Simpler to write: only the server computes, so a `Math.random()` does no harm, and
  there is no seed, checksum or rollback to get right.
- It works with any number of players and any size of game.

Disadvantages:

- A server costs money every month, and the game depends on it staying up.
- Every player waits the round trip to the server on every key. With 150 ms each way,
  they see their own move 300 ms later. Real games hide part of that with prediction,
  which is not here.
- The result travels, not only keys, so the connection carries more.

### To save money: a host

In party games, minigames and co-op among friends, cheating and a small advantage
hardly matter. There, the PC of whoever opens the room can play the server. The
technique is the same, and there is no server to pay for. It is what the demo shows:
blue's PC is the room's server, the host. The price:

- Whoever opened the room plays without delay, and the others wait.
- They can cheat, because their PC decides everything.
- If they leave, or their connection is slow, the room suffers for everyone.

## See it happen

```sh
python -m http.server 8000
```

Open `http://localhost:8000`. The amateur screens split at the first hit on their own,
and the professional ones never do. Click **Simulate a bug in the code** and one side
of the professional version goes back to `Math.random()`, as if a programmer had left
it there: the checksum stops the fight at the exact tick, as it would while the game is
tested. The server does not even notice. Then drag the delay up to 500 ms and compare
when your key acts.

Turn on **Play it myself** to face a bot: `A` and `D` or the arrows walk, `Space` or a
click lunges. You pick the version, and with the server you can be either side.

## The code

| File | What it does |
| --- | --- |
| [`src/game.js`](src/game.js) | The duel. Takes a state and two inputs, returns the next state. Draws from a seed. |
| [`src/link.js`](src/link.js) | A fake connection, with delay. |
| [`src/lockstep.js`](src/lockstep.js) | Both sides compute and wait for each other. |
| [`src/rollback.js`](src/rollback.js) | Both sides compute, guess and redo. |
| [`src/checksum.js`](src/checksum.js) | Sums up a state and compares the two sides. |
| [`src/amateur.js`](src/amateur.js) | Lockstep with `Math.random()` and no checksum. |
| [`src/pro.js`](src/pro.js) | Rollback with the seed and the checksum. |
| [`src/host.js`](src/host.js) | One machine decides: a server, or the PC of whoever opened the room. |

The tests only need Node:

```sh
npm test
```

## What it is not

It is for studying, not for shipping in a game. The connection never loses or
reorders messages, the host sends the whole state every tick, and there are always
two players.

To go further with lockstep and rollback, see
[lockstep-lab](https://github.com/pisan-labs/lockstep-lab).

## Credits

Duelist model generated with [Tripo](https://www.tripo3d.ai). 3D with
[three.js](https://threejs.org) (MIT). Archivo font (OFL).

MIT
