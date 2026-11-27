// Vigenère cipher: C = (M + key[j]) mod 26, where j counts letters only.
// Spaces, digits and punctuation are copied unchanged and do not consume a key letter.
// Text must be normalized with normalizeKeepSymbols, key with normalize (A-Z only).

import { toIndex, fromIndex, mod, isLetter } from "../text.js";

function assertKey(key) {
  if (key.length === 0) {
    throw new RangeError("La clé doit contenir au moins une lettre.");
  }
}

function apply(text, key, sign) {
  let out = "";
  let j = 0;
  for (const char of text) {
    if (isLetter(char)) {
      out += fromIndex(mod(toIndex(char) + sign * toIndex(key[j % key.length]), 26));
      j++;
    } else {
      out += char;
    }
  }
  return out;
}

export function vigenereEncrypt(text, key) {
  assertKey(key);
  return apply(text, key, 1);
}

export function vigenereDecrypt(text, key) {
  assertKey(key);
  return apply(text, key, -1);
}
