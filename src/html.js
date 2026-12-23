// Shared helpers for the HTML strings the views render.

const ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escape = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ENTITIES[char]);

const icons = {
  barbell: '<path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12"/>',
  home: '<path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/><path d="M12 7v5l3 2"/>',
  plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h4"/>',
  progression: '<path d="M4 20h16M5 15l5-5 4 3 6-9M16 4h4v4"/>',
  settings:
    '<path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  cloud: '<path d="M6 18a4 4 0 0 1-.6-8A7 7 0 0 1 19 9a4.5 4.5 0 0 1 0 9H6Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
};

export const icon = (name, className = "") =>
  `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.barbell}</svg>`;

export const plural = (count, word) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export const dateText = (value) =>
  new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

// A row of toggle buttons. `name` is the data attribute that carries each option key.
export function segmented(
  options,
  current,
  { action, name, label, className = "" },
) {
  const buttons = options
    .map(
      ([key, text]) =>
        `<button data-action="${action}" data-${name}="${escape(key)}" class="${current === key ? "selected" : ""}" aria-pressed="${current === key}">${escape(text)}</button>`,
    )
    .join("");
  return `<div class="segmented ${className}" role="group" aria-label="${escape(label)}">${buttons}</div>`;
}

// Template filters shared by History and Progression.
export const TEMPLATE_FILTERS = [
  ["all", "All"],
  ["A", "A"],
  ["B", "B"],
  ["custom", "Custom"],
];

// Template tag for multi-line markup: line breaks and the indentation around them are
// removed from the template itself, so they never add stray spaces between elements.
// Interpolated values are inserted unchanged.
export const html = (strings, ...values) =>
  strings.reduce(
    (out, part, index) =>
      out +
      part.replace(/\s*\n\s*/g, "") +
      (index < values.length ? values[index] : ""),
    "",
  );
