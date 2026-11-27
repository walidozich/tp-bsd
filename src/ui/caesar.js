import { caesarEncrypt, caesarDecrypt, caesarBruteForce } from "../ciphers/caesar.js";
import { show, readMessage } from "./common.js";

export function wireCaesar() {
  const form = document.getElementById("caesar-form");
  const message = document.getElementById("caesar-message");
  const key = document.getElementById("caesar-key");
  const normalized = document.getElementById("caesar-normalized");
  const error = document.getElementById("caesar-error");
  const result = document.getElementById("caesar-result");
  const table = document.getElementById("caesar-bruteforce");
  const tbody = table.querySelector("tbody");

  function renderBruteForce(rows) {
    tbody.replaceChildren(
      ...rows.map(({ key: k, plaintext }) => {
        const tr = document.createElement("tr");
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = String(k);
        const td = document.createElement("td");
        td.textContent = plaintext;
        tr.append(th, td);
        return tr;
      }),
    );
    table.hidden = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    result.textContent = "";
    table.hidden = true;

    const notes = [];
    const text = readMessage(message, error, notes);
    show(normalized, notes.join("\n"));
    if (text === null) return;

    const action = event.submitter?.dataset.action;
    if (action === "bruteforce") {
      renderBruteForce(caesarBruteForce(text));
      return;
    }

    const rawKey = key.value.trim();
    const k = Number(rawKey);
    if (rawKey === "" || !Number.isInteger(k)) {
      show(error, "La clé doit être un nombre entier.");
      return;
    }

    result.textContent = action === "decrypt" ? caesarDecrypt(text, k) : caesarEncrypt(text, k);
  });
}
