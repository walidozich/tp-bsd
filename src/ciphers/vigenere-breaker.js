// Vigenère breaker for a known key length L (French text):
// 1. keep only the letters A-Z;
// 2. split into L columns: letters 1, 1+L, 1+2L... in column 1, letters 2, 2+L... in column 2;
// 3. in each column the most frequent letter is taken as an encrypted E
//    (ties: the alphabetically first letter wins);
// 4. shift = (that letter - E) mod 26, key letter = letter of rank shift (A = 0).

import { toIndex, fromIndex, mod } from "../text.js";
import { vigenereDecrypt } from "./vigenere.js";
import { chiSquared } from "./french.js";

const E = toIndex("E");
const A = 65;

/** Step 1: only the letters A-Z count. Throws if there are none. */
function lettersOf(ciphertext) {
  const letters = ciphertext.replace(/[^A-Z]/g, "");
  if (letters.length === 0) {
    throw new RangeError("Le texte chiffré ne contient aucune lettre A à Z.");
  }
  return letters;
}

/** Steps 2-4 on letters already extracted. */
function analyse(letters, length) {
  if (length > letters.length) {
    throw new RangeError(
      `La longueur de clé (${length}) dépasse le nombre de lettres du texte (${letters.length}).`,
    );
  }

  const counts = Array.from({ length }, () => new Array(26).fill(0));
  const sizes = new Array(length).fill(0);
  for (let i = 0; i < letters.length; i++) {
    counts[i % length][letters.charCodeAt(i) - A]++;
    sizes[i % length]++;
  }

  const columns = counts.map((column, i) => {
    let best = 0;
    for (let c = 1; c < 26; c++) if (column[c] > column[best]) best = c; // strict >: first wins ties
    const shift = mod(best - E, 26);
    return {
      letter: fromIndex(best),
      count: column[best],
      size: sizes[i],
      shift,
      keyLetter: fromIndex(shift),
    };
  });
  return { key: columns.map((c) => c.keyLetter).join(""), columns };
}

/** Returns { key, columns: [{ letter, count, size, shift, keyLetter }] }. */
export function breakVigenere(ciphertext, length) {
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError("La longueur de clé doit être un entier supérieur ou égal à 1.");
  }
  return analyse(lettersOf(ciphertext), length);
}

/**
 * Unknown key length: runs the breaker for L = 2..10 (skipping L longer than the text).
 * Returns [{ length, key }]. The right length is the smallest one giving readable text;
 * its multiples also read well (the key repeated), which is why the smallest is kept.
 * The letters are extracted once and reused for every L.
 */
export function searchKeyLengths(ciphertext) {
  const letters = lettersOf(ciphertext);
  const rows = [];
  for (let length = 2; length <= Math.min(10, letters.length); length++) {
    rows.push({ length, key: analyse(letters, length).key });
  }
  return rows;
}

// R10: a length is readable when its decryption has chi2 < 0.75 (calibrated: the right length
// scores <= 0.47 from about 640 letters, wrong lengths >= 1.06). Only a prefix is decrypted.
const READABLE = 0.75;
const SAMPLE = 1000;

/**
 * Unknown key length, picked automatically: for L = 2..10, decrypt with the key found and
 * measure chi2. Returns { rows: [{ length, key, chi, readable }], best } where best is the
 * smallest readable row (multiples of the true length read well too), or null if none is.
 */
export function autoKeyLength(ciphertext) {
  const sample = lettersOf(ciphertext).slice(0, SAMPLE);
  const rows = searchKeyLengths(ciphertext).map(({ length, key }) => {
    const chi = chiSquared(vigenereDecrypt(sample, key));
    return { length, key, chi, readable: chi < READABLE };
  });
  return { rows, best: rows.find((r) => r.readable) ?? null };
}
