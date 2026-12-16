import { normalizeKeepSymbols } from "../text.js";
import { breakVigenere, autoKeyLength } from "../ciphers/vigenere-breaker.js";
import { vigenereDecrypt } from "../ciphers/vigenere.js";
import { show, runCipher, setNumber } from "./common.js";

const PREVIEW_LENGTH = 70;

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
  const columnsBody = document.querySelector("#breaker-columns tbody");
  const plaintext = document.getElementById("breaker-plaintext");
  const search = document.getElementById("breaker-search");
  const searchBody = search.querySelector("tbody");
  const breakButton = form.querySelector('[data-action="break"]');
  const bestOut = document.getElementById("breaker-best");

  function showBreak(text, found) {
    keyOut.textContent = found.key;
    columnsBody.replaceChildren(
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
  }

  function showSearch(text, { rows, best }) {
    searchBody.replaceChildren(
      ...rows.map(({ length, key, chi, readable }) => {
        const tr = document.createElement("tr");
        const th = cell("th", String(length));
        th.scope = "row";
        // Only the start is shown, so only the start is decrypted (the key position depends
        // only on the letters before, so this equals the start of the full decryption).
        const head = text.slice(0, PREVIEW_LENGTH * 3);
        const preview = vigenereDecrypt(head, key).replace(/\s+/g, " ").slice(0, PREVIEW_LENGTH);
        const pick = cell("button", "Choisir");
        pick.type = "button";
        pick.className = "pick";
        pick.dataset.length = String(length);
        pick.addEventListener("click", () => {
          setNumber(lengthInput, length);
          form.requestSubmit(breakButton);
        });
        const action = document.createElement("td");
        action.append(pick);
        const keyCell = cell("td", key);
        keyCell.className = "key";
        const previewCell = cell("td", `${preview}…`);
        previewCell.className = "preview";
        const chiCell = cell("td", `${chi.toFixed(2)}${readable ? " ✓" : ""}`);
        chiCell.className = "score";
        if (readable) tr.classList.add("readable");
        if (length === best?.length) tr.classList.add("best-row");
        tr.append(th, keyCell, previewCell, chiCell, action);
        return tr;
      }),
    );
    search.hidden = false;

    // R10: the smallest readable length is chosen on its own and broken like R7.
    if (best === null) {
      show(
        bestOut,
        "Aucune longueur de 2 à 10 ne donne un texte lisible (texte trop court, ou clé plus longue que 10).",
      );
      return;
    }
    show(bestOut, `Longueur la plus probable : L = ${best.length}, clé ${best.key}`);
    setNumber(lengthInput, best.length);
    showBreak(text, breakVigenere(text, best.length));
  }

  // Results belong to one ciphertext: clear them as soon as it changes.
  message.addEventListener("input", () => {
    output.hidden = true;
    search.hidden = true;
    show(bestOut, "");
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    show(bestOut, "");
    output.hidden = true;
    const text = normalizeKeepSymbols(message.value);

    if (event.submitter?.dataset.action === "search") {
      const found = runCipher(error, () => autoKeyLength(text));
      if (found !== null) showSearch(text, found);
      else search.hidden = true;
      return;
    }

    const raw = lengthInput.value.trim();
    const length = raw === "" ? NaN : Number(raw);
    const found = runCipher(error, () => breakVigenere(text, length));
    if (found !== null) showBreak(text, found);
  });
}
