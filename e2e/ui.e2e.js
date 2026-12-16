// Browser tests for the page (R5), driving headless Chrome over the DevTools protocol.
// No dependency: uses Node's built-in WebSocket and fetch. Requires google-chrome and python3.
// Run with: npm run test:e2e

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { FRENCH_TEXT } from "../test/fixtures/french.js";
import { vigenereEncrypt } from "../src/ciphers/vigenere.js";
import { normalizeKeepSymbols } from "../src/text.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTTP_PORT = 8199;
const CDP_PORT = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let server;
let chrome;
let profileDir;
let ws;
let nextId = 0;
const pending = new Map();
const consoleErrors = [];

async function waitFor(fn, what, tries = 50) {
  for (let i = 0; i < tries; i++) {
    const value = await fn().catch(() => undefined);
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (msg) =>
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result),
    );
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description);
  return res.result.value;
}

async function pressKey(key) {
  for (const type of ["keyDown", "keyUp"]) {
    await send("Input.dispatchKeyEvent", { type, key, code: key });
  }
}

/** Fills a panel's form, clicks an action, returns what the user sees. */
function run(panel, message, key, action) {
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("${panel}-" + id);
    document.getElementById("tab-${panel}").click();
    $("message").value = ${JSON.stringify(message)};
    $("key").value = ${JSON.stringify(key)};
    document.querySelector('#${panel}-form [data-action="${action}"]').click();
    const visible = (id) => ($(id) && !$(id).hidden ? $(id).textContent : null);
    const table = $("bruteforce");
    return {
      result: $("result").textContent || null,
      normalized: visible("normalized"),
      error: visible("error"),
      padding: visible("padding"),
      rows: table && !table.hidden
        ? [...table.querySelectorAll("tbody tr")].map((r) => [r.cells[0].textContent, r.cells[1].textContent])
        : null,
    };
  })()`);
}

before(async () => {
  server = spawn("python3", ["-m", "http.server", String(HTTP_PORT), "--bind", "127.0.0.1"], {
    cwd: ROOT,
    stdio: "ignore",
  });
  profileDir = mkdtempSync(join(tmpdir(), "cryptobox-e2e-"));
  chrome = spawn(
    "google-chrome",
    [
      "--headless=new",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  await waitFor(() => fetch(`http://127.0.0.1:${HTTP_PORT}/`).then((r) => r.ok), "http server");
  const targets = await waitFor(
    () => fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json()),
    "chrome",
  );
  ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) pending.get(msg.id)(msg);
    if (msg.method === "Runtime.exceptionThrown")
      consoleErrors.push(msg.params.exceptionDetails.exception?.description);
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error")
      consoleErrors.push(msg.params.entry.text);
  });
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  // Headless pages are unfocused; the Clipboard API requires a focused document.
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Browser.grantPermissions", {
    origin: `http://127.0.0.1:${HTTP_PORT}`,
    permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
  });
  await send("Page.navigate", { url: `http://127.0.0.1:${HTTP_PORT}/` });
  await waitFor(() => evaluate(`document.readyState === "complete"`), "page load");
});

after(async () => {
  ws?.close();
  server?.kill();
  // Chrome keeps writing its profile while it shuts down: wait for it before deleting.
  if (chrome && chrome.exitCode === null) {
    const exited = once(chrome, "exit");
    chrome.kill();
    await exited;
  }
  if (profileDir) rmSync(profileDir, { recursive: true, force: true });
});

test("R2 via UI: Caesar k=3, BONJOUR <-> ERQMRXU", async () => {
  assert.equal((await run("caesar", "BONJOUR", "3", "encrypt")).result, "ERQMRXU");
  assert.equal((await run("caesar", "ERQMRXU", "3", "decrypt")).result, "BONJOUR");
});

test("R1 via UI: normalized message is shown when it differs from the input", async () => {
  const out = await run("caesar", "Bonjour à tous !", "3", "encrypt");
  assert.equal(out.normalized, "Message normalisé : BONJOURATOUS");
  assert.equal(out.result, "ERQMRXUDWRXV");
});

test("R1/R2 via UI: errors are shown inline in French", async () => {
  assert.equal(
    (await run("caesar", "?!", "3", "encrypt")).error,
    "Le message ne contient aucune lettre A à Z.",
  );
  assert.equal(
    (await run("caesar", "BONJOUR", "1.5", "encrypt")).error,
    "La clé doit être un nombre entier.",
  );
});

