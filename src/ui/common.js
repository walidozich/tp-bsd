// Shared DOM helpers for every cipher panel.

import { normalize } from "../text.js";

export function show(el, text) {
  el.textContent = text;
  el.hidden = text === "";
}

/**
 * Resets the panel's feedback, then normalizes the message.
 * Returns the normalized text, or null after showing an error if no letter is left.
 * `notes` collects "X normalisé : ..." lines; the caller shows them.
 */
export function readMessage(textarea, errorEl, notes) {
  const text = normalize(textarea.value);
  if (text === "") {
    show(errorEl, "Le message ne contient aucune lettre A à Z.");
    return null;
  }
  if (text !== textarea.value) notes.push(`Message normalisé : ${text}`);
  return text;
}

/**
 * Runs a cipher call; a RangeError (invalid key) is shown in the panel's error area
 * and yields null. Any other error is a bug and propagates.
 */
export function runCipher(errorEl, fn) {
  try {
    return fn();
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    show(errorEl, err.message);
    return null;
  }
}

/** Fills a numeric field from code and lets its slider follow. */
export function setNumber(input, value) {
  input.value = String(value);
  input.dispatchEvent(new Event("sync"));
}
