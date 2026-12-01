import { GAP, IDLE, isWindingUp, REACH, WIDTH } from "../src/game.js";

// Sees the screen it is given a little late, like a person would.
const REACTION = 4;

export function createBot(player, seed) {
  const seen = [];
  let plan = null;

  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 8) / 2 ** 24;
  };
  const towards = player === 0 ? 1 : -1;
  const walk = (move, ticks) => ({ move, ticks });

  // Picks what to do for the next few ticks.
  function decide(me, them, late) {
    const distance = Math.abs(them.x - me.x);
    const room = player === 0 ? me.x : WIDTH - me.x;
    const ready = me.busy === 0;

    const closing = Math.abs(late.x - me.x) > distance;
    const strike = { hit: true, ticks: 1 };

    // Steps out of a lunge it saw coming, and answers while the other recovers.
    if (isWindingUp(late) && distance <= REACH + 2 && room > 3 && random() < 0.85) return walk(-towards, 4);
    if (ready && late.busy > 3 && !isWindingUp(late)) {
      if (distance <= REACH + (closing ? 3 : 0)) return strike;
      if (distance <= REACH + 5) return walk(towards, 1);
    }
    // The other is about to be able to lunge again.
    if (late.busy > 0 && late.busy <= 3 && distance <= REACH + 3 && room > 8 && random() < 0.8) return walk(-towards, 3);
    if (ready && closing && distance > REACH && distance <= REACH + 3 && random() < 0.7) return strike;
    if (ready && distance <= REACH) return random() < 0.65 ? strike : walk(room > 12 && random() < 0.5 ? -towards : 0, 2);
    if (!ready && distance <= REACH + 4 && room > 6) return walk(-towards, 2);
    if (distance > REACH + 8 || room < 8) return walk(towards, 3);

    // Moves in and out of reach, waiting for an opening.
    const roll = random();
    if (ready && roll < 0.45) return walk(towards, Math.max(1, distance - REACH + 1));
    if (roll < 0.7) return walk(-towards, 2);
    return walk(distance > GAP ? towards : 0, 1);
  }

  return (state) => {
    seen.push(state);
    if (seen.length > REACTION) seen.shift();
    const me = state.players[player];
    const them = seen[0].players[1 - player];
    if (me.hp === 0 || state.players[1 - player].hp === 0) return IDLE;

    const threat = isWindingUp(them) && Math.abs(them.x - me.x) <= REACH + 1;
    if (!plan || plan.ticks <= 0 || (threat && !plan.alert)) plan = { ...decide(me, state.players[1 - player], them), alert: threat };
    plan.ticks--;
    return { move: plan.move ?? 0, hit: plan.hit ?? false };
  };
}
