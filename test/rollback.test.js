import assert from "node:assert/strict";
import { test } from "node:test";
import { createState, step } from "../src/game.js";
import { createLink } from "../src/link.js";
import { createRollback } from "../src/rollback.js";
import { scriptedPlayer } from "./helpers.js";

const STILL = { move: 0, hit: false };
const LEFT = { move: -1, hit: false };
const RIGHT = { move: 1, hit: false };

function connect({ delay, inputDelay = 0, maxGuess = 12, advance = [step, step] }) {
  const aToB = createLink(delay);
  const bToA = createLink(delay);
  const common = { seed: 7, inputDelay, maxGuess };
  return [
    createRollback({ ...common, me: 0, outgoing: aToB, incoming: bToA, advance: advance[0] }),
    createRollback({ ...common, me: 1, outgoing: bToA, incoming: aToB, advance: advance[1] }),
  ];
}

for (const delay of [0, 1, 3, 10]) {
  test(`what is settled matches the real game on both sides with a delay of ${delay}`, () => {
    const [a, b] = connect({ delay });
    const press = [scriptedPlayer(1), scriptedPlayer(2)];
    const truth = [createState(7)];
    for (let now = 0; now < 400; now++) {
      const inputs = press.map((player) => player());
      truth.push(step(truth.at(-1), inputs));
      assert.ok(a.update(now, inputs[0]));
      assert.ok(b.update(now, inputs[1]));
      for (const side of [a, b]) assert.deepEqual(side.settled, truth[side.settled.tick]);
    }
    for (const side of [a, b]) {
      assert.equal(side.state.tick, 400);
      assert.ok(400 - side.settled.tick <= delay + 1, `settled only up to ${side.settled.tick}`);
    }
  });
}

test("a player sees their own move at once, whatever the delay", () => {
  const [a] = connect({ delay: 10 });
  a.update(0, RIGHT);
  assert.equal(a.state.players[0].x, 41);
});

test("a wrong guess is redone when the key arrives", () => {
  const [a, b] = connect({ delay: 3 });
  const seen = [];
  for (let now = 0; now < 6; now++) {
    b.update(now, LEFT);
    a.update(now, STILL);
    seen.push(a.state.players[1].x);
  }
  // Guesses that orange stands still until the first key arrives, then catches up.
  assert.deepEqual(seen, [60, 60, 60, 56, 55, 54]);
  assert.equal(a.redone, 3);
});

test("a right guess costs nothing", () => {
  const [a, b] = connect({ delay: 3 });
  for (let now = 0; now < 50; now++) {
    a.update(now, STILL);
    b.update(now, STILL);
  }
  assert.equal(a.redone + b.redone, 0);
});

test("holding the key long enough leaves nothing to guess", () => {
  const [a, b] = connect({ delay: 2, inputDelay: 3 });
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  for (let now = 0; now < 300; now++) {
    a.update(now, press[0]());
    b.update(now, press[1]());
  }
  assert.equal(a.redone + b.redone, 0);
  assert.equal(a.state.tick, 300);
  assert.deepEqual(a.state, b.state);
});

test("a held key acts after the delay and the game is the same on both sides", () => {
  const [a, b] = connect({ delay: 6, inputDelay: 2 });
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  const inputs = [[STILL, STILL], [STILL, STILL]];
  const truth = [createState(7)];
  for (let now = 0; now < 300; now++) {
    inputs.push(press.map((player) => player()));
    truth.push(step(truth.at(-1), inputs[now]));
    a.update(now, inputs.at(-1)[0]);
    b.update(now, inputs.at(-1)[1]);
    for (const side of [a, b]) assert.deepEqual(side.settled, truth[side.settled.tick]);
  }
  assert.ok(a.settled.tick > 290 && b.settled.tick > 290);
});

test("a late hit is found among the ticks that were redone", () => {
  const [a, b] = connect({ delay: 4 });
  const swings = new Set();
  for (let now = 0; now < 20; now++) {
    a.update(now, STILL);
    b.update(now, { move: 0, hit: now === 8 });
    for (const state of a.latest) if (state.swings[1]) swings.add(state.tick);
  }
  assert.deepEqual([...swings], [9]);
});

test("it stops and waits when there is too much to guess", () => {
  const [a] = connect({ delay: 100, maxGuess: 5 });
  const ran = [];
  for (let now = 0; now < 8; now++) ran.push(a.update(now, RIGHT));
  assert.deepEqual(ran, [true, true, true, true, true, false, false, false]);
  assert.deepEqual(a.latest, []);
});

test("it picks up again after waiting, and both sides still agree", () => {
  const [a, b] = connect({ delay: 8, maxGuess: 3 });
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  const seen = [new Map(), new Map()];
  for (let now = 0; now < 600; now++) {
    [a, b].forEach((side, i) => {
      side.update(now, press[i]());
      seen[i].set(side.settled.tick, side.settled);
    });
  }
  let both = 0;
  for (const [tick, state] of seen[0]) {
    if (!seen[1].has(tick)) continue;
    assert.deepEqual(seen[1].get(tick), state);
    both++;
  }
  assert.ok(both > 50, `compared ${both} ticks`);
});

test("one side computing differently splits what is settled", () => {
  const broken = (state, inputs) => step({ ...state, seed: state.seed + state.tick }, inputs);
  const [a, b] = connect({ delay: 2, advance: [step, broken] });
  // They walk into each other and then hit every four ticks.
  for (let now = 0; now < 60; now++) {
    const hit = now > 12 && now % 4 === 0;
    const move = now < 8 ? 1 : 0;
    a.update(now, { move, hit });
    b.update(now, { move: -move, hit: false });
  }
  assert.equal(a.settled.tick, b.settled.tick);
  assert.notDeepEqual(a.settled.players, b.settled.players);
});
