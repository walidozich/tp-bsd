import { test } from "node:test";
import assert from "node:assert/strict";
import { chiSquared, wordCoverage, frenchScore } from "../src/ciphers/french.js";
import { normalize } from "../src/text.js";
import { FRENCH_TEXT } from "./fixtures/french.js";

const FRENCH = normalize(FRENCH_TEXT);

test("R9: French text has a much lower chi2 than random-looking letters", () => {
  assert.ok(chiSquared(FRENCH) < 0.2, `French chi2 ${chiSquared(FRENCH)}`);
  assert.ok(chiSquared("QZXWKJYVQZXWKJYV") > 5);
});

test("R9: chi2 ignores non-letters; no letters gives Infinity", () => {
  assert.equal(chiSquared("LE CHAT, 12 !"), chiSquared("LECHAT"));
  assert.equal(chiSquared(""), Infinity);
});

test("R9: word coverage counts letters inside common French words", () => {
  assert.equal(wordCoverage("BONJOUR"), 1); // BON + JOUR
  assert.equal(wordCoverage("QZXWK"), 0);
  // ET + LE cover 4 of 6 letters (QQ uncovered).
  assert.equal(wordCoverage("ETQQLE"), 4 / 6);
});

test("R9: score = chi2 x (1 - coverage), lower is more French", () => {
  const t = "LEMATINLAPETITEVILLE";
  assert.equal(frenchScore(t), chiSquared(t) * (1 - wordCoverage(t)));
  assert.ok(frenchScore(FRENCH) < frenchScore("XKCDQZWVJYXKCDQZWVJY"));
});

test("R9: only the first 1000 letters are scored", () => {
  const long = FRENCH.slice(0, 1000) + "Z".repeat(5000);
  assert.equal(frenchScore(long), frenchScore(FRENCH.slice(0, 1000)));
});
