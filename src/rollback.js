import { createChecker } from "./checksum.js";
import { createState, IDLE, step } from "./game.js";

// Nobody decides. Each side guesses the other's key, keeps the
// states it passed through, and redoes the ticks where the guess was wrong.
// Holding your own key for inputDelay ticks leaves that many fewer ticks to guess.
// With `check`, each key carries a checksum of the last state with no guess in it,
// and the fight stops at the first one that does not match.
export function createRollback({ me, seed, inputDelay = 0, maxGuess, outgoing, incoming, advance = step, check = false }) {
  // states[0] is the last one with no guess in it.
  let states = [createState(seed)];
  const checker = check ? createChecker() : null;
  checker?.mine(states[0]);
  let mine = [];
  let guesses = [];
  let lastTheirs = IDLE;
  let latest = [];
  let redone = 0;
  const theirs = new Map();
  const held = [];
  for (let tick = 0; tick < inputDelay; tick++) {
    theirs.set(tick, IDLE);
    held.push(IDLE);
  }

  const current = () => states.at(-1);

  // Keys stay held for a while, so the best guess is the last one. Hits are never guessed.
  const guess = () => ({ move: lastTheirs.move, hit: false });

  function run(input, their) {
    states.push(advance(current(), me === 0 ? [input, their] : [their, input]));
    guesses.push(their);
    latest.push(current());
  }

  // Goes back to the first wrong guess and runs again, with the real keys where they are known.
  function correct() {
    const first = states[0].tick;
    const isWrong = (their, i) => {
      const real = theirs.get(first + i);
      return real && (real.move !== their.move || real.hit !== their.hit);
    };
    const wrong = guesses.findIndex(isWrong);
    if (wrong === -1) return;

    states = states.slice(0, wrong + 1);
    guesses = guesses.slice(0, wrong);
    for (let i = wrong; i < mine.length; i++) {
      run(mine[i], theirs.get(first + i) ?? guess());
      redone++;
    }
  }

  // Forgets the states that no longer have anything to correct.
  function settle() {
    while (states.length > 1 && theirs.has(states[0].tick)) {
      theirs.delete(states[0].tick);
      states.shift();
      mine.shift();
      guesses.shift();
      checker?.mine(states[0]);
    }
  }

  return {
    get state() {
      return current();
    },
    get settled() {
      return states[0];
    },
    // Every state computed by the last update, the redone ones included.
    get latest() {
      return latest;
    },
    get redone() {
      return redone;
    },
    // The first tick where the checksums disagreed, or null.
    get split() {
      return checker?.split ?? null;
    },
    // Returns false while it waits for the other player.
    update(now, input) {
      latest = [];
      for (const message of incoming.receive(now)) {
        theirs.set(message.tick, message.input);
        lastTheirs = message.input;
        checker?.theirs(message.sum);
      }
      if (checker && checker.split !== null) return false;
      correct();
      settle();

      const { tick } = current();
      if (tick - states[0].tick >= maxGuess) return false;

      const key = { tick: tick + inputDelay, input };
      outgoing.send(now, checker ? { ...key, sum: checker.latest } : key);
      held.push(input);
      mine.push(held.shift());
      run(mine.at(-1), theirs.get(tick) ?? guess());
      settle();
      return true;
    },
  };
}
