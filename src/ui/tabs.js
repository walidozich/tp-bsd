// Tab switching: one tab per cipher, each tab controls one panel.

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

  for (const tab of tabs) tab.addEventListener("click", () => select(tab));
  select(tabs.find((t) => t.getAttribute("aria-selected") === "true") ?? tabs[0]);
}
