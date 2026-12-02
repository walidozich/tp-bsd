import { caesarEncrypt, caesarDecrypt, caesarAutoKey } from "../ciphers/caesar.js";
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
  const best = document.getElementById("caesar-best");

  function renderBruteForce({ rows, best: top }) {
    tbody.replaceChildren(
      ...rows.map(({ key: k, plaintext, score }) => {
        const tr = document.createElement("tr");
        if (k === top.key) tr.className = "best-row";
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = String(k);
        const td = document.createElement("td");
        td.textContent = plaintext;
        const sc = document.createElement("td");
        sc.className = "score";
        sc.textContent = score.toFixed(2);
        tr.append(th, td, sc);
        return tr;
      }),
    );
    show(best, `Clé la plus probable : k = ${top.key} → ${top.plaintext}`);
    table.hidden = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    result.textContent = "";
    table.hidden = true;
    show(best, "");

    const notes = [];
    const text = readMessage(message, error, notes);
    show(normalized, notes.join("\n"));
    if (text === null) return;

    const action = event.submitter?.dataset.action;
    if (action === "bruteforce") {
      renderBruteForce(caesarAutoKey(text));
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
