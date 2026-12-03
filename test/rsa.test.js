import { test } from "node:test";
import assert from "node:assert/strict";
import {
  makeKeys,
  powerMod,
  rsaApply,
  parseMessage,
  numbersToWord,
  breakRsa,
} from "../src/ciphers/rsa.js";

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

test("R12: powerMod is the subject's loop: r = 1, then e times r = (r x m) mod n", () => {
  assert.equal(powerMod(9, 3, 55), 14);
  assert.equal(powerMod(14, 27, 55), 9);
  assert.equal(powerMod(7, 0, 55), 1);
  assert.equal(powerMod(0, 5, 55), 0);
});

test("R12 acceptance: n 55, e 3 encrypts 9 to 14; d 27 decrypts 14 to 9", () => {
  assert.deepEqual(rsaApply([9], 3, 55), [14]);
  assert.deepEqual(rsaApply([14], 27, 55), [9]);
});

test("R12 acceptance: BSD encrypts to 1 2 27 with n 55, e 3", () => {
  const { numbers } = parseMessage("BSD");
  assert.deepEqual(numbers, [1, 18, 3]);
  assert.deepEqual(rsaApply(numbers, 3, 55), [1, 2, 27]);
});

test("R12 acceptance: n 3233, e 17 encrypts 65 to 2790; d 2753 decrypts it back", () => {
  assert.deepEqual(rsaApply([65], 17, 3233), [2790]);
  assert.deepEqual(rsaApply([2790], 2753, 3233), [65]);
});

test("R12: a word round-trips through encrypt then decrypt", () => {
  const { n, d } = makeKeys(61, 53, 17);
  const { numbers } = parseMessage("Été à l'usthb");
  assert.equal(numbersToWord(rsaApply(rsaApply(numbers, 17, n), d, n)), "ETEALUSTHB");
});

test("R12: messages are numbers (spaces or commas) or a word, not both", () => {
  assert.deepEqual(parseMessage(" 120, 4501  37\n9 "), {
    numbers: [120, 4501, 37, 9],
    word: null,
  });
  assert.deepEqual(parseMessage("bsd"), { numbers: [1, 18, 3], word: "BSD" });
  assert.throws(() => parseMessage("BSD 12"), {
    name: "RangeError",
    message: /soit des nombres, soit un mot/,
  });
  assert.throws(() => parseMessage("  "), { name: "RangeError", message: /vide/ });
  assert.throws(() => parseMessage("12 -3"), { name: "RangeError", message: /-3/ });
  assert.throws(() => parseMessage("1.5"), { name: "RangeError", message: /1\.5/ });
});

test("R12: numbers back to letters only when all are 25 or less", () => {
  assert.equal(numbersToWord([1, 18, 3]), "BSD");
  assert.equal(numbersToWord([0, 25]), "AZ");
  assert.equal(numbersToWord([1, 27]), null);
});

test("R12: numbers must be below n; n and the exponent are checked", () => {
  assert.throws(() => rsaApply([55], 3, 55), {
    name: "RangeError",
    message: /55.*inférieur à n = 55/,
  });
  assert.throws(() => rsaApply([1], 3, 20), { name: "RangeError", message: /n > 25/ });
  assert.throws(() => rsaApply([1], 3, 95000000), { name: "RangeError", message: /trop grand/ });
  assert.throws(() => rsaApply([1], 0, 55), { name: "RangeError", message: /exposant/ });
  assert.throws(() => rsaApply([1], NaN, 55), { name: "RangeError", message: /exposant/ });
});

test("R13 acceptance: n 3233, e 17 factors to p 53, q 61, then phi 3120, d 2753", () => {
  assert.deepEqual(breakRsa(3233, 17), { p: 53, q: 61, phi: 3120, d: 2753 });
});

test("R13: p is the first divisor found trying 2, 3, 4...", () => {
  assert.deepEqual(breakRsa(55, 3), { p: 5, q: 11, phi: 40, d: 27 });
  assert.equal(breakRsa(2 * 101, 3).p, 2);
});

test("R13: breaking the public key decrypts what it encrypted", () => {
  const c = rsaApply(parseMessage("CRYPTO").numbers, 13, 4757); // 67 x 71
  const { d } = breakRsa(4757, 13);
  assert.equal(numbersToWord(rsaApply(c, d, 4757)), "CRYPTO");
});

test("R13: a prime n, n with more than two factors, or a bad e is reported", () => {
  assert.throws(() => breakRsa(53, 3), { name: "RangeError", message: /n = 53 est premier/ });
  assert.throws(() => breakRsa(3 * 5 * 7, 11), {
    name: "RangeError",
    message: /q = 35 n'est pas premier/,
  });
  assert.throws(() => breakRsa(55, 5), { name: "RangeError", message: /5 divise à la fois/ });
  assert.throws(() => breakRsa(20, 3), { name: "RangeError", message: /n > 25/ });
  assert.throws(() => breakRsa(NaN, 3), { name: "RangeError", message: /n doit être/ });
});
