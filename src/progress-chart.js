// Small inline-SVG progress charts for the Plan page. No chart library: the app renders
// HTML strings, so these do too. Every chart has a text summary as its accessible name.

const W = 320;
const LEFT = 34;
const NEXT = 30; // slot for the suggested next session; it has no date yet
const RIGHT = 46;
const PLOT_END = W - RIGHT - NEXT;
const SURFACE = "#1c1c19";
const DAY = 86400000;

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const num = (value) => Number(Number(value).toFixed(2));
const kg = (value) => (value > 0 ? num(value) + " kg" : "Bodyweight");
const day = (date) => Date.parse(date + "T12:00:00Z") / DAY;

// Sessions sit at their real dates, so a break shows as a gap.
function timeAxis(series, next, maxWidth = 24) {
  const days = series.map((point) => day(point.date));
  const span = Math.max(1, days.at(-1) - days[0]);
  const spacing = Math.min(
    ...days.slice(1).map((value, index) => value - days[index]),
    span,
  );
  const plot = PLOT_END - LEFT;
  const width = Math.max(
    3,
    Math.min(maxWidth, (spacing / span) * plot * 0.7 || maxWidth),
  );
  const pad = width / 2 + 4;
  const xs = days.map(
    (value) => LEFT + pad + ((value - days[0]) / span) * (plot - pad * 2),
  );
  const nextX = PLOT_END + NEXT / 2;
  return { xs, width, nextX, end: next ? nextX : xs.at(-1) };
}

// Round axis steps (1, 2, 2.5 or 5 times a power of ten) so ticks read 0 · 10 · 20 or
// 12.5 · 15 · 17.5 instead of the raw data extremes.
function niceStep(range, intervals, minStep, factors) {
  const raw = Math.max(range / intervals, minStep);
  const power = 10 ** Math.floor(Math.log10(raw));
  return (
    [...factors, 10]
      .map((factor) => factor * power)
      .find((step) => step >= raw - 1e-9) * 1
  );
}

// Dumbbell loads move in 2.5 kg steps, so weight axes use 2.5, 5, 10… and never the "2" step.
function scale(
  values,
  top,
  bottom,
  { zero = false, minStep = 1, intervals = 4, factors = [1, 2, 2.5, 5] } = {},
) {
  const low = zero ? 0 : Math.min(...values);
  const high = Math.max(...values);
  let step = niceStep(
    high - low || Math.max(minStep * intervals, Math.abs(high) * 0.3),
    intervals,
    minStep,
    factors,
  );
  let min, max;
  for (;;) {
    min = Math.floor(low / step + 1e-9) * step;
    max = Math.ceil(high / step - 1e-9) * step;
    if (max === min) {
      // A flat line: give it one step of room above (and below unless it starts at 0).
      max += step;
      if (!zero && min > 0) min -= step;
    }
    if ((max - min) / step <= intervals) break;
    step = niceStep(step * 1.01, 1, minStep, factors);
  }
  const ticks = [];
  for (let value = min; value <= max + 1e-9; value += step)
    ticks.push(Number(value.toFixed(2)));
  return {
    min,
    max,
    ticks,
    y: (value) => bottom - ((value - min) / (max - min)) * (bottom - top),
  };
}

const gridLines = (s) => s.ticks.map((tick) => grid(s.y(tick), tick)).join("");

const grid = (y, label) =>
  `<line class="chart-grid" x1="${LEFT}" x2="${W - RIGHT}" y1="${y}" y2="${y}"/>` +
  `<text class="chart-tick" x="${LEFT - 6}" y="${y + 3}" text-anchor="end">${esc(label)}</text>`;

function targetLines(options, y) {
  const { bounds, planned } = options;
  if (!bounds || !planned) return "";
  return [bounds.lower, bounds.upper]
    .map((value, index) => {
      const at = y(value * planned);
      return (
        `<line class="chart-target" x1="${LEFT}" x2="${W - RIGHT}" y1="${at}" y2="${at}"/>` +
        `<text class="chart-tick" x="${W - RIGHT + 6}" y="${at + 3}">${index ? "max" : "min"} ${value * planned}</text>`
      );
    })
    .join("");
}

const rangeCeiling = (options) =>
  options.bounds && options.planned
    ? [options.bounds.upper * options.planned]
    : [];

