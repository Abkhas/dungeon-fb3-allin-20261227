// Seeded randomness: one mulberry32 stream, plus a hash that turns a seed and a chamber number
// into a stable sub-seed, so chamber 37 looks the same on every visit of the same run.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(seed, index, salt = 0) {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (index + 1), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (salt + 0x27d4eb2f), 0xc2b2ae35) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}

export function pick(random, list) {
  return list[Math.floor(random() * list.length) % list.length];
}

export function range(random, low, high) {
  return low + random() * (high - low);
}

export function intRange(random, low, high) {
  return low + Math.floor(random() * (high - low + 1));
}
