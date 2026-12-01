import { createState, IDLE, step } from "./game.js";

// Nobody decides. Each side sends only its input, and both compute the whole game.
// A tick can only run when the inputs of both players for that tick are known.
export function createLockstep({ me, seed, inputDelay, outgoing, incoming, advance = step }) {
  let state = createState(seed);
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
    // Returns false while it waits for the other player.
    update(now, input) {
      for (const message of incoming.receive(now)) theirs.set(message.tick, message.input);

      // Never runs ahead of the game, so a stall does not pile up inputs.
      if (nextToSend <= state.tick + inputDelay) {
        mine.set(nextToSend, input);
        outgoing.send(now, { tick: nextToSend, input });
        nextToSend++;
      }

      const { tick } = state;
      if (!mine.has(tick) || !theirs.has(tick)) return false;

      const inputs = me === 0 ? [mine.get(tick), theirs.get(tick)] : [theirs.get(tick), mine.get(tick)];
      mine.delete(tick);
      theirs.delete(tick);
      state = advance(state, inputs);
      return true;
    },
  };
}