function xLabels(series, axis, options, y) {
  const short = (value) => options.dateText(value).replace(/,? \d{4}$/, "");
  return (
    `<text class="chart-tick" x="${LEFT}" y="${y}">${esc(short(series[0].date))}</text>` +
    `<text class="chart-tick" x="${PLOT_END - 4}" y="${y}" text-anchor="end">${esc(short(series.at(-1).date))}</text>` +
    (options.next
      ? `<text class="chart-tick" x="${axis.nextX}" y="${y}" text-anchor="middle">Next</text>`
      : "")
  );
}

// A faint divider: the next slot is a suggestion, not a logged session.
const nextDivider = (options, top, bottom) =>
  options.next
    ? `<line class="chart-divider" x1="${PLOT_END}" x2="${PLOT_END}" y1="${top}" y2="${bottom}"/>`
    : "";

const dot = (x, y) =>
  `<circle class="chart-dot" cx="${x}" cy="${y}" r="4" stroke="${SURFACE}" stroke-width="2"/>`;
const nextDot = (x, y) =>
  `<circle class="chart-next" cx="${x}" cy="${y}" r="4"/>`;

// "+2.5" over every session that raised the weight.
function increases(series, axis, y) {
  return series
    .map((point, index) =>
      index && point.weight > series[index - 1].weight + 0.001
        ? `<text class="chart-note" x="${axis.xs[index]}" y="${y(point.weight) - 9}" text-anchor="middle">+${num(point.weight - series[index - 1].weight)}</text>`
        : "",
    )
    .join("");
}

// A check under each session where every set reached the top of the range.
function topMarks(series, axis, y) {
  return series
    .map((point, index) =>
      point.top
        ? `<path class="chart-check" d="M${axis.xs[index] - 3.5},${y}l2.5,2.5l4.5,-5"/>`
        : "",
    )
    .join("");
}

function legend(series, options) {
  const items = [];
  if (series.some((point) => point.top))
    items.push(
      '<span><svg viewBox="0 0 12 12" aria-hidden="true"><path class="chart-check" d="M2.5,6.5l2.5,2.5l4.5,-5"/></svg>All sets at the top of the range</span>',
    );
  if (options.next)
    items.push(
      '<span><svg viewBox="0 0 12 12" aria-hidden="true">' +
        // The legend key mirrors the mark: faint bars in the sets chart, a hollow dot on the line.
        (options.nextSwatch === "bar"
          ? '<rect class="chart-next-set" x="2" y="2" width="8" height="8" rx="1.5"/>'
          : '<circle class="chart-next" cx="6" cy="6" r="4"/>') +
        "</svg>" +
        esc("Next: " + options.next.title) +
        "</span>",
    );
  return items.length
    ? '<p class="chart-legend">' + items.join("") + "</p>"
    : "";
}

function summary(series, options) {
  const first = series[0],
    last = series.at(-1);
  const sessions = series.length + " sessions";
  const next = options.next ? ". Next: " + options.next.title : "";
  return options.loaded
    ? `${options.name}: ${kg(first.weight)} to ${kg(last.weight)}, ${first.reps} to ${last.reps} total reps over ${sessions}${next}`
    : `${options.name}: ${first.reps} to ${last.reps} total reps over ${sessions}${next}`;
}

function frame(kind, label, height, body, series, options) {
  return `<figure class="progress-chart"><figcaption class="micro-label">${esc(kind)}</figcaption><svg viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(label)}">${body}</svg>${legend(series, options)}</figure>`;
}

// One thin bar per set, side by side, so 12 · 12 · 8 and 11 · 11 · 10 look different.
function setBars(sets, x, s, base, width, className = "chart-bar") {
  const count = Math.max(1, sets.length);
  const gap = width / count >= 4 ? 2 : 1;
  const bar = Math.max(1, (width - gap * (count - 1)) / count);
  const left = x - width / 2;
  return sets
    .map((reps, index) => {
      const top = s.y(reps);
      if (base - top < 0.5) return "";
      const l = left + index * (bar + gap),
        r = l + bar,
        round = Math.min(2, bar / 2, (base - top) / 2);
      return `<path class="${className}" d="M${l},${base}V${top + round}Q${l},${top} ${l + round},${top}H${r - round}Q${r},${top} ${r},${top + round}V${base}Z"/>`;
    })
    .join("");
}

