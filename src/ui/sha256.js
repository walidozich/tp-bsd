import { sha256Hex } from "../ciphers/sha256.js";
import { show } from "./common.js";

/** R14: fingerprint of the text exactly as typed. */
export function wireSha256Text() {
  const $ = (id) => document.getElementById(`sha256-${id}`);
  let latest = 0; // a slower earlier digest must not overwrite a newer one

  $("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = $("message").value;
    const call = ++latest;
    const hex = await sha256Hex(text);
    if (call !== latest) return;
    $("result").textContent = hex;
    const bytes = new TextEncoder().encode(text).length;
    show($("bytes"), `${bytes} octet${bytes > 1 ? "s" : ""} en UTF-8, empreinte de 256 bits.`);
  });
}
