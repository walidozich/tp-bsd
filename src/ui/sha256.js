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

const sizeFormat = new Intl.NumberFormat("fr-FR");

/** R15: two local files, each with name, size and fingerprint, then the verdict. */
export function wireSha256Files() {
  const $ = (id) => document.getElementById(`sha256-${id}`);
  const error = $("files-error");
  const verdict = $("verdict");
  const hashes = [null, null]; // fingerprint of each slot once computed
  const latest = [0, 0]; // a file picked while another is still hashing wins

  function showVerdict() {
    const [a, b] = hashes;
    if (a === null || b === null) return show(verdict, "");
    show(verdict, a === b ? "Fichiers identiques" : "Fichiers modifiés");
    verdict.classList.toggle("different", a !== b);
  }

  [1, 2].forEach((slot, i) => {
    const input = $(`file${slot}`);
    input.addEventListener("change", async () => {
      const call = ++latest[i];
      const file = input.files[0];
      hashes[i] = null;
      show(error, "");
      showVerdict();
      $(`file${slot}-info`).hidden = !file;
      if (!file) return;
      $(`file${slot}-name`).textContent = file.name;
      $(`file${slot}-size`).textContent =
        `${sizeFormat.format(file.size)} octet${file.size > 1 ? "s" : ""}`;
      $(`file${slot}-hash`).textContent = "calcul en cours…";

      let hex;
      try {
        hex = await sha256Hex(await file.arrayBuffer());
      } catch (err) {
        // Unreadable file (deleted, permission, too large for memory): say so in the page.
        console.warn("Lecture impossible :", err);
        if (call !== latest[i]) return;
        $(`file${slot}-hash`).textContent = "illisible";
        show(error, `Impossible de lire le fichier ${slot} (${file.name}).`);
        return;
      }
      if (call !== latest[i]) return;
      $(`file${slot}-hash`).textContent = hex;
      hashes[i] = hex;
      showVerdict();
    });
  });
}
