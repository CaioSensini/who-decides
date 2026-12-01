import { createState, IDLE, step } from "./game.js";

// The host decides. The guest only sends its input and shows what comes back.

// `me` is the player the host controls.
export function createHost({ me = 0, seed, outgoing, incoming, advance = step }) {
  let state = createState(seed);
  let theirInput = IDLE;

  return {
    get state() {
      return state;
    },
    update(now, input) {
      for (const message of incoming.receive(now)) theirInput = message.input;
      state = advance(state, me === 0 ? [input, theirInput] : [theirInput, input]);
      outgoing.send(now, { state });
    },
  };
}

export function createGuest({ seed, outgoing, incoming }) {
  let state = createState(seed);

  return {
    get state() {
      return state;
    },
    update(now, input) {
      outgoing.send(now, { input });
      for (const message of incoming.receive(now)) state = message.state;
    },
  };
}
