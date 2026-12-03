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
