/** Primes offered by the p and q sliders: most other positions would only give an error. */
const PRIMES = Array.from({ length: 198 }, (_, i) => i + 2).filter((x) => {
  for (let d = 2; d * d <= x; d++) if (x % d === 0) return false;
  return true;
});

const RANGES = {
  "caesar-key": [0, 25],
  "breaker-key": [1, 20],
  "rsa-e": [2, 100],
  "rsa-key-n": [26, 20000],
  "rsa-key-e": [2, 100],
  "rsa-key-d": [1, 20000],
  "rsabreak-n": [26, 20000],
  "rsabreak-e": [2, 100],
};

function addSlider(input, min, max, toValue, toPosition) {
  const slider = document.createElement("input");
  slider.type = "range";
  slider.className = "slider";
  slider.id = `${input.id}-slider`;
  slider.min = String(min);
  slider.max = String(max);
  slider.setAttribute("aria-label", `Curseur : ${input.labels[0].textContent.trim()}`);

  // The field stays the source of truth: it may hold a value outside the slider's range.
  const follow = () => {
    if (input.value.trim() !== "") slider.value = String(toPosition(Number(input.value)));
  };
  input.addEventListener("input", follow);
  input.addEventListener("sync", follow);
  slider.addEventListener("input", (event) => {
    event.stopPropagation();
    input.value = String(toValue(Number(slider.value)));
  });
  input.after(slider);
  follow();
}

export function wireSliders() {
  const same = (x) => x;
  for (const [id, [min, max]] of Object.entries(RANGES)) {
    addSlider(document.getElementById(id), min, max, same, same);
  }
  const nearestPrime = (x) =>
    PRIMES.reduce((best, p, i) => (Math.abs(p - x) < Math.abs(PRIMES[best] - x) ? i : best), 0);
  for (const id of ["rsa-p", "rsa-q"]) {
    addSlider(document.getElementById(id), 0, PRIMES.length - 1, (i) => PRIMES[i], nearestPrime);
  }
}
