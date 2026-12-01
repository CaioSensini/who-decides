import assert from "node:assert/strict";
import { test } from "node:test";
import { createState, GAP, IDLE, MAX_HP, REACH, RECOVERY, step, WIDTH, WINDUP } from "../src/game.js";
import { scriptedPlayer } from "./helpers.js";

const HIT = { move: 0, hit: true };
const LEFT = { move: -1, hit: false };
const RIGHT = { move: 1, hit: false };
const at = (a, b, hp = MAX_HP) => ({ ...createState(), players: [{ x: a, hp, busy: 0 }, { x: b, hp, busy: 0 }] });
const run = (state, ...inputs) => inputs.reduce(step, state);
const wait = (ticks) => Array(ticks).fill([IDLE, IDLE]);

test("the same inputs give the same game", () => {
  const play = () => {
    const a = scriptedPlayer(1);
    const b = scriptedPlayer(2);
    let state = createState(7);
    for (let i = 0; i < 500; i++) state = step(state, [a(), b()]);
    return state;
  };
  assert.deepEqual(play(), play());
  assert.ok(play().players.some(({ hp }) => hp < MAX_HP), "nobody was hit");
});

test("step does not change the state it receives", () => {
  const state = at(50, 55);
  const before = structuredClone(state);
  step(state, [{ move: 1, hit: true }, HIT]);
  assert.deepEqual(state, before);
});

test("a lunge lands after the windup, within reach", () => {
  const started = run(at(50, 50 + REACH), [HIT, IDLE], ...wait(WINDUP - 1));
  assert.equal(started.players[1].hp, MAX_HP);
  const { hp } = run(started, ...wait(1)).players[1];
  assert.ok(hp >= MAX_HP - 14 && hp <= MAX_HP - 8, `hp ${hp}`);
});

test("a lunge out of reach misses", () => {
  const after = run(at(50, 51 + REACH), [HIT, IDLE], ...wait(WINDUP + RECOVERY));
  assert.equal(after.players[1].hp, MAX_HP);
});

test("stepping back in time dodges the lunge", () => {
  const back = [IDLE, RIGHT];
  const after = run(at(50, 50 + REACH), [HIT, IDLE], back, back, back, ...wait(RECOVERY));
  assert.equal(after.players[1].hp, MAX_HP);
});

test("holding the key does not lunge faster", () => {
  let state = at(50, 55);
  const swings = [];
  for (let i = 0; i < 40; i++) {
    state = step(state, [HIT, IDLE]);
    if (state.swings[0]) swings.push(i);
  }
  assert.deepEqual(swings, [0, 13, 26, 39]);
});

test("a fencer cannot walk while winding up, and can while recovering", () => {
  const winding = run(at(50, 80), [HIT, IDLE], [RIGHT, IDLE], [RIGHT, IDLE]);
  assert.equal(winding.players[0].x, 50);
  assert.equal(run(winding, [RIGHT, IDLE], [RIGHT, IDLE]).players[0].x, 52);
});

test("a hit pushes back, but not off the line", () => {
  const push = (a, b) => run(at(a, b), [HIT, IDLE], ...wait(WINDUP)).players[1].x;
  assert.equal(push(50, 55), 58);
  assert.equal(push(94, WIDTH), WIDTH);
});

test("both can hit in the same tick, whoever is listed first", () => {
  const after = run(at(50, 55, 1), [HIT, HIT], ...wait(WINDUP));
  assert.deepEqual(after.players.map((p) => p.hp), [0, 0]);
});

test("being hit cancels the lunge", () => {
  const after = run(at(50, 55), [HIT, IDLE], [IDLE, HIT], ...wait(WINDUP + RECOVERY));
  assert.equal(after.players[0].hp, MAX_HP);
  assert.ok(after.players[1].hp < MAX_HP);
});

test("fencers do not walk through each other", () => {
  let state = at(50, 50 + GAP + 4);
  for (let i = 0; i < 20; i++) state = step(state, [RIGHT, i % 3 ? LEFT : IDLE]);
  const [a, b] = state.players;
  assert.ok(b.x - a.x >= GAP && b.x - a.x <= GAP + 1, `gap ${b.x - a.x}`);
  assert.equal(run(state, [IDLE, RIGHT]).players[1].x, b.x + 1);
});

test("players stay on the line and the dead do not act", () => {
  const edge = { ...createState(), players: [{ x: 0, hp: 0, busy: 0 }, { x: WIDTH, hp: 50, busy: 0 }] };
  const after = step(edge, [{ move: 1, hit: true }, RIGHT]);
  assert.deepEqual(after.players, edge.players);
  assert.deepEqual(after.swings, [false, false]);
});
