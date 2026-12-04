// Starlight Cartographer — a tiny seeded random number generator.
// One job: deterministic numbers, so a staged screenshot and a replayed run look
// the same every time. Mulberry32: small, fast, and good enough for starfields.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element from an array with a seeded random.
export function pickRandom(random, array) {
  return array[Math.floor(random() * array.length)];
}
