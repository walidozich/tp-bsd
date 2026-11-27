import { normalize } from "../text.js";
import { substitutionEncrypt, substitutionDecrypt } from "../ciphers/substitution.js";
import { show, readMessage, runCipher } from "./common.js";

export function wireSubstitution() {
  const form = document.getElementById("substitution-form");
  const message = document.getElementById("substitution-message");
  const key = document.getElementById("substitution-key");
  const normalized = document.getElementById("substitution-normalized");
  const error = document.getElementById("substitution-error");
  const result = document.getElementById("substitution-result");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    result.textContent = "";

    const notes = [];
    const text = readMessage(message, error, notes);
    const k = normalize(key.value);
    if (k !== key.value) notes.push(`Clé normalisée : ${k}`);
    show(normalized, notes.join("\n"));
    if (text === null) return;

    const fn =
      event.submitter?.dataset.action === "decrypt" ? substitutionDecrypt : substitutionEncrypt;
    const out = runCipher(error, () => fn(text, k));
    if (out !== null) result.textContent = out;
  });
}
