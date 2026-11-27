// Monoalphabetic substitution: the key is a 26-letter alphabet,
// A is replaced by key[0], B by key[1], ..., Z by key[25].
// Message and key must already be normalized (A-Z only).

import { toIndex, fromIndex } from "../text.js";

/** Throws a RangeError (in French) unless key is a permutation of A-Z. */
export function validateSubstitutionKey(key) {
  if (key.length !== 26) {
    throw new RangeError(`La clé doit contenir 26 lettres (${key.length} reçues).`);
  }
  const seen = new Set();
  const duplicated = new Set();
  for (const letter of key) {
    if (seen.has(letter)) duplicated.add(letter);
    seen.add(letter);
  }
  if (duplicated.size > 0) {
    const missing = [];
    for (let i = 0; i < 26; i++) {
      if (!seen.has(fromIndex(i))) missing.push(fromIndex(i));
    }
    throw new RangeError(
      `Lettres en double : ${[...duplicated].sort().join(", ")}. ` +
        `Lettres manquantes : ${missing.join(", ")}.`,
    );
  }
}

export function substitutionEncrypt(text, key) {
  validateSubstitutionKey(key);
  let out = "";
  for (const letter of text) out += key[toIndex(letter)];
  return out;
}

export function substitutionDecrypt(text, key) {
  validateSubstitutionKey(key);
  const inverse = new Array(26);
  for (let i = 0; i < 26; i++) inverse[toIndex(key[i])] = fromIndex(i);
  let out = "";
  for (const letter of text) out += inverse[toIndex(letter)];
  return out;
}
