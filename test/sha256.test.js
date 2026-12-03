import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sha256Hex } from "../src/ciphers/sha256.js";

// Independent reference: Node's own hash module (not Web Crypto, which sha256.js uses).
const reference = (data) => createHash("sha256").update(data).digest("hex");

test("R14 acceptance: abc, empty text and BSD", async () => {
  assert.equal(
    await sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(
    await sha256Hex(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal(
    await sha256Hex("BSD"),
    "49d9777da612e1f4e9269fa9f93ea324a66f9dcc7722ad812de124ef3f266d93",
  );
});

test("R14: the text is hashed exactly as typed (UTF-8, case, accents, spaces kept)", async () => {
  for (const text of ["Clé à l'école\n", "bsd", "BSD ", "€ 😀 العربية"]) {
    assert.equal(await sha256Hex(text), reference(Buffer.from(text, "utf8")));
  }
  assert.notEqual(await sha256Hex("bsd"), await sha256Hex("BSD"));
});

test("R14: lowercase hex, 64 characters", async () => {
  assert.match(await sha256Hex("CryptoBox"), /^[0-9a-f]{64}$/);
});

test("R15: a file's bytes are hashed as they are (Uint8Array or ArrayBuffer)", async () => {
  const bytes = new Uint8Array(256 * 1024).map((_, i) => (i * 31) % 256);
  const expected = reference(bytes);
  assert.equal(await sha256Hex(bytes), expected);
  assert.equal(await sha256Hex(bytes.buffer), expected);
  assert.equal(await sha256Hex(new Uint8Array(0)), reference(""));
});

test("R15: one changed byte gives a different fingerprint", async () => {
  const a = new TextEncoder().encode("rapport final v1");
  const b = a.slice();
  b[b.length - 1] ^= 1;
  assert.notEqual(await sha256Hex(a), await sha256Hex(b));
  assert.equal(await sha256Hex(a), await sha256Hex(a.slice()));
});
