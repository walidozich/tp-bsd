import { test } from "node:test";
import assert from "node:assert/strict";
import { vigenereEncrypt, vigenereDecrypt } from "../src/ciphers/vigenere.js";

test("R6 acceptance: key CLE, ATTAQUE A L'AUBE encrypts to CEXCBYG L P'CFFG", () => {
  assert.equal(vigenereEncrypt("ATTAQUE A L'AUBE", "CLE"), "CEXCBYG L P'CFFG");
});

test("R6 acceptance: key TP, LA CLE, 14H encrypts to EP VAX, 14W", () => {
  assert.equal(vigenereEncrypt("LA CLE, 14H", "TP"), "EP VAX, 14W");
});

test("R6 acceptance: both examples decrypt back", () => {
  assert.equal(vigenereDecrypt("CEXCBYG L P'CFFG", "CLE"), "ATTAQUE A L'AUBE");
  assert.equal(vigenereDecrypt("EP VAX, 14W", "TP"), "LA CLE, 14H");
});

test("R6: the key advances only on letters", () => {
  // Same letters, different separators: identical letter stream.
  assert.equal(vigenereEncrypt("AB CD", "BC"), "BD DF");
  assert.equal(vigenereEncrypt("A,B-1C D", "BC"), "B,D-1D F");
});

test("R6: key A leaves the text unchanged; one-letter key is a Caesar shift", () => {
  assert.equal(vigenereEncrypt("BONJOUR, 2026", "A"), "BONJOUR, 2026");
  assert.equal(vigenereEncrypt("BONJOUR", "D"), "ERQMRXU");
});

test("R6: decrypt inverts encrypt on text with punctuation and newlines", () => {
  const msg = "IL ETAIT UNE FOIS, EN 1830...\nUNE BERGERE !";
  for (const key of ["CLE", "JKOTHTLYK", "Z", "LONGUECLEDETEST"]) {
    assert.equal(vigenereDecrypt(vigenereEncrypt(msg, key), key), msg);
  }
});

test("R6: an empty key is rejected", () => {
  assert.throws(() => vigenereEncrypt("ABC", ""), RangeError);
  assert.throws(() => vigenereDecrypt("ABC", ""), RangeError);
});
