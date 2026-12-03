// R16 runs here, off the page's thread, so the page stays usable during the 456 976 digests.

import { findPassword } from "../ciphers/sha256.js";

self.addEventListener("message", async ({ data: fingerprint }) => {
  let word;
  try {
    word = await findPassword(fingerprint, (tried, total) =>
      self.postMessage({ type: "progress", tried, total }),
    );
  } catch (err) {
    if (!(err instanceof RangeError)) throw err; // a bug: surfaces as the worker's error event
    self.postMessage({ type: "invalid", message: err.message });
    return;
  }
  self.postMessage({ type: "done", word });
});
