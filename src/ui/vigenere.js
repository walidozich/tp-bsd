import { normalize, normalizeKeepSymbols, isLetter } from "../text.js";
import { vigenereEncrypt, vigenereDecrypt } from "../ciphers/vigenere.js";
import { show, runCipher } from "./common.js";

export function wireVigenere() {
  const form = document.getElementById("vigenere-form");
  const message = document.getElementById("vigenere-message");
  const key = document.getElementById("vigenere-key");
  const normalized = document.getElementById("vigenere-normalized");
  const error = document.getElementById("vigenere-error");
  const result = document.getElementById("vigenere-result");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    result.textContent = "";

    // Vigenère keeps spaces and punctuation (R6), unlike the brique 1 ciphers.
    const text = normalizeKeepSymbols(message.value);
    const k = normalize(key.value);
    const notes = [];
    if (text !== message.value) notes.push(`Message normalisé :\n${text}`);
    if (k !== key.value) notes.push(`Clé normalisée : ${k}`);
    show(normalized, notes.join("\n"));
    if (![...text].some(isLetter)) {
      show(error, "Le message ne contient aucune lettre A à Z.");
      return;
    }

    const fn = event.submitter?.dataset.action === "decrypt" ? vigenereDecrypt : vigenereEncrypt;
    const out = runCipher(error, () => fn(text, k));
    if (out !== null) result.textContent = out;
  });
}