test("R2 via UI: brute force renders 25 rows including k=3 BONJOUR", async () => {
  const out = await run("caesar", "ERQMRXU", "", "bruteforce");
  assert.equal(out.rows.length, 25);
  assert.deepEqual(out.rows[2], ["3", "BONJOUR"]);
});

test("R9 via UI: brute force picks the key on its own and highlights it", async () => {
  await run("caesar", "ERQMRXU", "", "bruteforce");
  assert.equal(
    await evaluate(`document.getElementById("caesar-best").textContent`),
    "Clé la plus probable : k = 3 → BONJOUR",
  );
  const highlighted = await evaluate(
    `[...document.querySelectorAll("#caesar-bruteforce tr.best-row")].map((r) => r.cells[0].textContent + ":" + r.cells[1].textContent)`,
  );
  assert.deepEqual(highlighted, ["3:BONJOUR"]);
  assert.equal(
    await evaluate(`document.querySelectorAll("#caesar-bruteforce td.score").length`),
    25,
  );
  // Encrypting afterwards hides the suggestion.
  await run("caesar", "BONJOUR", "3", "encrypt");
  assert.equal(await evaluate(`document.getElementById("caesar-best").hidden`), true);
});

test("R3 via UI: substitution ATTAQUE <-> QZZQJXT and key errors", async () => {
  const K = "QWERTYUIOPASDFGHJKLZXCVBNM";
  assert.equal((await run("substitution", "ATTAQUE", K, "encrypt")).result, "QZZQJXT");
  assert.equal((await run("substitution", "QZZQJXT", K, "decrypt")).result, "ATTAQUE");
  assert.equal(
    (await run("substitution", "ATTAQUE", "QQERTYUIOPASDFGHJKLZXCVBNM", "encrypt")).error,
    "Lettres en double : Q. Lettres manquantes : W.",
  );
});

test("R4 via UI: transposition PORTE, RENDEZVOUSAMIDI <-> ESIEVMRZANOIDUD", async () => {
  assert.equal(
    (await run("transposition", "RENDEZVOUSAMIDI", "PORTE", "encrypt")).result,
    "ESIEVMRZANOIDUD",
  );
  assert.equal(
    (await run("transposition", "ESIEVMRZANOIDUD", "PORTE", "decrypt")).result,
    "RENDEZVOUSAMIDI",
  );
});

test("R4 via UI: decrypting with trailing X warns about padding", async () => {
  const out = await run("transposition", "BXCXAD", "CAB", "decrypt");
  assert.equal(out.result, "ABCDXX");
  assert.match(out.padding, /remplissage/);
});

/** Types a text in the SHA-256 tab, clicks the button, waits for the fingerprint. */
async function sha256Text(text) {
  await evaluate(`(() => {
    document.getElementById("tab-sha256").click();
    document.getElementById("sha256-message").value = ${JSON.stringify(text)};
    document.getElementById("sha256-result").textContent = "";
    document.querySelector("#sha256-form button[type=submit]").click();
  })()`);
  return waitFor(
    () => evaluate(`document.getElementById("sha256-result").textContent`),
    "SHA-256 fingerprint",
  );
}