// Target lines for a single set: the bottom and top of the rep range.
function setTargetLines(options, y) {
  const { bounds } = options;
  if (!bounds) return "";
  return [bounds.lower, bounds.upper]
    .map((value, index) => {
      const at = y(value);
      return (
        `<line class="chart-target" x1="${LEFT}" x2="${W - RIGHT}" y1="${at}" y2="${at}"/>` +
        `<text class="chart-tick" x="${W - RIGHT + 6}" y="${at + 3}">${index ? "max" : "min"} ${value}</text>`
      );
    })
    .join("");
}

// Reps per set: every set of every session as its own bar, against the rep range.
export function setsChart(series, options) {
  const next = options.next;
  const axis = timeAxis(series, next, 28);
  const top = 24,
    bottom = 96;
  const s = scale(
    [
      ...series.flatMap((point) => point.sets),
      ...(options.bounds ? [options.bounds.upper] : []),
      ...(next ? next.sets : []),
    ],
    top,
    bottom,
    { zero: true, intervals: 3 },
  );
  const nextWidth = Math.min(axis.width, NEXT - 6);
  const first = series[0],
    last = series.at(-1);
  const body =
    `<text class="chart-axis-title" x="0" y="8">reps</text>` +
    gridLines(s) +
    setTargetLines(options, s.y) +
    series
      .map((point, index) =>
        setBars(point.sets, axis.xs[index], s, bottom, axis.width),
      )
      .join("") +
    (next
      ? setBars(next.sets, axis.nextX, s, bottom, nextWidth, "chart-next-set")
      : "") +
    topMarks(series, axis, bottom + 9) +
    nextDivider(options, 12, bottom) +
    xLabels(series, axis, options, bottom + 28);
  return frame(
    "Reps per set",
    `${options.name}: ${first.sets.join(" · ")} to ${last.sets.join(" · ")} reps per set over ${series.length} sessions` +
      (next ? ". Next: " + next.title : ""),
    bottom + 32,
    body,
    series,
    { ...options, nextSwatch: "bar" },
  );
}

// Line graph: weight when the exercise is loaded, otherwise total reps.
export function lineChart(series, options) {
  const next = options.next;
  const axis = timeAxis(series, next);
  const value = (point) => (options.loaded ? point.weight : point.reps);
  const unit = options.loaded ? " kg" : "";
  const top = 30,
    bottom = 112;
  const s = scale(
    [
      ...series.map(value),
      ...(next ? [value(next)] : []),
      ...(options.loaded ? [] : rangeCeiling(options)),
    ],
    top,
    bottom,
    options.loaded
      ? { minStep: 2.5, intervals: 3, factors: [1, 2.5, 5] }
      : { intervals: 3 },
  );
  const points = series.map((point, index) => [
    axis.xs[index],
    s.y(value(point)),
  ]);
  const line = points
    .map(([x, y], index) => (index ? "L" : "M") + x + "," + y)
    .join("");
  const area =
    line + `L${points.at(-1)[0]},${bottom}L${points[0][0]},${bottom}Z`;
  const endY = next ? s.y(value(next)) : points.at(-1)[1];
  const body =
    `<text class="chart-axis-title" x="0" y="8">${options.loaded ? "kg" : "reps"}</text>` +
    gridLines(s) +
    (options.loaded ? "" : targetLines(options, s.y)) +
    `<path class="chart-area" d="${area}"/>` +
    (next
      ? `<path class="chart-next-line" d="M${points.at(-1)[0]},${points.at(-1)[1]}L${axis.nextX},${endY}"/>`
      : "") +
    `<path class="chart-line" d="${line}"/>` +
    points.map(([x, y]) => dot(x, y)).join("") +
    (next ? nextDot(axis.nextX, endY) : "") +
    (options.loaded ? increases(series, axis, s.y) : "") +
    // Rep charts keep the gutter for the min/max labels, so their value sits above the point.
    (options.loaded
      ? `<text class="chart-value" x="${axis.end + 9}" y="${endY + 4}">`
      : `<text class="chart-value" x="${axis.end}" y="${endY - 9}" text-anchor="middle">`) +
    `${num(next ? value(next) : value(series.at(-1)))}${unit}</text>` +
    topMarks(series, axis, bottom + 13) +
    nextDivider(options, 12, bottom) +
    xLabels(series, axis, options, bottom + 28);
  return frame(
    options.loaded ? "Weight trend" : "Total reps trend",
    summary(series, options),
    bottom + 32,
    body,
    series,
    options,
  );
}
