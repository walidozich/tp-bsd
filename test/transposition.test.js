import { test } from "node:test";
import assert from "node:assert/strict";
import { transpositionEncrypt, transpositionDecrypt } from "../src/ciphers/transposition.js";

test("R4 acceptance: PORTE, RENDEZVOUSAMIDI encrypts to ESIEVMRZANOIDUD", () => {
  assert.equal(transpositionEncrypt("RENDEZVOUSAMIDI", "PORTE"), "ESIEVMRZANOIDUD");
});

test("R4 acceptance: PORTE, ESIEVMRZANOIDUD decrypts to RENDEZVOUSAMIDI", () => {
  assert.equal(transpositionDecrypt("ESIEVMRZANOIDUD", "PORTE"), "RENDEZVOUSAMIDI");
});

test("R4: columns are read in alphabetical order of the keyword letters", () => {
  // CAB: A (col 2) first, then B (col 3), then C (col 1). Rows ABC / DEF.
  assert.equal(transpositionEncrypt("ABCDEF", "CAB"), "BECFAD");
});

test("R4: last row is padded with X", () => {
  // CAB, rows ABC / DXX.
  assert.equal(transpositionEncrypt("ABCD", "CAB"), "BXCXAD");
});

test("R4: no padding when the message fills the last row exactly", () => {
  assert.equal(transpositionEncrypt("ABCDEF", "CAB").length, 6);
});

test("R4: keyword longer than the message gives a single padded row", () => {
  // PORTE on AB: row ABXXX, order E(5) O(2) P(1) R(3) T(4).
  assert.equal(transpositionEncrypt("AB", "PORTE"), "XBAXX");
});

test("R4: equal keyword letters are ranked left to right", () => {
  // BAA: first A (col 2), second A (col 3), then B (col 1). Rows ABC / DEF.
  assert.equal(transpositionEncrypt("ABCDEF", "BAA"), "BECFAD");
  // AAB: natural order.
  assert.equal(transpositionEncrypt("ABCDEF", "AAB"), "ADBECF");
});

test("R4: decrypt keeps the padding X (not removed)", () => {
  assert.equal(transpositionDecrypt("BXCXAD", "CAB"), "ABCDXX");
});

test("R4: decrypt inverts encrypt (modulo padding)", () => {
  const msg = "THEQUICKBROWNFOXJUMPSOVERTHELAZYDOG"; // 35 letters
  for (const kw of ["PORTE", "SECRET", "ZEBRA", "AB", "MISSISSIPPI"]) {
    const enc = transpositionEncrypt(msg, kw);
    assert.equal(enc.length % kw.length, 0);
    const dec = transpositionDecrypt(enc, kw);
    assert.equal(dec.slice(0, msg.length), msg);
    assert.match(dec.slice(msg.length), /^X*$/);
  }
});

test("R4: keyword must have at least 2 letters", () => {
  assert.throws(() => transpositionEncrypt("ABC", "A"), RangeError);
  assert.throws(() => transpositionEncrypt("ABC", ""), RangeError);
  assert.throws(() => transpositionDecrypt("ABC", "A"), RangeError);
});

test("R4: decrypt rejects a length that is not a multiple of the keyword length", () => {
  assert.throws(() => transpositionDecrypt("ESIEVMRZANOIDU", "PORTE"), {
    name: "RangeError",
    message: /multiple/,
  });
});