test("R14 via UI: the subject's fingerprints for abc, the empty text and BSD", async () => {
  assert.equal(
    await sha256Text("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(
    await sha256Text(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.equal(
    await sha256Text("BSD"),
    "49d9777da612e1f4e9269fa9f93ea324a66f9dcc7722ad812de124ef3f266d93",
  );
  assert.equal(
    await evaluate(`document.getElementById("sha256-bytes").textContent`),
    "3 octets en UTF-8, empreinte de 256 bits.",
  );
});

test("R14 via UI: the text is hashed as typed, not normalized", async () => {
  const text = "Clé à l'école";
  assert.equal(await sha256Text(text), createHash("sha256").update(text, "utf8").digest("hex"));
  assert.equal(
    await evaluate(`document.getElementById("sha256-bytes").textContent`),
    "16 octets en UTF-8, empreinte de 256 bits.",
  );
});

/** Picks a real file in one of the SHA-256 file inputs, as the file dialog would. */
async function pickFile(slot, path) {
  const { root } = await send("DOM.getDocument");
  const { nodeId } = await send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: `#sha256-file${slot}`,
  });
  await send("DOM.setFileInputFiles", { nodeId, files: [path] });
}

/** What the file comparison shows once every picked file has its fingerprint. */
async function fileComparison() {
  await waitFor(
    () =>
      evaluate(`[1, 2].every((i) => !document.getElementById("sha256-file" + i + "-hash")
        .textContent.includes("calcul"))`),
    "file fingerprints",
  );
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("sha256-" + id);
    const slot = (i) => $("file" + i + "-info").hidden
      ? null
      : ["name", "size", "hash"].map((k) => $("file" + i + "-" + k).textContent);
    return {
      files: [slot(1), slot(2)],
      verdict: $("verdict").hidden ? null : $("verdict").textContent,
      error: $("files-error").hidden ? null : $("files-error").textContent,
    };
  })()`);
}

test("R15 via UI: two files are fingerprinted, then compared", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cryptobox-files-"));
  try {
    const content = "Rapport de TP\nSHA-256 : même contenu, même empreinte.\n";
    const hash = createHash("sha256").update(content).digest("hex");
    const size = `${Buffer.byteLength(content)} octets`;
    writeFileSync(join(dir, "original.txt"), content);
    writeFileSync(join(dir, "copie.txt"), content);
    writeFileSync(join(dir, "modifie.txt"), content.replace("TP", "Tp"));
    await evaluate(`document.getElementById("tab-sha256").click()`);
    assert.equal(
      await evaluate(`document.getElementById("sha256-file2-info").checkVisibility()`),
      false,
    );

    await pickFile(1, join(dir, "original.txt"));
    let shown = await fileComparison();
    assert.deepEqual(shown.files[0], ["original.txt", size, hash]);
    assert.equal(shown.verdict, null); // one file only: nothing to compare yet

    await pickFile(2, join(dir, "copie.txt"));
    shown = await fileComparison();
    assert.deepEqual(shown.files[1], ["copie.txt", size, hash]);
    assert.equal(shown.verdict, "Fichiers identiques");

    await pickFile(2, join(dir, "modifie.txt"));
    shown = await fileComparison();
    assert.notEqual(shown.files[1][2], hash);
    assert.equal(shown.verdict, "Fichiers modifiés");
    assert.equal(shown.error, null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

/** Starts the R16 search in the page; returns at once (the search runs in a worker). */
function startPasswordSearch(fingerprint) {
  return evaluate(`(() => {
    document.getElementById("tab-sha256").click();
    document.getElementById("password-hash").value = ${JSON.stringify(fingerprint)};
    document.querySelector("#password-form button[type=submit]").click();
  })()`);
}

/** Waits (up to 15 s) for the R16 search to end, then returns what is shown. */
async function passwordOutcome() {
  await waitFor(
    () => evaluate(`document.getElementById("password-running").hidden`),
    "password search",
    75,
  );
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("password-" + id);
    return {
      word: $("result").textContent || null,
      status: $("status").hidden ? null : $("status").textContent,
      error: $("error").hidden ? null : $("error").textContent,
    };
  })()`);
}

test("R16 via UI: the fingerprint of a 4-letter word gives the word back", async () => {
  await startPasswordSearch(createHash("sha256").update("USTH").digest("hex"));
  const out = await passwordOutcome();
  assert.equal(out.word, "USTH");
  assert.match(out.status, /^Mot de passe trouvé en [\d,]+ s\.$/);
  assert.equal(
    await evaluate(`document.getElementById("password-running").checkVisibility()`),
    false,
  );
  assert.equal(out.error, null);
});

test("R16 via UI: the page stays usable while the search runs, with progress", async () => {
  await startPasswordSearch(createHash("sha256").update("ZZZZ").digest("hex"));
  const tried = await waitFor(
    () => evaluate(`document.getElementById("password-progress").value`),
    "progress",
  );
  assert.ok(tried > 0 && tried < 456976, `progress ${tried}`);
  // Another tab works meanwhile, and answers at once.
  const caesar = await run("caesar", "BONJOUR", "3", "encrypt");
  assert.equal(caesar.result, "ERQMRXU");
  assert.equal(await evaluate(`document.getElementById("password-running").hidden`), false);
  assert.equal((await passwordOutcome()).word, "ZZZZ");
});

test("R16 via UI: no match, and a malformed fingerprint, are reported in French", async () => {
  const t0 = Date.now();
  await startPasswordSearch(createHash("sha256").update("abcd").digest("hex"));
  const none = await passwordOutcome();
  const elapsed = Date.now() - t0;
  assert.equal(none.word, null);
  assert.match(none.status, /^Aucun mot de 4 lettres de AAAA à ZZZZ/);
  assert.ok(elapsed < 10000, `full search took ${elapsed} ms (spec: under 10 s)`);

  await startPasswordSearch("1234");
  const bad = await passwordOutcome();
  assert.equal(bad.word, null);
  assert.match(bad.error, /64 caractères hexadécimaux.*reçu 4 caractères/);
});

