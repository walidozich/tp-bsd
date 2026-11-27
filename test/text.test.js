import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, normalizeKeepSymbols } from "../src/text.js";

test("R1: uppercases and drops spaces and punctuation", () => {
  assert.equal(normalize("Bonjour, le monde !"), "BONJOURLEMONDE");
});

test("R1: strips French diacritics", () => {
  assert.equal(normalize("Rendez-vous à midi, élève ça"), "RENDEZVOUSAMIDIELEVECA");
  assert.equal(normalize("ÀÂÄÉÈÊËÎÏÔÖÙÛÜŸÇ"), "AAAEEEEIIOOUUUYC");
});

test("R1: expands ligatures Œ and Æ", () => {
  assert.equal(normalize("cœur Ætna"), "COEURAETNA");
});

test("R1: drops digits and non-latin characters", () => {
  assert.equal(normalize("abc123 مرحبا xyz"), "ABCXYZ");
});

test("R1: empty or letterless input gives empty string", () => {
  assert.equal(normalize(""), "");
  assert.equal(normalize("123 !?"), "");
});

test("R6: Vigenère normalization uppercases and strips accents, keeps everything else", () => {
  assert.equal(normalizeKeepSymbols("Clé à l'école"), "CLE A L'ECOLE");
  assert.equal(normalizeKeepSymbols("la clé, 14h"), "LA CLE, 14H");
  assert.equal(normalizeKeepSymbols("cœur\nÆtna !"), "COEUR\nAETNA !");
});
