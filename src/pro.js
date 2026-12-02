import { step } from "./game.js";
import { createRollback } from "./rollback.js";

// The same fight made right, with three changes:
// rollback, so your key does not wait for the other's;
// a seed, so both sides draw the same damage (step in game.js already draws this way);
// and a checksum, so both sides stop the fight if they ever disagree.

// Rollback holds your key for 2 ticks, and longer when the trip is long, so it never guesses
// more than 2 ticks. Holding it less would make the opponent jump around on screen.
export const proHold = (delay) => Math.max(2, delay - 2);

// More than this many ticks to guess, and it stops to wait.
export const MAX_GUESS = 12;

export function createPro({ delay, advance = step, ...options }) {
  return createRollback({ ...options, inputDelay: proHold(delay), maxGuess: MAX_GUESS, check: true, advance });
}
