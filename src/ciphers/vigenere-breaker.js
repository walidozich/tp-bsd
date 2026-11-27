// Vigenère breaker for a known key length L (French text):
// 1. keep only the letters A-Z;
// 2. split into L columns: letters 1, 1+L, 1+2L... in column 1, letters 2, 2+L... in column 2;
// 3. in each column the most frequent letter is taken as an encrypted E
//    (ties: the alphabetically first letter wins);
// 4. shift = (that letter - E) mod 26, key letter = letter of rank shift (A = 0).

import { toIndex, fromIndex, mod, isLetter } from "../text.js";

const E = toIndex("E");

/** Returns { key, columns: [{ letter, count, size, shift, keyLetter }] }. */
export function breakVigenere(ciphertext, length) {
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError("La longueur de clé doit être un entier supérieur ou égal à 1.");
  }
  const letters = [...ciphertext].filter(isLetter);
  if (letters.length === 0) {
    throw new RangeError("Le texte chiffré ne contient aucune lettre A à Z.");
  }
  if (length > letters.length) {
    throw new RangeError(
      `La longueur de clé (${length}) dépasse le nombre de lettres du texte (${letters.length}).`,
    );
  }

  const counts = Array.from({ length }, () => new Array(26).fill(0));
  const sizes = new Array(length).fill(0);
  letters.forEach((letter, i) => {
    counts[i % length][toIndex(letter)]++;
    sizes[i % length]++;
  });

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

/**
 * Unknown key length: runs the breaker for L = 2..10 (skipping L longer than the text).
 * Returns [{ length, key }]. The right length is the smallest one giving readable text;
 * its multiples also read well (the key repeated), which is why the smallest is kept.
 */
export function searchKeyLengths(ciphertext) {
  const letterCount = [...ciphertext].filter(isLetter).length;
  if (letterCount === 0) {
    throw new RangeError("Le texte chiffré ne contient aucune lettre A à Z.");
  }
  const rows = [];
  for (let length = 2; length <= Math.min(10, letterCount); length++) {
    rows.push({ length, key: breakVigenere(ciphertext, length).key });
  }
  return rows;
}