test("R5: user input is rendered as text, never as HTML", async () => {
  await run("substitution", "<img src=x onerror=alert(1)>", "<b>QWERTY", "encrypt");
  assert.equal(await evaluate(`document.querySelectorAll("main img, main b").length`), 0);
});

test("R5: one tab per cipher, only the selected panel is visible", async () => {
  await evaluate(`document.getElementById("tab-substitution").click()`);
  assert.equal(
    await evaluate(
      `[...document.querySelectorAll("[role=tabpanel]")].filter((p) => !p.hidden).map((p) => p.id).join()`,
    ),
    "panel-substitution",
  );
});

test("R5: arrow keys move between tabs (keyboard access)", async () => {
  await evaluate(
    `document.getElementById("tab-caesar").click(); document.getElementById("tab-caesar").focus()`,
  );
  const tabIds = await evaluate(`[...document.querySelectorAll("[role=tab]")].map((t) => t.id)`);
  const last = tabIds.at(-1);
  await pressKey("ArrowRight");
  assert.equal(await evaluate(`document.activeElement.id`), "tab-substitution");
  assert.equal(await evaluate(`document.getElementById("panel-substitution").hidden`), false);
  for (let i = 0; i < tabIds.length; i++) await pressKey("ArrowRight"); // full cycle, wraps around
  assert.equal(await evaluate(`document.activeElement.id`), "tab-substitution");
  await pressKey("Home");
  assert.equal(await evaluate(`document.activeElement.id`), "tab-caesar");
  await pressKey("ArrowLeft"); // wraps backwards
  assert.equal(await evaluate(`document.activeElement.id`), last);
  await pressKey("Home");
  await pressKey("End");
  assert.equal(await evaluate(`document.activeElement.id`), last);
});

test("R5: every tab stays visible in a narrow window", async () => {
  for (const width of [900, 500, 380]) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 700,
      deviceScaleFactor: 1,
      mobile: false,
    });
    const offscreen = await evaluate(`[...document.querySelectorAll("[role=tab]")]
      .filter((t) => t.getBoundingClientRect().right > document.documentElement.clientWidth)
      .map((t) => t.id)`);
    assert.deepEqual(offscreen, [], `width ${width}`);
  }
  await send("Emulation.clearDeviceMetricsOverride");
});

test("R6 via UI: Vigenère examples from the assignment, punctuation kept", async () => {
  assert.equal(
    (await run("vigenere", "ATTAQUE A L'AUBE", "CLE", "encrypt")).result,
    "CEXCBYG L P'CFFG",
  );
  assert.equal((await run("vigenere", "LA CLE, 14H", "TP", "encrypt")).result, "EP VAX, 14W");
  assert.equal((await run("vigenere", "EP VAX, 14W", "TP", "decrypt")).result, "LA CLE, 14H");
});

