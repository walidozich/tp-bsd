// Text conventions shared by every cipher: uppercase A-Z only, A=0 ... Z=25.

const A = 65;

// Ligatures that NFD does not decompose into a base letter.
const LIGATURES = { Œ: "OE", Æ: "AE", ß: "SS" };

function stripAccents(input) {
  return input
    .toUpperCase()
    .replace(/[ŒÆß]/g, (c) => LIGATURES[c])
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** Uppercase, strip diacritics, expand ligatures, keep only A-Z (brique 1 ciphers). */
export function normalize(input) {
  return stripAccents(input).replace(/[^A-Z]/g, "");
}

/** Uppercase, strip diacritics, expand ligatures, keep every other character (Vigenère). */
export function normalizeKeepSymbols(input) {
  return stripAccents(input);
}

export function isLetter(char) {
  return char >= "A" && char <= "Z";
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
