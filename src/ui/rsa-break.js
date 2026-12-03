import { breakRsa, rsaApply, parseMessage } from "../ciphers/rsa.js";
import { show, runCipher } from "./common.js";
import { readNumber, describeWord } from "./rsa.js";

/** R13: factor n from the public key, then decrypt. */
export function wireRsaBreak() {
  const $ = (id) => document.getElementById(`rsabreak-${id}`);
  const form = $("form");
  const error = $("error");
  const output = $("output");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show(error, "");
    output.hidden = true;
    const n = readNumber($("n"));
    const e = readNumber($("e"));

    const done = runCipher(error, () => {
      const { numbers, word } = parseMessage($("message").value);
      if (word !== null) throw new RangeError("Le message chiffré doit être une suite de nombres.");
      const key = breakRsa(n, e);
      return { key, plain: rsaApply(numbers, key.d, n) };
    });
    if (done === null) return;

    const { p, q, phi, d } = done.key;
    $("p").textContent = String(p);
    $("q").textContent = String(q);
    $("phi").textContent = String(phi);
    $("d").textContent = String(d);
    $("steps").textContent =
      `Diviseurs essayés : 2, 3, 4… jusqu'à ${p}, car ${n} mod ${p} = 0. ` +
      `Puis d comme à l'onglet RSA : (${e} × ${d}) mod ${phi} = 1.`;
    $("result").textContent = done.plain.join(" ");
    show($("word"), describeWord(done.plain));
    output.hidden = false;
  });
}
