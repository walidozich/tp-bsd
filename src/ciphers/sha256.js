// SHA-256 fingerprints. The subject asks for the language's standard library here, so the
// digest itself is Web Crypto's crypto.subtle.digest (same API in the browser and in Node).

/** Lowercase hex of a digest. */
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * R14: a string is hashed exactly as typed (UTF-8 bytes, no normalization).
 * R15: file contents (ArrayBuffer or Uint8Array) are hashed byte for byte.
 */
export async function sha256Hex(data) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return toHex(await crypto.subtle.digest("SHA-256", bytes));
}

const A = 65; // char code of "A"
const WORDS = 26 ** 4; // AAAA ... ZZZZ: 456 976 words

/** "  ABC…\n" -> the 32 bytes it spells, or a French RangeError if it is not 64 hex characters. */
function parseFingerprint(text) {
  const hex = text.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    throw new RangeError(
      "L'empreinte doit faire 64 caractères hexadécimaux (0-9, a-f), " +
        `reçu ${hex.length} caractère${hex.length > 1 ? "s" : ""}.`,
    );
  }
  return Uint8Array.from({ length: 32 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
}

function sameBytes(buffer, target) {
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < 32; i++) if (bytes[i] !== target[i]) return false;
  return true;
}

/**
 * R16: tries AAAA, AAAB … ZZZZ in order and returns the word whose SHA-256 is `fingerprint`,
 * or null. The 676 words sharing a 2-letter prefix are hashed together, then
 * onProgress(tried, total) is called.
 */
export async function findPassword(fingerprint, onProgress = () => {}) {
  const target = parseFingerprint(fingerprint);
  for (let prefix = 0; prefix < 26 * 26; prefix++) {
    const words = [];
    for (let suffix = 0; suffix < 26 * 26; suffix++) {
      words.push(
        Uint8Array.of(
          A + Math.floor(prefix / 26),
          A + (prefix % 26),
          A + Math.floor(suffix / 26),
          A + (suffix % 26),
        ),
      );
    }
    const digests = await Promise.all(words.map((w) => crypto.subtle.digest("SHA-256", w)));
    const found = digests.findIndex((d) => sameBytes(d, target));
    onProgress((prefix + 1) * 676, WORDS);
    if (found !== -1) return String.fromCharCode(...words[found]);
  }
  return null;
}
