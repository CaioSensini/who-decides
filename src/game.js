// The game every version runs: two fencers on a line, walking and lunging.
// Only integers, and no clock or Math.random, so the same inputs give the same result.

export const WIDTH = 100;
export const REACH = 9;
export const MAX_HP = 100;

// The closest two fencers can stand. They do not walk through each other.
export const GAP = 5;

// A lunge lands WINDUP ticks after the key, so it can be dodged.
// Then come RECOVERY ticks in which the fencer can walk but not lunge again.
export const WINDUP = 3;
export const RECOVERY = 9;

// How far a hit pushes back.
const PUSH = 3;

export const IDLE = Object.freeze({ move: 0, hit: false });

export function createState(seed = 1) {
  return {
    tick: 0,
    seed,
    swings: [false, false],
    players: [
      { x: 40, hp: MAX_HP, busy: 0 },
      { x: 60, hp: MAX_HP, busy: 0 },
    ],
  };
}

export const isWindingUp = ({ busy }) => busy > RECOVERY;

const clamp = (x) => Math.min(WIDTH, Math.max(0, x));

function nextSeed(seed) {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

// inputs[0] belongs to player 0, always on the left, and inputs[1] to player 1.
export function step(state, inputs) {
  let seed = state.seed;
  const swings = [false, false];

  const players = state.players.map(({ x, hp, busy }, i) => {
    if (hp === 0) return { x, hp, busy: 0 };
    swings[i] = inputs[i].hit && busy === 0;
    const next = swings[i] ? WINDUP + RECOVERY : Math.max(0, busy - 1);
    return { x: next > RECOVERY ? x : clamp(x + inputs[i].move), hp, busy: next };
  });

  // Whoever walked into the other does not move.
  const [left, right] = players;
  if (right.x - left.x < GAP) {
    left.x = Math.min(left.x, state.players[0].x);
    right.x = Math.max(right.x, state.players[1].x);
  }

  const close = right.x - left.x <= REACH;
  const damage = [0, 0];
  for (const i of [0, 1]) {
    if (state.players[i].busy !== RECOVERY + 1 || !close || players[i].hp === 0 || players[1 - i].hp === 0) continue;
    seed = nextSeed(seed);
    damage[1 - i] = 8 + ((seed >>> 16) % 7);
  }
  players.forEach((player, i) => {
    if (damage[i] === 0) return;
    player.hp = Math.max(0, player.hp - damage[i]);
    player.x = clamp(player.x + (i === 0 ? -PUSH : PUSH));
    player.busy = Math.min(player.busy, RECOVERY); // Being hit cancels the lunge.
  });

  return { tick: state.tick + 1, seed, swings, players };
}
