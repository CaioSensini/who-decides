import assert from "node:assert/strict";
import { test } from "node:test";
import { createState, step } from "../src/game.js";
import { createLink } from "../src/link.js";
import { createLockstep } from "../src/lockstep.js";
import { scriptedPlayer } from "./helpers.js";

function connect({ delay, inputDelay }) {
  const aToB = createLink(delay);
  const bToA = createLink(delay);
  const common = { seed: 7, inputDelay };
  return [
    createLockstep({ ...common, me: 0, outgoing: aToB, incoming: bToA }),
    createLockstep({ ...common, me: 1, outgoing: bToA, incoming: aToB }),
  ];
}

for (const delay of [0, 1, 5, 20]) {
  test(`both sides compute the same game with a delay of ${delay}`, () => {
    const [a, b] = connect({ delay, inputDelay: 3 });
    const pressA = scriptedPlayer(1);
    const pressB = scriptedPlayer(2);
    const seen = [new Map(), new Map()];
    for (let now = 0; now < 2000; now++) {
      if (a.update(now, pressA())) seen[0].set(a.state.tick, a.state);
      if (b.update(now, pressB())) seen[1].set(b.state.tick, b.state);
    }
    const ticks = Math.min(a.state.tick, b.state.tick);
    assert.ok(ticks > 100);
    for (let tick = 1; tick <= ticks; tick++) assert.deepEqual(seen[0].get(tick), seen[1].get(tick));
  });
}

test("it runs at full speed while the input delay covers the trip", () => {
  const [a, b] = connect({ delay: 3, inputDelay: 4 });
  for (let now = 0; now < 200; now++) {
    a.update(now, { move: 0, hit: false });
    b.update(now, { move: 0, hit: false });
  }
  assert.equal(a.state.tick, 200);
  assert.equal(b.state.tick, 200);
});

test("it slows down when the trip takes longer than the input delay", () => {
  const [a, b] = connect({ delay: 20, inputDelay: 3 });
  for (let now = 0; now < 200; now++) {
    a.update(now, { move: 0, hit: false });
    b.update(now, { move: 0, hit: false });
  }
  assert.ok(a.state.tick < 60, `ran ${a.state.tick} ticks`);
});

test("a player's own input only shows up after the input delay", () => {
  const [a, b] = connect({ delay: 0, inputDelay: 4 });
  const start = createState(7).players[0].x;
  const moves = [];
  for (let now = 0; now < 6; now++) {
    b.update(now, { move: 0, hit: false });
    a.update(now, { move: 1, hit: false });
    moves.push(a.state.players[0].x - start);
  }
  assert.deepEqual(moves, [0, 0, 0, 0, 1, 2]);
});

test("one hidden difference separates the two sides for good", () => {
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  let a = createState(7);
  let b = { ...createState(7), seed: 8 };
  for (let i = 0; i < 300; i++) {
    const inputs = press.map((player) => player());
    a = step(a, inputs);
    b = step(b, inputs);
  }
  assert.notDeepEqual(a, b);
});
