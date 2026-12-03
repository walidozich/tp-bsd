import { show } from "./common.js";

const count = new Intl.NumberFormat("fr-FR");
const seconds = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** R16: 4-letter password from its SHA-256, searched in a Web Worker with a progress bar. */
export function wirePassword() {
  const $ = (id) => document.getElementById(`password-${id}`);
  const progress = $("progress");
  let worker = null;

  function stop() {
    worker?.terminate();
    worker = null;
    $("running").hidden = true;
  }

  $("form").addEventListener("submit", (event) => {
    event.preventDefault();
    stop(); // a new search replaces the one still running
    show($("error"), "");
    show($("status"), "");
    $("result").textContent = "";
    progress.value = 0;
    $("count").textContent = "";
    $("running").hidden = false;
    const started = performance.now();

    worker = new Worker(new URL("./password-worker.js", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }) => {
      if (data.type === "progress") {
        progress.max = data.total;
        progress.value = data.tried;
        $("count").textContent = `${count.format(data.tried)} / ${count.format(data.total)} mots`;
        return;
      }
      stop();
      if (data.type === "invalid") return show($("error"), data.message);
      const time = `${seconds.format((performance.now() - started) / 1000)} s`;
      if (data.word === null) {
        show($("status"), `Aucun mot de 4 lettres de AAAA à ZZZZ n'a cette empreinte (${time}).`);
        return;
      }
      $("result").textContent = data.word;
      show($("status"), `Mot de passe trouvé en ${time}.`);
    });
    worker.addEventListener("error", (err) => {
      stop();
      console.error("Recherche du mot de passe :", err.message);
      show($("error"), "La recherche a échoué (erreur interne).");
    });
    worker.postMessage($("hash").value);
  });
}
