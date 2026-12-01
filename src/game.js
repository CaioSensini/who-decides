// The game every version runs: two fencers on a line, walking and lunging.
// Only integers, and no clock or Math.random, so the same inputs give the same result.

export const WIDTH = 100;
export const MAX_HP = 100;

// The farthest a lunge hits. It is where the tip of the drawn sword touches the other's chest.
export const REACH = 12;

// The closest two fencers can stand. They do not walk through each other.
export const GAP = 8;

// A lunge takes WINDUP ticks to be ready, so it can be dodged. For ACTIVE ticks the sword
// is out and hits whoever is in reach, once. Then come RECOVERY ticks in which the fencer
// can walk but not lunge again.
export const WINDUP = 5;
export const ACTIVE = 3;
export const RECOVERY = 7;

// How far a hit pushes back.
const PUSH = 4;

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

export const isLunging = ({ busy }) => busy > RECOVERY;
const canHit = ({ busy }) => busy > RECOVERY && busy <= RECOVERY + ACTIVE;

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
    const next = swings[i] ? WINDUP + ACTIVE + RECOVERY : Math.max(0, busy - 1);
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
  const drawn = nextSeed(seed);
  for (const i of [0, 1]) {
    if (!close || !canHit(players[i]) || players.some(({ hp }) => hp === 0)) continue;
    seed = drawn;
    damage[1 - i] = 8 + ((drawn >>> 16) % 7);
  }
  const away = [-PUSH, PUSH];
  players.forEach((player, i) => {
    if (damage[i] === 0) return;
    const other = players[1 - i];
    const x = clamp(player.x + away[i]);
    // With the end of the line behind, it is the attacker who is pushed the rest of the way.
    other.x = clamp(other.x - (player.x + away[i] - x));
    player.x = x;
    player.hp = Math.max(0, player.hp - damage[i]);
  });
  // A hit ends both lunges: the one that landed and the one it interrupted.
  if (damage.some((amount) => amount > 0)) {
    for (const player of players) player.busy = Math.min(player.busy, RECOVERY);
  }

  return { tick: state.tick + 1, seed, swings, players };
}
