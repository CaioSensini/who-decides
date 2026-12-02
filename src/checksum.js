// A short summary of a state. Two sides with the same state always get the same number,
// so they can compare games by sending a number instead of the whole state.
export function checksum({ tick, seed, players }) {
  let hash = 2166136261;
  for (const value of [tick, seed, ...players.flatMap(({ x, hp, busy }) => [x, hp, busy])]) {
    hash = Math.imul(hash ^ value, 16777619) >>> 0;
  }
  return hash;
}

// Keeps this side's summaries until the other side's arrive, and remembers the first tick
// where they disagree. Only states with no guess in them are compared.
export function createChecker() {
  const mine = new Map();
  const theirs = new Map();
  let split = null;

  function compare(tick) {
    if (!mine.has(tick) || !theirs.has(tick)) return;
    if (mine.get(tick) !== theirs.get(tick)) split ??= tick;
    mine.delete(tick);
    theirs.delete(tick);
  }

  return {
    get split() {
      return split;
    },
    // The summary to send along with the next key.
    latest: null,
    mine(state) {
      const sum = { tick: state.tick, value: checksum(state) };
      this.latest = sum;
      mine.set(sum.tick, sum.value);
      compare(sum.tick);
    },
    theirs(sum) {
      if (!sum) return;
      theirs.set(sum.tick, sum.value);
      compare(sum.tick);
      // Summaries arrive in order, so this side's older ones will never be compared.
      for (const tick of mine.keys()) if (tick < sum.tick) mine.delete(tick);
    },
  };
}
