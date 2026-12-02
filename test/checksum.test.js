import assert from "node:assert/strict";
import { test } from "node:test";
import { amateurHold, drawWithMathRandom } from "../src/amateur.js";
import { checksum } from "../src/checksum.js";
import { createState, step } from "../src/game.js";
import { createLink } from "../src/link.js";
import { createLockstep } from "../src/lockstep.js";
import { proHold } from "../src/pro.js";
import { createRollback } from "../src/rollback.js";
import { scriptedPlayer } from "./helpers.js";

// Each way holds the key as the page does, so lockstep never stops to wait.
const WAYS = {
  lockstep: (common, delay) => createLockstep({ ...common, inputDelay: amateurHold(delay) }),
  rollback: (common, delay) => createRollback({ ...common, inputDelay: proHold(delay), maxGuess: 12 }),
};

// The bug the page plants: one side draws the damage with Math.random.
const random = drawWithMathRandom;

function connect(way, { delay, check = true, advance = [step, step] }) {
  const aToB = createLink(delay);
  const bToA = createLink(delay);
  return [
    WAYS[way]({ me: 0, seed: 7, check, outgoing: aToB, incoming: bToA, advance: advance[0] }, delay),
    WAYS[way]({ me: 1, seed: 7, check, outgoing: bToA, incoming: aToB, advance: advance[1] }, delay),
  ];
}

// The tick where the two sides first computed something different, seen from outside.
// The seed counts: once it differs, the next draw will too.
function play(sides, ticks) {
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  const seen = [new Map(), new Map()];
  let split = null;
  for (let now = 0; now < ticks; now++) {
    sides.forEach((side, i) => {
      side.update(now, press[i]());
      const state = side.settled ?? side.state;
      seen[i].set(state.tick, JSON.stringify(state));
      const other = seen[1 - i].get(state.tick);
      if (other && other !== seen[i].get(state.tick)) split ??= state.tick;
    });
  }
  return split;
}

test("the same state gives the same checksum, and a different one another", () => {
  const state = createState(7);
  assert.equal(checksum(state), checksum(structuredClone(state)));
  const hurt = { ...state, players: [state.players[0], { ...state.players[1], hp: 99 }] };
  assert.notEqual(checksum(state), checksum(hurt));
  assert.notEqual(checksum(state), checksum({ ...state, seed: 8 }));
});

test("with a seed, the damage looks random and is the same on both sides", () => {
  const damage = (seed) => {
    let state = { ...createState(seed), players: [{ x: 50, hp: 100, busy: 0 }, { x: 60, hp: 100, busy: 0 }] };
    for (let i = 0; i < 6; i++) state = step(state, [{ move: 0, hit: i === 0 }, { move: 0, hit: false }]);
    return 100 - state.players[1].hp;
  };
  const draws = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(damage));
  assert.ok(draws.size > 2, `only ${[...draws]}`);
  for (const seed of [1, 2, 3]) assert.equal(damage(seed), damage(seed));
});

for (const way of Object.keys(WAYS)) {
  for (const delay of [0, 2, 6]) {
    test(`${way}: the checksums always match when both sides compute the same, with a delay of ${delay}`, () => {
      const sides = connect(way, { delay });
      assert.equal(play(sides, 1500), null);
      for (const side of sides) {
        assert.equal(side.split, null);
        assert.ok(side.state.tick > 1400);
      }
    });
  }

  test(`${way}: with Math.random, the checksum finds the split and the fight stops`, () => {
    const sides = connect(way, { delay: 3, advance: [step, random] });
    const split = play(sides, 1500);
    assert.notEqual(split, null, "the bug never showed");
    for (const side of sides) {
      assert.equal(side.split, split);
      const stopped = side.state.tick;
      side.update(2000, { move: 1, hit: false });
      assert.equal(side.state.tick, stopped);
    }
  });

  test(`${way}: without the checksum, the same bug goes unnoticed and the fight goes on`, () => {
    const sides = connect(way, { delay: 3, check: false, advance: [step, random] });
    assert.notEqual(play(sides, 1500), null);
    for (const side of sides) {
      assert.equal(side.split, null);
      assert.ok(side.state.tick > 1400);
    }
  });
}