test("R6 via UI: accents removed and shown, key normalized, empty key rejected", async () => {
  const out = await run("vigenere", "Clé à l'école", "c l e", "encrypt");
  assert.match(out.normalized, /CLE A L'ECOLE/);
  assert.match(out.normalized, /Clé normalisée : CLE/);
  assert.equal(out.result, "EWI C W'IEZPG");
  assert.equal(
    (await run("vigenere", "BONJOUR", "123", "encrypt")).error,
    "La clé doit contenir au moins une lettre.",
  );
});

test("R7 via UI: breaker finds the key, shows the column table and the decrypted text", async () => {
  const plain = normalizeKeepSymbols(FRENCH_TEXT);
  const out = await run("breaker", vigenereEncrypt(plain, "BRUTE"), "5", "break");
  assert.equal(out.result, "BRUTE");
  assert.equal(out.error, null);
  const table = await evaluate(
    `[...document.querySelectorAll("#breaker-columns tbody tr")].map((r) => [...r.cells].map((c) => c.textContent))`,
  );
  assert.equal(table.length, 5);
  assert.deepEqual(
    table.map((r) => r[4]),
    ["B", "R", "U", "T", "E"],
  );
  assert.equal(await evaluate(`document.getElementById("breaker-plaintext").textContent`), plain);
});

test("R7 via UI: invalid length and empty text show an error", async () => {
  const noLength = await run("breaker", "ABCDEF", "", "break");
  assert.match(noLength.error, /entier/);
  assert.equal(await evaluate(`document.getElementById("breaker-output").hidden`), true);
  assert.match((await run("breaker", "123 ?", "3", "break")).error, /aucune lettre/);
});

test("R8 via UI: L = 2..10 table, then Choisir runs the breaker for that length", async () => {
  const plain = normalizeKeepSymbols(FRENCH_TEXT);
  await run("breaker", vigenereEncrypt(plain, "LIMONAD"), "", "search");
  const rows = await evaluate(
    `[...document.querySelectorAll("#breaker-search tbody tr")].map((r) => [r.cells[0].textContent, r.cells[1].textContent])`,
  );
  assert.deepEqual(
    rows.map((r) => r[0]),
    ["2", "3", "4", "5", "6", "7", "8", "9", "10"],
  );
  assert.deepEqual(rows[5], ["7", "LIMONAD"]);
  assert.match(
    await evaluate(
      `document.querySelector("#breaker-search tbody tr:nth-child(6) td.preview").textContent`,
    ),
    /^LE MATIN, LA PETITE VILLE SE REVEILLE/,
  );
  await evaluate(`document.querySelector('#breaker-search [data-length="7"]').click()`);
  assert.equal(await evaluate(`document.getElementById("breaker-key").value`), "7");
  assert.equal(await evaluate(`document.getElementById("breaker-result").textContent`), "LIMONAD");
  assert.equal(await evaluate(`document.getElementById("breaker-plaintext").textContent`), plain);
});

test("R8 via UI: editing the ciphertext clears stale results", async () => {
  await run("breaker", vigenereEncrypt(normalizeKeepSymbols(FRENCH_TEXT), "CLE"), "", "search");
  await evaluate(`(() => {
    const m = document.getElementById("breaker-message");
    m.value += " ";
    m.dispatchEvent(new Event("input"));
  })()`);
  assert.equal(await evaluate(`document.getElementById("breaker-search").hidden`), true);
  assert.equal(await evaluate(`document.getElementById("breaker-best").hidden`), true);
});

test("R10 via UI: the smallest readable length is picked and broken on its own", async () => {
  const plain = normalizeKeepSymbols(FRENCH_TEXT);
  await run("breaker", vigenereEncrypt(plain, "CLE"), "", "search");
  assert.equal(
    await evaluate(`document.getElementById("breaker-best").textContent`),
    "Longueur la plus probable : L = 3, clé CLE",
  );
  // 3 and its multiples 6 and 9 are readable; only 3 is the chosen row.
  const marks = await evaluate(
    `[...document.querySelectorAll("#breaker-search tbody tr")].map((r) => [r.cells[0].textContent, r.classList.contains("readable"), r.classList.contains("best-row")])`,
  );
  assert.deepEqual(
    marks.filter((m) => m[1]).map((m) => m[0]),
    ["3", "6", "9"],
  );
  assert.deepEqual(
    marks.filter((m) => m[2]).map((m) => m[0]),
    ["3"],
  );
  // No click needed: the key, column table and full decryption are already shown (as R7).
  assert.equal(await evaluate(`document.getElementById("breaker-key").value`), "3");
  assert.equal(await evaluate(`document.getElementById("breaker-result").textContent`), "CLE");
  assert.equal(await evaluate(`document.getElementById("breaker-plaintext").textContent`), plain);
});

test("R10 via UI: no length is picked when none is readable", async () => {
  const short = vigenereEncrypt(normalizeKeepSymbols(FRENCH_TEXT).slice(0, 40), "BRUTE");
  await run("breaker", short, "", "search");
  assert.match(
    await evaluate(`document.getElementById("breaker-best").textContent`),
    /^Aucune longueur de 2 à 10/,
  );
  assert.equal(await evaluate(`document.getElementById("breaker-output").hidden`), true);
  assert.equal(await evaluate(`document.getElementById("breaker-search").hidden`), false);
  assert.equal(
    await evaluate(`document.querySelectorAll("#breaker-search tr.best-row").length`),
    0,
  );
});

/** Fills the RSA key form (p, q, e) and returns n, phi, d or the error shown. */
function rsaKeys(p, q, e) {
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("rsa-" + id);
    document.getElementById("tab-rsa").click();
    $("p").value = ${JSON.stringify(p)};
    $("q").value = ${JSON.stringify(q)};
    $("e").value = ${JSON.stringify(e)};
    document.querySelector("#rsa-keys-form button[type=submit]").click();
    return {
      n: $("keys").hidden ? null : $("n").textContent,
      phi: $("keys").hidden ? null : $("phi").textContent,
      d: $("keys").hidden ? null : $("d").textContent,
      error: $("keys-error").hidden ? null : $("keys-error").textContent,
    };
  })()`);
}

test("R11 via UI: RSA keys from the subject's examples", async () => {
  assert.deepEqual(await rsaKeys("5", "11", "3"), { n: "55", phi: "40", d: "27", error: null });
  assert.deepEqual(await rsaKeys("61", "53", "17"), {
    n: "3233",
    phi: "3120",
    d: "2753",
    error: null,
  });
  assert.equal(
    await evaluate(`document.getElementById("rsa-private").textContent`),
    "(3233, 2753)",
  );
});

test("R11 via UI: invalid p or e shows a French error and hides old keys", async () => {
  const bad = await rsaKeys("6", "11", "3");
  assert.equal(bad.n, null);
  assert.match(bad.error, /p = 6 n'est pas premier/);
  assert.match((await rsaKeys("5", "11", "4")).error, /2 divise à la fois/);
  assert.match((await rsaKeys("5", "", "3")).error, /entier/);
});

/** Fills RSA step 2 (n, e, d, message), clicks encrypt or decrypt, returns what is shown. */
function rsaRun(n, e, d, message, action) {
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("rsa-" + id);
    document.getElementById("tab-rsa").click();
    $("key-n").value = ${JSON.stringify(n)};
    $("key-e").value = ${JSON.stringify(e)};
    $("key-d").value = ${JSON.stringify(d)};
    $("message").value = ${JSON.stringify(message)};
    document.querySelector('#rsa-form [data-action="${action}"]').click();
    const visible = (id) => ($(id).hidden ? null : $(id).textContent);
    return {
      result: $("result").textContent || null,
      word: visible("word"),
      normalized: visible("normalized"),
      error: visible("error"),
    };
  })()`);
}

