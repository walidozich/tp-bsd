// DOM wiring only. Cipher logic lives in src/ciphers/.

import { normalize } from "../text.js";
import { caesarEncrypt, caesarDecrypt } from "../ciphers/caesar.js";

function show(el, text) {
  el.textContent = text;
  el.hidden = text === "";
}

function wireCaesar() {
  const form = document.getElementById("caesar-form");
  const message = document.getElementById("caesar-message");
  const key = document.getElementById("caesar-key");
  const normalized = document.getElementById("caesar-normalized");
  const error = document.getElementById("caesar-error");
  const result = document.getElementById("caesar-result");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(normalized, "");
    show(error, "");
    result.textContent = "";

    const text = normalize(message.value);
    if (text === "") {
      show(error, "Le message ne contient aucune lettre A à Z.");
      return;
    }
    if (text !== message.value) {
      show(normalized, `Message normalisé : ${text}`);
    }

    const rawKey = key.value.trim();
    const k = Number(rawKey);
    if (rawKey === "" || !Number.isInteger(k)) {
      show(error, "La clé doit être un nombre entier.");
      return;
    }

    const action = event.submitter?.dataset.action;
    result.textContent = action === "decrypt" ? caesarDecrypt(text, k) : caesarEncrypt(text, k);
  });
}

wireCaesar();
