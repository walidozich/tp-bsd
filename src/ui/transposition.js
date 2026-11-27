import { normalize } from "../text.js";
import { transpositionEncrypt, transpositionDecrypt } from "../ciphers/transposition.js";
import { show, readMessage, runCipher } from "./common.js";

export function wireTransposition() {
  const form = document.getElementById("transposition-form");
  const message = document.getElementById("transposition-message");
  const key = document.getElementById("transposition-key");
  const normalized = document.getElementById("transposition-normalized");
  const error = document.getElementById("transposition-error");
  const result = document.getElementById("transposition-result");
  const padding = document.getElementById("transposition-padding");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    show(padding, "");
    result.textContent = "";

    const notes = [];
    const text = readMessage(message, error, notes);
    const k = normalize(key.value);
    if (k !== key.value) notes.push(`Mot-clé normalisé : ${k}`);
    show(normalized, notes.join("\n"));
    if (text === null) return;

    const decrypt = event.submitter?.dataset.action === "decrypt";
    const fn = decrypt ? transpositionDecrypt : transpositionEncrypt;
    const out = runCipher(error, () => fn(text, k));
    if (out === null) return;
    result.textContent = out;
    if (decrypt && out.endsWith("X")) {
      show(
        padding,
        "Les X en fin de message peuvent être du remplissage ajouté au chiffrement : ils ne sont pas retirés.",
      );
    }
  });
}