test("R12 via UI: the subject's RSA examples", async () => {
  assert.equal((await rsaRun("55", "3", "27", "9", "encrypt")).result, "14");
  const back = await rsaRun("55", "3", "27", "14", "decrypt");
  assert.equal(back.result, "9");
  assert.equal(back.word, "En lettres (A = 0 … Z = 25) : J");
  const bsd = await rsaRun("55", "3", "27", "BSD", "encrypt");
  assert.equal(bsd.result, "1 2 27");
  assert.equal(bsd.normalized, "Mot BSD → nombres 1 18 3");
  assert.equal((await rsaRun("3233", "17", "2753", "65", "encrypt")).result, "2790");
});

test("R12 via UI: step 1 fills the key of step 2, which decrypts back to the word", async () => {
  await rsaKeys("61", "53", "17");
  assert.deepEqual(
    await evaluate(`["n", "e", "d"].map((k) => document.getElementById("rsa-key-" + k).value)`),
    ["3233", "17", "2753"],
  );
  const c = (
    await evaluate(`(() => {
      document.getElementById("rsa-message").value = "Usthb";
      document.querySelector('#rsa-form [data-action="encrypt"]').click();
      return document.getElementById("rsa-result").textContent;
    })()`)
  ).trim();
  const back = await rsaRun("3233", "17", "2753", c, "decrypt");
  assert.equal(back.word, "En lettres (A = 0 … Z = 25) : USTHB");
});

test("R12 via UI: numbers above 25 after decrypting, and bad input, are reported", async () => {
  const wrong = await rsaRun("55", "3", "3", "14", "decrypt"); // wrong d
  assert.equal(wrong.result, "49");
  assert.match(wrong.word, /49 dépasse 25/);
  assert.match((await rsaRun("55", "3", "27", "60", "encrypt")).error, /inférieur à n = 55/);
  assert.match((await rsaRun("55", "3", "27", "BSD 4", "encrypt")).error, /pas les deux/);
  const empty = await rsaRun("55", "3", "27", "", "encrypt");
  assert.equal(empty.result, null);
  assert.match(empty.error, /vide/);
});

/** Fills the Casse RSA tab (n, e, numbers), clicks it, returns what is shown. */
function rsaBreak(n, e, message) {
  return evaluate(`(() => {
    const $ = (id) => document.getElementById("rsabreak-" + id);
    document.getElementById("tab-rsabreak").click();
    $("n").value = ${JSON.stringify(n)};
    $("e").value = ${JSON.stringify(e)};
    $("message").value = ${JSON.stringify(message)};
    $("form").querySelector("button[type=submit]").click();
    if ($("output").hidden) return { error: $("error").hidden ? null : $("error").textContent };
    return {
      key: ["p", "q", "phi", "d"].map((k) => $(k).textContent),
      result: $("result").textContent,
      word: $("word").textContent,
      error: $("error").hidden ? null : $("error").textContent,
    };
  })()`);
}

