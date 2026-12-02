import { test } from "node:test";
import assert from "node:assert/strict";
import {
  caesarEncrypt,
  caesarDecrypt,
  caesarBruteForce,
  caesarAutoKey,
} from "../src/ciphers/caesar.js";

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

test("R2 brute force: returns exactly the 25 keys 1..25 in order", () => {
  const rows = caesarBruteForce("ERQMRXU");
  assert.equal(rows.length, 25);
  assert.deepEqual(
    rows.map((r) => r.key),
    Array.from({ length: 25 }, (_, i) => i + 1),
  );
});

test("R2 brute force acceptance: ERQMRXU contains k=3 -> BONJOUR", () => {
  const row = caesarBruteForce("ERQMRXU").find((r) => r.key === 3);
  assert.equal(row.plaintext, "BONJOUR");
});

test("R2 brute force: each candidate is the decryption with its key", () => {
  for (const { key, plaintext } of caesarBruteForce("ERQMRXU")) {
    assert.equal(plaintext, caesarDecrypt("ERQMRXU", key));
  }
});

test("R2 brute force: key 0 (identity) is not a candidate", () => {
  const plaintexts = caesarBruteForce("ERQMRXU").map((r) => r.plaintext);
  assert.ok(!plaintexts.includes("ERQMRXU"));
});

test("R9 acceptance: brute force of ERQMRXU picks k = 3 (BONJOUR) on its own", () => {
  const { best } = caesarAutoKey("ERQMRXU");
  assert.equal(best.key, 3);
  assert.equal(best.plaintext, "BONJOUR");
});

test("R9: every one of the 25 candidates gets a score; best has the lowest", () => {
  const { rows, best } = caesarAutoKey("ERQMRXU");
  assert.deepEqual(
    rows.map((r) => r.key),
    Array.from({ length: 25 }, (_, i) => i + 1),
  );
  assert.ok(rows.every((r) => typeof r.score === "number"));
  assert.equal(best.score, Math.min(...rows.map((r) => r.score)));
});

test("R9: finds the key on a longer French sentence for every k", () => {
  const plain = "LEMATINLAPETITEVILLESEREVEILLELENTEMENT";
  for (let k = 1; k <= 25; k++) {
    assert.equal(caesarAutoKey(caesarEncrypt(plain, k)).best.key, k, `k=${k}`);
  }
});
