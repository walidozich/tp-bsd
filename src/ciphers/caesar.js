// Caesar cipher: C = (M + k) mod 26, M = (C - k) mod 26.
// Input must already be normalized (A-Z only).

import { toIndex, fromIndex, mod } from "../text.js";

function assertKey(k) {
  if (!Number.isInteger(k)) {
    throw new RangeError("La clé doit être un nombre entier.");
  }
}

function shift(text, k) {
  let out = "";
  for (const letter of text) {
    out += fromIndex(mod(toIndex(letter) + k, 26));
  }
  return out;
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
