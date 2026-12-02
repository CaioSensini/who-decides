import assert from "node:assert/strict";
import { test } from "node:test";
import { amateurHold, createAmateur, drawWithMathRandom } from "../src/amateur.js";
import { createLink } from "../src/link.js";
import { createPro, proHold } from "../src/pro.js";
import { scriptedPlayer } from "./helpers.js";

const VERSIONS = { amateur: createAmateur, pro: createPro };

function connect(version, { delay, advance }) {
  const aToB = createLink(delay);
  const bToA = createLink(delay);
  const common = { seed: 7, delay };
  return [
    VERSIONS[version]({ ...common, me: 0, outgoing: aToB, incoming: bToA }),
    VERSIONS[version]({ ...common, me: 1, outgoing: bToA, incoming: aToB, ...(advance && { advance }) }),
  ];
}

// The first tick at which the two sides' health differs, seen from outside.
function play(sides, ticks) {
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  const seen = [new Map(), new Map()];
  let split = null;
  for (let now = 0; now < ticks; now++) {
    sides.forEach((side, i) => {
      side.update(now, press[i]());
      const { tick, players } = side.settled ?? side.state;
      seen[i].set(tick, JSON.stringify(players));
      const other = seen[1 - i].get(tick);
      if (other && other !== seen[i].get(tick)) split ??= tick;
    });
  }
  return split;
}

for (const delay of [1, 3, 6]) {
  test(`the amateur version splits on its own and nobody notices, with a delay of ${delay}`, () => {
    const sides = connect("amateur", { delay });
    assert.notEqual(play(sides, 1500), null);
    for (const side of sides) {
      assert.equal(side.split, null);
      assert.ok(side.state.tick > 1400, "the fight went on");
    }
  });

  test(`the professional version never splits, with a delay of ${delay}`, () => {
    const sides = connect("pro", { delay });
    assert.equal(play(sides, 1500), null);
    for (const side of sides) {
      assert.equal(side.split, null);
      assert.ok(side.state.tick > 1400);
    }
  });
}

test("a bug planted in the professional version is caught and stops the fight", () => {
  const sides = connect("pro", { delay: 3, advance: drawWithMathRandom });
  play(sides, 1500);
  for (const side of sides) {
    assert.notEqual(side.split, null);
    assert.ok(side.state.tick < 100, `stopped at ${side.state.tick}`);
  }
});

test("the professional key acts sooner, but never at once", () => {
  for (const delay of [0, 1, 2, 3, 4, 6, 10]) {
    assert.ok(proHold(delay) < amateurHold(delay), `delay ${delay}`);
    assert.ok(proHold(delay) >= 2);
  }
});
