// Text conventions shared by every cipher: uppercase A-Z only, A=0 ... Z=25.

const A = 65;

// Ligatures that NFD does not decompose into a base letter.
const LIGATURES = { Œ: "OE", Æ: "AE", ß: "SS" };

/** Uppercase, strip diacritics, expand ligatures, keep only A-Z. */
export function normalize(input) {
  return input
    .toUpperCase()
    .replace(/[ŒÆß]/g, (c) => LIGATURES[c])
    .normalize("NFD")
    .replace(/[^A-Z]/g, "");
}

export function toIndex(letter) {
  return letter.charCodeAt(0) - A;
}

export function fromIndex(index) {
  return String.fromCharCode(A + index);
}

/** Mathematical modulo: result always in 0..n-1, also for negative x. */
export function mod(x, n) {
  return ((x % n) + n) % n;
}
