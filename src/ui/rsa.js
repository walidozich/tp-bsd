import { makeKeys, rsaApply, parseMessage, numbersToWord } from "../ciphers/rsa.js";
import { show, runCipher } from "./common.js";

/** Empty input is NaN so the cipher reports it, like any non-integer. */
export function readNumber(input) {
  const raw = input.value.trim();
  return raw === "" ? NaN : Number(raw);
}

export function wireRsa() {
  const form = document.getElementById("rsa-keys-form");
  const [p, q, e] = ["p", "q", "e"].map((id) => document.getElementById(`rsa-${id}`));
  const error = document.getElementById("rsa-keys-error");
  const out = document.getElementById("rsa-keys");
  const field = (id) => document.getElementById(`rsa-${id}`);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    out.hidden = true;
    const [pv, qv, ev] = [p, q, e].map(readNumber);
    const keys = runCipher(error, () => makeKeys(pv, qv, ev));
    if (keys === null) return;

    field("n").textContent = String(keys.n);
    field("phi").textContent = String(keys.phi);
    field("d").textContent = String(keys.d);
    field("public").textContent = `(${keys.n}, ${ev})`;
    field("private").textContent = `(${keys.n}, ${keys.d})`;
    field("steps").textContent =
      `Vérification de e : aucun nombre de 2 à ${ev} ne divise à la fois ${ev} et φ = ${keys.phi}. ` +
      `d trouvé en essayant d = 1, 2, 3… : (${ev} × ${keys.d}) mod ${keys.phi} = 1.`;
    out.hidden = false;
    // Step 2 uses the keys just built.
    field("key-n").value = String(keys.n);
    field("key-e").value = String(ev);
    field("key-d").value = String(keys.d);
  });

  wireCipher(field);
}

/** Step 2 (R12): encrypt with (n, e) or decrypt with (n, d), numbers or a word. */
function wireCipher(field) {
  const form = document.getElementById("rsa-form");
  const error = field("error");
  const normalized = field("normalized");
  const result = field("result");
  const word = field("word");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    show(normalized, "");
    show(word, "");
    result.textContent = "";
    const decrypt = event.submitter?.dataset.action === "decrypt";
    const n = readNumber(field("key-n"));
    const exponent = readNumber(field(decrypt ? "key-d" : "key-e"));

    const done = runCipher(error, () => {
      const message = parseMessage(field("message").value);
      return { message, numbers: rsaApply(message.numbers, exponent, n) };
    });
    if (done === null) return;

    if (done.message.word !== null) {
      show(normalized, `Mot ${done.message.word} → nombres ${done.message.numbers.join(" ")}`);
    }
    result.textContent = done.numbers.join(" ");
    if (!decrypt) return;
    show(word, describeWord(done.numbers));
  });
}

/** Decrypted numbers as letters, or which numbers prevent it. */
export function describeWord(numbers) {
  const letters = numbersToWord(numbers);
  return letters === null
    ? `Pas de mot : ${numbers.filter((x) => x > 25).join(", ")} dépasse 25 (mauvaise clé ?).`
    : `En lettres (A = 0 … Z = 25) : ${letters}`;
}
