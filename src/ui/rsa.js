import { makeKeys } from "../ciphers/rsa.js";
import { show, runCipher } from "./common.js";

/** Empty input is NaN so the cipher reports it, like any non-integer. */
function readNumber(input) {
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
  });
}
