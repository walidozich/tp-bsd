import { test } from "node:test";
import assert from "node:assert/strict";
import { caesarEncrypt, caesarDecrypt } from "../src/ciphers/caesar.js";

test("R2 acceptance: k=3, BONJOUR encrypts to ERQMRXU", () => {
  assert.equal(caesarEncrypt("BONJOUR", 3), "ERQMRXU");
});

test("R2 acceptance: k=3, ERQMRXU decrypts to BONJOUR", () => {
  assert.equal(caesarDecrypt("ERQMRXU", 3), "BONJOUR");
});

test("R2: wraps around the end of the alphabet", () => {
  assert.equal(caesarEncrypt("XYZ", 3), "ABC");
  assert.equal(caesarDecrypt("ABC", 3), "XYZ");
});

test("R2: keys outside 0..25 are reduced mod 26, negatives included", () => {
  assert.equal(caesarEncrypt("BONJOUR", 29), "ERQMRXU");
  assert.equal(caesarEncrypt("BONJOUR", -23), "ERQMRXU");
  assert.equal(caesarEncrypt("BONJOUR", 0), "BONJOUR");
  assert.equal(caesarEncrypt("BONJOUR", 26), "BONJOUR");
});

test("R2: decrypt inverts encrypt for every key", () => {
  const msg = "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG";
  for (let k = -30; k <= 30; k++) {
    assert.equal(caesarDecrypt(caesarEncrypt(msg, k), k), msg);
  }
});

test("R2: non-integer key is rejected", () => {
  assert.throws(() => caesarEncrypt("ABC", 1.5), RangeError);
  assert.throws(() => caesarEncrypt("ABC", Number.NaN), RangeError);
  assert.throws(() => caesarDecrypt("ABC", "3"), RangeError);
});
