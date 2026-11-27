import { test } from "node:test";
import assert from "node:assert/strict";
import {
  substitutionEncrypt,
  substitutionDecrypt,
  validateSubstitutionKey,
} from "../src/ciphers/substitution.js";

const KEY = "QWERTYUIOPASDFGHJKLZXCVBNM";
const IDENTITY = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

test("R3 acceptance: ATTAQUE encrypts to QZZQJXT", () => {
  assert.equal(substitutionEncrypt("ATTAQUE", KEY), "QZZQJXT");
});

test("R3 acceptance: QZZQJXT decrypts to ATTAQUE", () => {
  assert.equal(substitutionDecrypt("QZZQJXT", KEY), "ATTAQUE");
});

test("R3: A maps to key[0], B to key[1], ..., Z to key[25]", () => {
  assert.equal(substitutionEncrypt(IDENTITY, KEY), KEY);
});

test("R3: identity key leaves the message unchanged", () => {
  assert.equal(substitutionEncrypt("BONJOUR", IDENTITY), "BONJOUR");
  assert.equal(substitutionDecrypt("BONJOUR", IDENTITY), "BONJOUR");
});

test("R3: decrypt inverts encrypt", () => {
  const msg = "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG";
  const key = "ZYXWVUTSRQPONMLKJIHGFEDCBA";
  assert.equal(substitutionDecrypt(substitutionEncrypt(msg, key), key), msg);
  assert.equal(substitutionDecrypt(substitutionEncrypt(msg, KEY), KEY), msg);
});

test("R3: a valid key passes validation", () => {
  assert.doesNotThrow(() => validateSubstitutionKey(KEY));
});

test("R3: key of wrong length is rejected with the length in the message", () => {
  assert.throws(() => validateSubstitutionKey("QWERTY"), {
    name: "RangeError",
    message: /26 lettres.*6/,
  });
  assert.throws(() => validateSubstitutionKey(KEY + "A"), {
    name: "RangeError",
    message: /26 lettres.*27/,
  });
});

test("R3: key with duplicates names the duplicated and missing letters", () => {
  // Second Q replaces W: Q is duplicated, W is missing.
  const bad = "QQERTYUIOPASDFGHJKLZXCVBNM";
  assert.throws(
    () => validateSubstitutionKey(bad),
    (err) => {
      assert.equal(err.name, "RangeError");
      assert.match(err.message, /double.*Q/);
      assert.match(err.message, /manquante.*W/);
      return true;
    },
  );
});

test("R3: encrypt and decrypt refuse an invalid key", () => {
  assert.throws(() => substitutionEncrypt("ABC", "ABC"), RangeError);
  assert.throws(() => substitutionDecrypt("ABC", "ABC"), RangeError);
});
