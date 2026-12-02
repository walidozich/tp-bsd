// Caesar cipher: C = (M + k) mod 26, M = (C - k) mod 26.
// Input must already be normalized (A-Z only).

import { mod } from "../text.js";
import { frenchScore } from "./french.js";

function assertKey(k) {
  if (!Number.isInteger(k)) {
    throw new RangeError("La clé doit être un nombre entier.");
  }
}

const A = 65;
const decoder = new TextDecoder();

function shift(text, k) {
  // Shifted alphabet computed once (as character codes), then one lookup per letter.
  // Filling a byte array and decoding it once is far faster than 100 000 string appends.
  const shifted = new Uint8Array(26);
  for (let i = 0; i < 26; i++) shifted[i] = A + mod(i + k, 26);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = shifted[text.charCodeAt(i) - A];
  return decoder.decode(out);
}

export function caesarEncrypt(text, k) {
  assertKey(k);
  return shift(text, k);
}

export function caesarDecrypt(text, k) {
  assertKey(k);
  return shift(text, -k);
}

/** Every candidate decryption for k = 1..25 (k = 0 is the ciphertext itself). */
export function caesarBruteForce(text) {
  const rows = [];
  for (let key = 1; key <= 25; key++) {
    rows.push({ key, plaintext: shift(text, -key) });
  }
  return rows;
}

/**
 * Brute force that also finds the key on its own (R9): each candidate gets a French score,
 * the lowest score is the most probable key. Returns { rows: [{ key, plaintext, score }], best }.
 */
export function caesarAutoKey(text) {
  const rows = caesarBruteForce(text).map((row) => ({ ...row, score: frenchScore(row.plaintext) }));
  const best = rows.reduce((a, b) => (b.score < a.score ? b : a));
  return { rows, best };
}
