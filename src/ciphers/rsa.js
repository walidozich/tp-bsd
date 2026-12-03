// Toy RSA, coded by hand as the subject asks (no RSA library, no ready-made modular power).
// Numbers are plain JS numbers: r x m < n x n must stay below 2^53 to be exact, so n is
// capped at 94 906 265 (floor of sqrt(2^53)).

export const MAX_N = 94906265;

function assertInteger(value, name) {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} doit être un nombre entier.`);
  }
}

/** Trial division: no divisor from 2 to sqrt(x). */
function isPrime(x) {
  if (x < 2) return false;
  for (let i = 2; i * i <= x; i++) if (x % i === 0) return false;
  return true;
}

/** Subject: no number from 2 to e may divide both e and phi. Throws naming the first one. */
function checkE(e, phi) {
  if (e < 2) throw new RangeError("e doit être un entier supérieur ou égal à 2.");
  for (let k = 2; k <= e; k++) {
    if (e % k === 0 && phi % k === 0) {
      throw new RangeError(`e = ${e} n'est pas valable : ${k} divise à la fois e et φ = ${phi}.`);
    }
  }
}

/** Subject: try d = 1, 2, 3... until (e x d) mod phi = 1. Always found once e passed checkE. */
function findD(e, phi) {
  let d = 1;
  while ((e * d) % phi !== 1) d++;
  return d;
}

/** R11: from p, q, e build { n, phi, d }. */
export function makeKeys(p, q, e) {
  assertInteger(p, "p");
  assertInteger(q, "q");
  assertInteger(e, "e");
  if (!isPrime(p)) throw new RangeError(`p = ${p} n'est pas premier.`);
  if (!isPrime(q)) throw new RangeError(`q = ${q} n'est pas premier.`);
  if (p === q) throw new RangeError("p et q doivent être différents.");
  const n = p * q;
  if (n <= 25) {
    throw new RangeError(`n = ${n} : il faut n > 25 pour chiffrer une lettre (A = 0 … Z = 25).`);
  }
  if (n > MAX_N) {
    throw new RangeError(`n = ${n} est trop grand pour ce RSA jouet (maximum ${MAX_N}).`);
  }
  const phi = (p - 1) * (q - 1);
  checkE(e, phi);
  return { n, phi, d: findD(e, phi) };
}
