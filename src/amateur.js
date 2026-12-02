import { step } from "./game.js";
import { createLockstep } from "./lockstep.js";

// How most people build it the first time: lockstep, with the damage drawn by Math.random
// and nothing to check that both sides still agree.

// Each computer draws its own number, so each side can compute a different damage.
export const drawWithMathRandom = (state, inputs) => step({ ...state, seed: Math.floor(Math.random() * 2 ** 32) }, inputs);

// Lockstep holds your key for the whole trip, and never less than 3 ticks, so it never stops to wait.
export const amateurHold = (delay) => Math.max(3, delay);

export function createAmateur({ delay, ...options }) {
  return createLockstep({ ...options, inputDelay: amateurHold(delay), advance: drawWithMathRandom });
}