test("R13 via UI: the public key 3233, 17 is broken, then the message decrypted", async () => {
  // USTHB encrypted with (3233, 17), computed with the RSA tab in R12.
  const c = (await rsaRun("3233", "17", "", "USTHB", "encrypt")).result;
  const out = await rsaBreak("3233", "17", c);
  assert.deepEqual(out.key, ["53", "61", "3120", "2753"]);
  assert.equal(out.word, "En lettres (A = 0 … Z = 25) : USTHB");
  assert.equal(out.error, null);
});

test("R13 via UI: a prime n, a word instead of numbers, and a bad e are reported", async () => {
  assert.match((await rsaBreak("53", "3", "1 2")).error, /n = 53 est premier/);
  assert.match((await rsaBreak("3233", "17", "BSD")).error, /suite de nombres/);
  assert.match((await rsaBreak("55", "5", "1")).error, /5 divise à la fois/);
});

test("R5: copy button is hidden until there is a result", async () => {
  const visible = () =>
    evaluate(`document.querySelector('[data-copy="caesar-result"]').checkVisibility()`);
  await run("caesar", "?!", "3", "encrypt");
  assert.equal(await visible(), false);
  await run("caesar", "BONJOUR", "3", "encrypt");
  assert.equal(await visible(), true);
});

test("R5: copy button puts the result in the clipboard and confirms", async () => {
  for (const [panel, message, key, expected] of [
    ["caesar", "BONJOUR", "3", "ERQMRXU"],
    ["substitution", "ATTAQUE", "QWERTYUIOPASDFGHJKLZXCVBNM", "QZZQJXT"],
    ["transposition", "RENDEZVOUSAMIDI", "PORTE", "ESIEVMRZANOIDUD"],
  ]) {
    await run(panel, message, key, "encrypt");
    await evaluate(`document.querySelector('[data-copy="${panel}-result"]').click()`);
    await waitFor(
      () =>
        evaluate(
          `document.querySelector('[data-copy="${panel}-result"]').textContent.includes("Copié")`,
        ),
      "copy confirmation",
    );
    assert.equal(await evaluate(`navigator.clipboard.readText()`), expected);
  }
});

test("spec performance target: every operation under 100 ms on 100 000 characters", async () => {
  const AZ = JSON.stringify("RENDEZVOUSAMIDIPILE".repeat(5300).slice(0, 100000));
  const FR = JSON.stringify(
    "LE MATIN, LA PETITE VILLE SE REVEILLE LENTEMENT SOUS UNE LUMIERE DOUCE. "
      .repeat(1400)
      .slice(0, 100000),
  );
  const K = "QWERTYUIOPASDFGHJKLZXCVBNM";
  const cases = [
    ["caesar", AZ, "3", "encrypt"],
    ["caesar", AZ, "3", "decrypt"],
    ["caesar", AZ, "", "bruteforce"],
    ["substitution", AZ, K, "encrypt"],
    ["substitution", AZ, K, "decrypt"],
    ["transposition", AZ, "PORTE", "encrypt"],
    ["transposition", AZ, "PORTE", "decrypt"],
    ["vigenere", FR, "JKOTHTLYK", "encrypt"],
    ["vigenere", FR, "JKOTHTLYK", "decrypt"],
    ["breaker", FR, "5", "break"],
    ["breaker", FR, "", "search"],
  ];
  const slow = [];
  for (const [panel, message, key, action] of cases) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      runs.push(
        await evaluate(`(() => {
          document.getElementById("tab-${panel}").click();
          document.getElementById("${panel}-message").value = ${message};
          document.getElementById("${panel}-key").value = ${JSON.stringify(key)};
          const button = document.querySelector('#${panel}-form [data-action="${action}"]');
          const t0 = performance.now();
          button.click();
          return performance.now() - t0;
        })()`),
      );
    }
    const median = runs.sort((a, b) => a - b)[1];
    if (median >= 100) slow.push(`${panel} ${action}: ${Math.round(median)} ms`);
  }
  assert.deepEqual(slow, []);
});

test("no console errors during the session", () => {
  assert.deepEqual(consoleErrors, []);
});

test("R18 via UI: course style is applied and the page fits a phone screen", async () => {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: false,
  });
  try {
    const seen = await evaluate(`(() => {
      const css = (selector, prop) => getComputedStyle(document.querySelector(selector))[prop];
      const widest = [...document.querySelectorAll('[role="tab"]')].map((tab) => {
        tab.click();
        return [document.documentElement.scrollWidth - document.documentElement.clientWidth, tab.id];
      }).sort((a, b) => b[0] - a[0])[0];
      return {
        paper: css("body", "backgroundColor"),
        grid: css("body", "backgroundImage").includes("linear-gradient"),
        title: css("h1", "fontFamily"),
        variable: css('label[for="rsa-p"]', "textTransform"),
        overflow: widest[0] > 0 ? widest.join(" px on ") : "none",
      };
    })()`);
    assert.equal(seen.paper, "rgb(244, 240, 230)");
    assert.ok(seen.grid);
    assert.match(seen.title, /Source Serif 4/);
    assert.equal(seen.variable, "none");
    assert.equal(seen.overflow, "none");
  } finally {
    await send("Emulation.clearDeviceMetricsOverride");
  }
});

