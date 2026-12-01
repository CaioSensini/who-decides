import assert from "node:assert/strict";
import { test } from "node:test";
import { createHost, createGuest } from "../src/host.js";
import { createLink } from "../src/link.js";
import { scriptedPlayer } from "./helpers.js";

const STILL = { move: 0, hit: false };
const RIGHT = { move: 1, hit: false };

function connect(delay, guestSeed = 7) {
  const up = createLink(delay);
  const down = createLink(delay);
  return {
    host: createHost({ seed: 7, outgoing: down, incoming: up }),
    guest: createGuest({ seed: guestSeed, outgoing: up, incoming: down }),
  };
}

test("the host sees its own move at once", () => {
  const { host } = connect(5);
  host.update(0, RIGHT);
  assert.equal(host.state.players[0].x, 41);
});

test("the host can be either player", () => {
  const host = createHost({ me: 1, seed: 7, outgoing: createLink(5), incoming: createLink(5) });
  host.update(0, RIGHT);
  assert.deepEqual(host.state.players.map(({ x }) => x), [40, 61]);
});

test("the guest's move reaches the host after the trip", () => {
  const { host, guest } = connect(2);
  const seen = [];
  for (let now = 0; now < 4; now++) {
    guest.update(now, RIGHT);
    host.update(now, STILL);
    seen.push(host.state.players[1].x);
  }
  assert.deepEqual(seen, [60, 60, 61, 62]);
});

test("the guest shows what the host decided, one trip later", () => {
  const { host, guest } = connect(3);
  const decided = [];
  const press = [scriptedPlayer(1), scriptedPlayer(2)];
  for (let now = 0; now < 300; now++) {
    host.update(now, press[0]());
    decided.push(host.state);
    guest.update(now, press[1]());
    if (now >= 3) assert.deepEqual(guest.state, decided[now - 3]);
  }
  assert.equal(host.state.tick, 300);
});

test("a guest that starts wrong is corrected by the host", () => {
  const { host, guest } = connect(2, 999);
  for (let now = 0; now < 10; now++) {
    guest.update(now, STILL);
    host.update(now, STILL);
  }
  for (let now = 10; now < 13; now++) guest.update(now, STILL);
  assert.deepEqual(guest.state, host.state);
});
