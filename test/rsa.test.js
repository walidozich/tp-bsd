import { test } from "node:test";
import assert from "node:assert/strict";
import { makeKeys } from "../src/ciphers/rsa.js";

test("R11 acceptance: p 5, q 11, e 3 gives n 55, phi 40, d 27", () => {
  const k = makeKeys(5, 11, 3);
  assert.equal(k.n, 55);
  assert.equal(k.phi, 40);
  assert.equal(k.d, 27);
});

test("R11 acceptance: p 61, q 53, e 17 gives n 3233, phi 3120, d 2753", () => {
  const k = makeKeys(61, 53, 17);
  assert.equal(k.n, 3233);
  assert.equal(k.phi, 3120);
  assert.equal(k.d, 2753);
});

test("R11: d is the first d >= 1 with (e x d) mod phi = 1", () => {
  const { phi, d } = makeKeys(5, 11, 3);
  assert.equal((3 * d) % phi, 1);
  for (let x = 1; x < d; x++) assert.notEqual((3 * x) % phi, 1);
});

test("R11: e sharing a divisor with phi is rejected, naming the divisor", () => {
  // phi = 40; 4 and 40 are both divisible by 2.
  assert.throws(() => makeKeys(5, 11, 4), { name: "RangeError", message: /2 divise à la fois/ });
  // phi = 40; 5 divides both 5 and 40.
  assert.throws(() => makeKeys(5, 11, 5), { name: "RangeError", message: /5 divise à la fois/ });
});

test("R11: p and q must be distinct primes", () => {
  assert.throws(() => makeKeys(6, 11, 3), {
    name: "RangeError",
    message: /p = 6 n'est pas premier/,
  });
  assert.throws(() => makeKeys(5, 9, 3), {
    name: "RangeError",
    message: /q = 9 n'est pas premier/,
  });
  assert.throws(() => makeKeys(1, 11, 3), {
    name: "RangeError",
    message: /p = 1 n'est pas premier/,
  });
  assert.throws(() => makeKeys(11, 11, 3), { name: "RangeError", message: /différents/ });
});

test("R11: n must be greater than 25 (one letter per number)", () => {
  assert.throws(() => makeKeys(2, 11, 3), { name: "RangeError", message: /n = 22.*25/ });
});

test("R11: n above 94 906 265 is rejected (exact JS arithmetic)", () => {
  assert.doesNotThrow(() => makeKeys(9733, 9749, 5)); // n = 94 887 017
  assert.throws(() => makeKeys(9739, 9767, 5), { name: "RangeError", message: /trop grand/ });
});

test("R11: p, q, e must be integers and e at least 2", () => {
  assert.throws(() => makeKeys(5.5, 11, 3), RangeError);
  assert.throws(() => makeKeys(5, 11, NaN), RangeError);
  assert.throws(() => makeKeys(5, 11, 1), { name: "RangeError", message: /e doit être/ });
});
