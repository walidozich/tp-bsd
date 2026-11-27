import { test } from "node:test";
import assert from "node:assert/strict";
import { breakVigenere, searchKeyLengths } from "../src/ciphers/vigenere-breaker.js";
import { vigenereEncrypt, vigenereDecrypt } from "../src/ciphers/vigenere.js";
import { normalizeKeepSymbols } from "../src/text.js";
import { FRENCH_TEXT } from "./fixtures/french.js";

const PLAIN = normalizeKeepSymbols(FRENCH_TEXT);

test("R7: recovers keys of various lengths from a French text", () => {
  for (const key of ["CLE", "BRUTE", "SECRET", "JKOTHTLYK"]) {
    const cipher = vigenereEncrypt(PLAIN, key);
    assert.equal(breakVigenere(cipher, key.length).key, key, `key ${key}`);
  }
});

test("R7: decrypting with the recovered key gives back the original text", () => {
  const cipher = vigenereEncrypt(PLAIN, "BRUTE");
  const { key } = breakVigenere(cipher, 5);
  assert.equal(vigenereDecrypt(cipher, key), PLAIN);
});

test("R7: only letters count; spaces, punctuation and newlines are ignored", () => {
  const cipher = vigenereEncrypt(PLAIN, "BRUTE");
  const lettersOnly = cipher.replace(/[^A-Z]/g, "");
  assert.deepEqual(breakVigenere(cipher, 5), breakVigenere(lettersOnly, 5));
});

test("R7: column i holds letters i, i+L, i+2L... and its most frequent letter is an encrypted E", () => {
  // L=2: column 1 = letters 1,3,5,7 = "HHHA", column 2 = letters 2,4,6,8 = "IBIC".
  const { key, columns } = breakVigenere("HIHBHIAC", 2);
  assert.deepEqual(
    columns.map((c) => [c.letter, c.count, c.size, c.shift, c.keyLetter]),
    [
      ["H", 3, 4, 3, "D"], // H - E = 3 -> D
      ["I", 2, 4, 4, "E"], // I - E = 4 -> E
    ],
  );
  assert.equal(key, "DE");
});

test("R7: negative shift wraps by adding 26", () => {
  // Most frequent letter A: A - E = -4 -> 22 -> W.
  assert.equal(breakVigenere("AAAB", 1).key, "W");
});

test("R7: ties are broken by the alphabetically first letter", () => {
  assert.equal(breakVigenere("BABA", 1).columns[0].letter, "A");
  assert.equal(breakVigenere("ZYYZ", 1).columns[0].letter, "Y");
});

test("R7: invalid inputs are rejected", () => {
  assert.throws(() => breakVigenere("123 !", 2), RangeError); // no letters
  assert.throws(() => breakVigenere("ABCDEF", 0), RangeError);
  assert.throws(() => breakVigenere("ABCDEF", 1.5), RangeError);
  assert.throws(() => breakVigenere("ABC", 4), RangeError); // L > number of letters
});

test("R8: tries every key length from 2 to 10", () => {
  const cipher = vigenereEncrypt(PLAIN, "SECRET");
  assert.deepEqual(
    searchKeyLengths(cipher).map((c) => c.length),
    [2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
});

test("R8: the true length gives the true key; its multiples give the key repeated", () => {
  const rows = searchKeyLengths(vigenereEncrypt(PLAIN, "CLE"));
  const keyFor = (l) => rows.find((r) => r.length === l).key;
  assert.equal(keyFor(3), "CLE");
  assert.equal(keyFor(6), "CLECLE");
  assert.equal(keyFor(9), "CLECLECLE");
  // Wrong lengths do not give a repetition of the true key.
  assert.notEqual(keyFor(4), "CLEC");
});

test("R8: an unknown 7-letter key is found at L = 7", () => {
  const rows = searchKeyLengths(vigenereEncrypt(PLAIN, "LIMONAD"));
  assert.equal(rows.find((r) => r.length === 7).key, "LIMONAD");
});

test("R8: lengths longer than the number of letters are skipped", () => {
  assert.deepEqual(
    searchKeyLengths("ABCD").map((c) => c.length),
    [2, 3, 4],
  );
});

test("R8: a text without letters is rejected", () => {
  assert.throws(() => searchKeyLengths("123 !"), RangeError);
});
