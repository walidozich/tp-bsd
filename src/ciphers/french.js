// How French does a text look? Lower score = more French. Used to pick a Caesar key and a
// Vigenère key length automatically (R9, R10).
//   score = chi2 x (1 - wordCoverage)
// chi2 compares letter counts to French letter frequencies; wordCoverage is the share of
// letters inside common French words. Combining both works better on short texts than
// either alone (chi2 alone ranks BONJOUR 3rd for ERQMRXU).

import { normalize } from "../text.js";

// French letter frequencies in %, A..Z.
const FREQ = [
  7.64, 0.9, 3.26, 3.67, 14.72, 1.07, 0.87, 0.74, 7.53, 0.61, 0.05, 5.46, 2.97, 7.1, 5.8, 2.52,
  1.36, 6.69, 7.95, 7.24, 6.31, 1.84, 0.05, 0.43, 0.13, 0.33,
];

// About 120 of the most frequent French words (generic list, not tuned on any test data).
const WORDS = new Set(
  `LE LA LES UN UNE DES DE DU AU AUX ET OU MAIS DONC OR NI CAR EN DANS SUR SOUS PAR POUR AVEC
  SANS CHEZ VERS ENTRE JE TU IL ELLE ON NOUS VOUS ILS ELLES ME TE SE LUI LEUR LEURS MOI TOI SOI
  CE CET CETTE CES CELA CA QUI QUE QUOI DONT MON MA MES TON TA TES SON SA SES NOTRE NOS VOTRE
  VOS NE PAS PLUS JAMAIS RIEN TOUT TOUS TOUTE TOUTES BIEN TRES AUSSI ENCORE DEJA ALORS QUAND
  COMME SI OUI NON ICI EST SONT ETAIT ETRE SUIS ES SOMMES ETES AI AS AVONS AVEZ ONT AVOIR FAIT
  FAIRE DIT DIRE VA VAIS ALLER PEUT PEUX POUVOIR VEUT VOULOIR VOIR VU SAIT SAVOIR VIENT VENIR
  PRENDRE DOIT FAUT JOUR NUIT TEMPS HOMME FEMME ENFANT MONDE VIE MAIN CHOSE FOIS ANNEE PAYS AN
  HEURE BON BONNE GRAND GRANDE PETIT PETITE NOUVEAU AUTRE MEME PREMIER DEUX TROIS`.split(/\s+/),
);
const MAX_WORD = Math.max(...[...WORDS].map((w) => w.length));

// Scoring a sample is enough (100% accuracy from 20 letters) and keeps long inputs fast.
const SAMPLE = 1000;

/** Chi-squared distance to French letter frequencies, per letter. Infinity without letters. */
export function chiSquared(text) {
  const letters = normalize(text);
  if (letters.length === 0) return Infinity;
  const counts = new Array(26).fill(0);
  for (let i = 0; i < letters.length; i++) counts[letters.charCodeAt(i) - 65]++;
  let sum = 0;
  for (let i = 0; i < 26; i++) {
    const expected = (FREQ[i] / 100) * letters.length;
    sum += (counts[i] - expected) ** 2 / expected;
  }
  return sum / letters.length;
}

/** Share (0..1) of letters covered by non-overlapping common words (dynamic programming). */
export function wordCoverage(text) {
  const letters = normalize(text);
  if (letters.length === 0) return 0;
  // best[i] = most letters coverable among the first i letters.
  const best = new Array(letters.length + 1).fill(0);
  for (let i = 1; i <= letters.length; i++) {
    best[i] = best[i - 1];
    for (let len = 2; len <= Math.min(MAX_WORD, i); len++) {
      if (WORDS.has(letters.slice(i - len, i))) best[i] = Math.max(best[i], best[i - len] + len);
    }
  }
  return best[letters.length] / letters.length;
}

/** Lower = more French. Only the first 1000 letters are scored. */
export function frenchScore(text) {
  const sample = normalize(text).slice(0, SAMPLE);
  return chiSquared(sample) * (1 - wordCoverage(sample));
}
