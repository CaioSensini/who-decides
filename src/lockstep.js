import { createChecker } from "./checksum.js";
import { createState, IDLE, step } from "./game.js";

// Nobody decides. Each side sends only its input, and both compute the whole game.
// A tick can only run when the inputs of both players for that tick are known.
// With `check`, each key carries a checksum of this side's game, and the fight stops
// at the first one that does not match.
export function createLockstep({ me, seed, inputDelay, outgoing, incoming, advance = step, check = false }) {
  let state = createState(seed);
  const checker = check ? createChecker() : null;
  checker?.mine(state);
  const mine = new Map();
  const theirs = new Map();
  for (let tick = 0; tick < inputDelay; tick++) {
    mine.set(tick, IDLE);
    theirs.set(tick, IDLE);
  }
  let nextToSend = inputDelay;

  return {
    get state() {
      return state;
    },
    // The first tick where the checksums disagreed, or null.
    get split() {
      return checker?.split ?? null;
    },
    // Returns false while it waits for the other player.
    update(now, input) {
      for (const message of incoming.receive(now)) {
        theirs.set(message.tick, message.input);
        checker?.theirs(message.sum);
      }
      if (checker && checker.split !== null) return false;

      // Never runs ahead of the game, so a stall does not pile up inputs.
      if (nextToSend <= state.tick + inputDelay) {
        mine.set(nextToSend, input);
        const key = { tick: nextToSend, input };
        outgoing.send(now, checker ? { ...key, sum: checker.latest } : key);
        nextToSend++;
      }

      const { tick } = state;
      if (!mine.has(tick) || !theirs.has(tick)) return false;

      const inputs = me === 0 ? [mine.get(tick), theirs.get(tick)] : [theirs.get(tick), mine.get(tick)];
      mine.delete(tick);
      theirs.delete(tick);
      state = advance(state, inputs);
      checker?.mine(state);
      return true;
    },
  };
}
