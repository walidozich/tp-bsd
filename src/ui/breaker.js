import { normalizeKeepSymbols } from "../text.js";
import { breakVigenere } from "../ciphers/vigenere-breaker.js";
import { vigenereDecrypt } from "../ciphers/vigenere.js";
import { show, runCipher } from "./common.js";

function cell(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

export function wireBreaker() {
  const form = document.getElementById("breaker-form");
  const message = document.getElementById("breaker-message");
  const lengthInput = document.getElementById("breaker-key");
  const error = document.getElementById("breaker-error");
  const output = document.getElementById("breaker-output");
  const keyOut = document.getElementById("breaker-result");
  const tbody = document.querySelector("#breaker-columns tbody");
  const plaintext = document.getElementById("breaker-plaintext");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    output.hidden = true;

    const text = normalizeKeepSymbols(message.value);
    const raw = lengthInput.value.trim();
    const length = raw === "" ? NaN : Number(raw);

    const found = runCipher(error, () => breakVigenere(text, length));
    if (found === null) return;

    keyOut.textContent = found.key;
    tbody.replaceChildren(
      ...found.columns.map((c, i) => {
        const tr = document.createElement("tr");
        const th = cell("th", String(i + 1));
        th.scope = "row";
        tr.append(
          th,
          cell("td", c.letter),
          cell("td", `${c.count} / ${c.size}`),
          cell("td", String(c.shift)),
          cell("td", c.keyLetter),
        );
        return tr;
      }),
    );
    plaintext.textContent = vigenereDecrypt(text, found.key);
    output.hidden = false;
  });
}