test("R18 via UI: the slide fonts load from the page's own server, nothing external", async () => {
  const seen = await evaluate(`(async () => {
    const loaded = {};
    for (const font of ['700 16px "Source Serif 4"', '400 16px "Atkinson Hyperlegible"', '400 16px "JetBrains Mono"']) {
      const faces = await document.fonts.load(font, "A");
      loaded[font] = faces.length > 0 && faces.every((f) => f.status === "loaded");
    }
    const external = performance.getEntriesByType("resource")
      .map((r) => r.name)
      .filter((url) => !url.startsWith(location.origin));
    return { loaded: Object.values(loaded), external };
  })()`);
  assert.deepEqual(seen.loaded, [true, true, true]);
  assert.deepEqual(seen.external, []);
});

test("R19 via UI: every numeric field has a slider, synced both ways", async () => {
  const seen = await evaluate(`(() => {
    const $ = (id) => document.getElementById(id);
    const fire = (el) => el.dispatchEvent(new Event("input", { bubbles: true }));
    const ids = ["caesar-key", "breaker-key", "rsa-p", "rsa-q", "rsa-e",
      "rsa-key-n", "rsa-key-e", "rsa-key-d", "rsabreak-n", "rsabreak-e"];
    const missing = ids.filter((id) => !$(id + "-slider"));
    if (missing.length) return { missing };
    $("caesar-key-slider").value = "11";
    fire($("caesar-key-slider"));
    const dragged = $("caesar-key").value;
    $("caesar-key").value = "7";
    fire($("caesar-key"));
    const typed = $("caesar-key-slider").value;
    $("caesar-key").value = "300";
    fire($("caesar-key"));
    const beyond = $("caesar-key").value;
    const primes = [];
    for (let i = 0; i <= 5; i++) {
      $("rsa-p-slider").value = String(i);
      fire($("rsa-p-slider"));
      primes.push($("rsa-p").value);
    }
    return { missing, dragged, typed, beyond, primes };
  })()`);
  assert.deepEqual(seen.missing, []);
  assert.equal(seen.dragged, "11");
  assert.equal(seen.typed, "7");
  assert.equal(seen.beyond, "300");
  assert.deepEqual(seen.primes, ["2", "3", "5", "7", "11", "13"]);
});

test("R19 via UI: a slider follows a value filled in by the page", async () => {
  const seen = await evaluate(`(() => {
    const $ = (id) => document.getElementById(id);
    $("rsa-p").value = "5";
    $("rsa-q").value = "11";
    $("rsa-e").value = "3";
    $("rsa-keys-form").requestSubmit();
    return ["n", "e", "d"].map((k) => $("rsa-key-" + k + "-slider").value);
  })()`);
  assert.deepEqual(seen, ["55", "3", "27"]);
});

test("R19 via UI: file inputs are replaced by a styled French button", async () => {
  const seen = await evaluate(`[1, 2].map((slot) => {
    const input = document.getElementById("sha256-file" + slot);
    const button = document.querySelector('.file-btn[for="sha256-file' + slot + '"]');
    return [input.classList.contains("visually-hidden"), button?.textContent.trim() ?? null];
  })`);
  assert.deepEqual(seen, [
    [true, "Choisir un fichier"],
    [true, "Choisir un fichier"],
  ]);
});

test("R20 via UI: the slide animations run, and stop with reduced motion", async () => {
  const read = () =>
    evaluate(`(() => {
      const name = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo).animationName;
      return [
        name(".band-row"),
        name("h1"),
        name('[role="tabpanel"]:not([hidden])'),
        name("#rsa-n"),
        name("#rsa-error"),
        name(".section-title", "::after"),
      ];
    })()`);
  assert.ok(
    (await evaluate(`document.querySelector(".band").offsetHeight`)) < 60,
    "the alphabet band is two lines",
  );
  assert.deepEqual(await read(), ["drift", "up", "up", "pop", "shake", "underline"]);
  const media = (value) =>
    send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value }] });
  await media("reduce");
  try {
    assert.deepEqual(await read(), Array(6).fill("none"));
  } finally {
    await media("");
  }
});
