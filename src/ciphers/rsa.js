// Toy RSA, coded by hand as the subject asks (no RSA library, no ready-made modular power).
// Words: A = 0 ... Z = 25, each letter encrypted on its own (one number per letter).
// Numbers are plain JS numbers: r x m < n x n must stay below 2^53 to be exact, so n is
// capped at 94 906 265 (floor of sqrt(2^53)).

import { normalize, toIndex, fromIndex } from "../text.js";

export const MAX_N = 94906265;

function assertInteger(value, name) {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} doit être un nombre entier.`);
  }
}

/** n > 25 so every letter fits, n <= MAX_N so r x m stays exact. */
function assertModulus(n) {
  assertInteger(n, "n");
  if (n <= 25) {
    throw new RangeError(`n = ${n} : il faut n > 25 pour chiffrer une lettre (A = 0 … Z = 25).`);
  }
  if (n > MAX_N) {
    throw new RangeError(`n = ${n} est trop grand pour ce RSA jouet (maximum ${MAX_N}).`);
  }
}

/** Trial division: no divisor from 2 to sqrt(x). */
function isPrime(x) {
  if (x < 2) return false;
  for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
  return true;
}

/** Subject: no number from 2 to e may divide both e and phi. Throws naming the first one. */
function checkE(e, phi) {
  if (e < 2) throw new RangeError("e doit être un entier supérieur ou égal à 2.");
  for (let k = 2; k <= e; k++) {
    if (e % k === 0 && phi % k === 0) {
      throw new RangeError(`e = ${e} n'est pas valable : ${k} divise à la fois e et φ = ${phi}.`);
    }
  }
}

/** Subject: try d = 1, 2, 3... until (e x d) mod phi = 1. Always found once e passed checkE. */
function findD(e, phi) {
  let d = 1;
  while ((e * d) % phi !== 1) d++;
  return d;
}

/** R11: from p, q, e build { n, phi, d }. */
export function makeKeys(p, q, e) {
  assertInteger(p, "p");
  assertInteger(q, "q");
  assertInteger(e, "e");
  if (!isPrime(p)) throw new RangeError(`p = ${p} n'est pas premier.`);
  if (!isPrime(q)) throw new RangeError(`q = ${q} n'est pas premier.`);
  if (p === q) throw new RangeError("p et q doivent être différents.");
  const n = p * q;
  assertModulus(n);
  const phi = (p - 1) * (q - 1);
  checkE(e, phi);
  return { n, phi, d: findD(e, phi) };
}

/** Subject's puissance_mod: r = 1, then repeat e times r = (r x m) mod n. */
export function powerMod(m, e, n) {
  let r = 1;
  for (let i = 0; i < e; i++) r = (r * m) % n;
  return r;
}

/**
 * R12: encrypt (exponent e) or decrypt (exponent d) each number with key (n, exponent).
 * Every number must satisfy 0 <= x < n.
 */
export function rsaApply(numbers, exponent, n) {
  assertModulus(n);
  if (!Number.isInteger(exponent) || exponent < 1) {
    throw new RangeError("L'exposant (e ou d) doit être un entier supérieur ou égal à 1.");
  }
  for (const x of numbers) {
    if (x >= n) throw new RangeError(`Le nombre ${x} doit être inférieur à n = ${n}.`);
  }
  return numbers.map((x) => powerMod(x, exponent, n));
}

/**
 * Reads a message: either numbers separated by spaces or commas, or a word (normalized,
 * A = 0 ... Z = 25). Returns { numbers, word } where word is null for numeric input.
 */
export function parseMessage(text) {
  const tokens = text.split(/[\s,;]+/).filter((t) => t !== "");
  if (tokens.length === 0) throw new RangeError("Le message est vide.");
  const hasDigit = /\d/.test(text);
  const word = normalize(text);
  if (hasDigit && word !== "") {
    throw new RangeError("Entrez soit des nombres, soit un mot, pas les deux.");
  }
  if (!hasDigit) {
    if (word === "") throw new RangeError("Le message ne contient ni nombre ni lettre A à Z.");
    return { numbers: [...word].map(toIndex), word };
  }
  const numbers = tokens.map((t) => {
    if (!/^\d+$/.test(t)) throw new RangeError(`« ${t} » n'est pas un nombre entier positif.`);
    return Number(t);
  });
  return { numbers, word: null };
}

/** Numbers back to letters (A = 0 ... Z = 25), or null if one of them is above 25. */
export function numbersToWord(numbers) {
  if (numbers.some((x) => x > 25)) return null;
  return numbers.map(fromIndex).join("");
}

/**
 * R13: break a public key (n, e). Try divisors 2, 3, 4... up to sqrt(n): the first one is p,
 * q = n / p. Then phi and d as when building keys (makeKeys checks q is prime and e is valid).
 */
export function breakRsa(n, e) {
  assertModulus(n);
  for (let p = 2; p * p <= n; p++) {
    if (n % p === 0) {
      const q = n / p;
      const { phi, d } = makeKeys(p, q, e);
      return { p, q, phi, d };
    }
  }
  throw new RangeError(`n = ${n} est premier : aucun diviseur, impossible de trouver p et q.`);
}
