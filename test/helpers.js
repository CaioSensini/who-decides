// Repeatable players: the same seed always presses the same buttons.
// Odd seeds tend to walk right and even ones left, so a pair meets and fights.
export function scriptedPlayer(seed) {
  const ahead = seed % 2 ? 1 : -1;
  return () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    const roll = (seed >>> 16) % 6;
    return { move: [ahead, 0, ahead, ahead, 0, -ahead][roll], hit: roll > 2 };
  };
}
