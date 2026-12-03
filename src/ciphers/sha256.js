// SHA-256 fingerprints. The subject asks for the language's standard library here, so the
// digest itself is Web Crypto's crypto.subtle.digest (same API in the browser and in Node).

/** Lowercase hex of a digest. */
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** R14: fingerprint of a text exactly as typed (UTF-8 bytes, no normalization). */
export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  return toHex(await crypto.subtle.digest("SHA-256", bytes));
}
