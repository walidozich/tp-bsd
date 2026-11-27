// Copy buttons: <button data-copy="<output id>"> copies that output's text to the clipboard.

const LABEL = "Copier";
const RESET_MS = 1500;

export function wireCopyButtons() {
  for (const button of document.querySelectorAll("[data-copy]")) {
    const source = document.getElementById(button.dataset.copy);
    let timer;
    button.addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(source.textContent);
        button.textContent = "Copié ✓";
      } catch (err) {
        // Clipboard denied or unavailable: tell the user instead of failing silently.
        console.warn("Copie impossible :", err);
        button.textContent = "Copie impossible";
      }
      timer = setTimeout(() => (button.textContent = LABEL), RESET_MS);
    });
  }
}
