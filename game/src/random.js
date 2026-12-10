// Seeded dice for NINEFOLD PASS: one small generator every other module shares,
// so the same seed always builds the same mountain and the same fight odds.

/** Turn any short text into a stable 32-bit seed number. */
export function hashSeed(text) {
  let hash = 2166136261;
  const words = String(text);
  for (let index = 0; index < words.length; index += 1) {
    hash ^= words.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** A mulberry32 generator: fast, small, and repeatable from one seed. */
export function makeDice(seed) {
  let state = seed >>> 0;
  return function nextDice() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll one die with `sides` faces, 1..sides. */
export function rollDie(dice, sides) {
  return 1 + Math.floor(dice() * sides);
}

/** Pick one entry from a list, uniformly. */
export function pickFrom(dice, list) {
  return list[Math.floor(dice() * list.length)];
}

/** Shuffle a copy of a list in place order, using the seeded dice. */
export function shuffleList(dice, list) {
  const copy = list.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(dice() * (index + 1));
    const held = copy[index];
    copy[index] = copy[other];
    copy[other] = held;
  }
  return copy;
}

/** An integer between low and high, inclusive. */
export function rollBetween(dice, low, high) {
  return low + Math.floor(dice() * (high - low + 1));
}
