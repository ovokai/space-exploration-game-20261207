/* Starfall Survey — seeded random numbers and small math helpers.
   One job: deterministic sector generation so every run charts the same sky. */
'use strict';

/* Mulberry32: a tiny fast seeded PRNG. */
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Pick an integer in [min, max] from a random source. */
function randomInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1));
}

/* Pick one entry from an array. */
function randomChoice(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

/* Clamp a value into [min, max]. */
function clampValue(value, min, max) {
  return value < min ? min : (value > max ? max : value);
}

/* Linear interpolation between a and b. */
function lerpValue(a, b, t) {
  return a + (b - a) * t;
}

/* Euclidean distance between two points. */
function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
