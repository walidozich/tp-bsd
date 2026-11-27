// Tab switching: one tab per cipher, each tab controls one panel.
// Keyboard: ArrowLeft/ArrowRight (wrapping), Home, End (WAI-ARIA tabs pattern).

export function wireTabs() {
  const tabs = [...document.querySelectorAll('[role="tab"]')];

  function select(tab) {
    for (const t of tabs) {
      const selected = t === tab;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !selected;
    }
  }

  const keyTargets = {
    ArrowRight: (i) => (i + 1) % tabs.length,
    ArrowLeft: (i) => (i - 1 + tabs.length) % tabs.length,
    Home: () => 0,
    End: () => tabs.length - 1,
  };

  for (const tab of tabs) {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", (event) => {
      const target = keyTargets[event.key];
      if (!target) return;
      event.preventDefault();
      const next = tabs[target(tabs.indexOf(tab))];
      select(next);
      next.focus();
    });
  }
  select(tabs.find((t) => t.getAttribute("aria-selected") === "true") ?? tabs[0]);
}
