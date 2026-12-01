import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVE, createState, GAP, IDLE, MAX_HP, REACH, RECOVERY, step, WIDTH, WINDUP } from "../src/game.js";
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
  const state = at(50, 60);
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
  const after = run(at(50, 51 + REACH), [HIT, IDLE], ...wait(WINDUP + ACTIVE + RECOVERY));
  assert.equal(after.players[1].hp, MAX_HP);
});

test("stepping back in time dodges the lunge", () => {
  const back = [IDLE, RIGHT];
  const after = run(at(50, 50 + REACH), [HIT, IDLE], back, back, back, ...wait(RECOVERY));
  assert.equal(after.players[1].hp, MAX_HP);
});

test("holding the key does not lunge faster", () => {
  let state = at(20, 80);
  const swings = [];
  for (let i = 0; i < 40; i++) {
    state = step(state, [HIT, IDLE]);
    if (state.swings[0]) swings.push(i);
  }
  assert.deepEqual(swings, [0, 16, 32]);
});

test("a fencer cannot walk while lunging, and can while recovering", () => {
  const lunging = run(at(50, 80), [HIT, IDLE], ...Array(WINDUP + ACTIVE - 1).fill([RIGHT, IDLE]));
  assert.equal(lunging.players[0].x, 50);
  assert.equal(run(lunging, [RIGHT, IDLE], [RIGHT, IDLE]).players[0].x, 52);
});

test("a hit pushes back, and at the end of the line the attacker is pushed instead", () => {
  const push = (a, b) => run(at(a, b), [HIT, IDLE], ...wait(WINDUP)).players.map(({ x }) => x);
  assert.deepEqual(push(50, 60), [50, 64]);
  assert.deepEqual(push(90, WIDTH - 1), [87, WIDTH]);
  assert.deepEqual(push(90, WIDTH), [86, WIDTH]);
});

test("walking into a sword that is still out counts, and only once", () => {
  const walkIn = run(at(50, 51 + REACH), [HIT, IDLE], ...wait(WINDUP), [IDLE, LEFT]);
  const { hp } = walkIn.players[1];
  assert.ok(hp < MAX_HP);
  assert.equal(run(walkIn, ...Array(6).fill([IDLE, LEFT])).players[1].hp, hp);
  const late = run(at(50, 51 + REACH), [HIT, IDLE], ...wait(WINDUP + ACTIVE - 1), [IDLE, LEFT]);
  assert.equal(late.players[1].hp, MAX_HP);
});

test("whatever the keys, nobody leaves the line, overlaps or gains health", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const press = [scriptedPlayer(seed), scriptedPlayer(seed + 1)];
    let state = createState(seed);
    for (let i = 0; i < 400; i++) {
      const next = step(state, press.map((player) => player()));
      const [a, b] = next.players;
      assert.ok(a.x >= 0 && b.x <= WIDTH && b.x - a.x >= GAP, JSON.stringify([seed, state, next]));
      next.players.forEach((player, p) => {
        assert.ok(player.hp >= 0 && player.hp <= state.players[p].hp && Number.isInteger(player.x));
      });
      state = next;
    }
  }
});

test("both fencers are treated alike", () => {
  const flip = ({ players, swings }) => ({ swings: swings.toReversed(), players: players.map(({ x, hp, busy }) => ({ x: WIDTH - x, hp, busy })).toReversed() });
  const press = [scriptedPlayer(1), scriptedPlayer(4)];
  let state = createState(7);
  let mirror = createState(7);
  for (let i = 0; i < 400 && state.players.every(({ hp }) => hp > 40); i++) {
    const inputs = press.map((player) => player());
    state = step(state, inputs);
    mirror = step(mirror, inputs.toReversed().map(({ move, hit }) => ({ move: -move || 0, hit })));
    assert.deepEqual(flip(mirror), { swings: state.swings, players: state.players });
  }
});

test("both can hit in the same tick, whoever is listed first", () => {
  const after = run(at(50, 60, 1), [HIT, HIT], ...wait(WINDUP));
  assert.deepEqual(after.players.map((p) => p.hp), [0, 0]);
});

test("being hit cancels the lunge", () => {
  const after = run(at(50, 60), [HIT, IDLE], [IDLE, HIT], ...wait(WINDUP + ACTIVE + RECOVERY));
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
