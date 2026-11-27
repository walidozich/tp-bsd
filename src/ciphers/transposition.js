// Columnar transposition: write the message in rows under the keyword (last row padded
// with X), number the columns by alphabetical order of the keyword letters (equal letters
// left to right), then read each column top to bottom in that order.
// Message and keyword must already be normalized (A-Z only).

function assertKeyword(keyword) {
  if (keyword.length < 2) {
    throw new RangeError("Le mot-clé doit contenir au moins 2 lettres.");
  }
}

/** Column indices in reading order. Array.prototype.sort is stable, so ties keep left-to-right. */
function columnOrder(keyword) {
  const indices = Array.from({ length: keyword.length }, (_, i) => i);
  return indices.sort((a, b) => keyword.charCodeAt(a) - keyword.charCodeAt(b));
}

export function transpositionEncrypt(text, keyword) {
  assertKeyword(keyword);
  const cols = keyword.length;
  const rows = Math.ceil(text.length / cols);
  const grid = text.padEnd(rows * cols, "X");
  let out = "";
  for (const c of columnOrder(keyword)) {
    for (let r = 0; r < rows; r++) out += grid[r * cols + c];
  }
  return out;
}

export function transpositionDecrypt(text, keyword) {
  assertKeyword(keyword);
  const cols = keyword.length;
  if (text.length % cols !== 0) {
    throw new RangeError(
      `La longueur du message chiffré (${text.length}) doit être un multiple de la longueur du mot-clé (${cols}).`,
    );
  }
  const rows = text.length / cols;
  const grid = new Array(text.length);
  let pos = 0;
  for (const c of columnOrder(keyword)) {
    for (let r = 0; r < rows; r++) grid[r * cols + c] = text[pos++];
  }
  return grid.join("");
}
