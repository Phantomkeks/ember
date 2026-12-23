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
function timeAxis(series, next) {
  const days = series.map((point) => day(point.date));
  const span = Math.max(1, days.at(-1) - days[0]);
  const spacing = Math.min(
    ...days.slice(1).map((value, index) => value - days[index]),
    span,
  );
  const plot = PLOT_END - LEFT;
  const width = Math.max(3, Math.min(24, (spacing / span) * plot * 0.7 || 24));
  const pad = width / 2 + 4;
  const xs = days.map(
    (value) => LEFT + pad + ((value - days[0]) / span) * (plot - pad * 2),
  );
  const nextX = PLOT_END + NEXT / 2;
  return { xs, width, nextX, end: next ? nextX : xs.at(-1) };
}

function scale(values, top, bottom, { zero = false } = {}) {
  let min = zero ? 0 : Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = Math.max(1, Math.abs(max) * 0.1);
    min = zero ? 0 : min - pad;
    max += pad;
  }
  return {
    min,
    max,
    y: (value) => bottom - ((value - min) / (max - min)) * (bottom - top),
  };
}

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
      '<span><svg viewBox="0 0 12 12" aria-hidden="true"><circle class="chart-next" cx="6" cy="6" r="4"/></svg>' +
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

// One block per set, 2px surface gap between them; only the top block is rounded.
function setColumn(point, x, s, base, width) {
  let floor = base;
  let total = 0;
  return point.sets
    .map((reps, index) => {
      total += reps;
      const top = s.y(total);
      const bottom = index ? floor - 2 : floor;
      floor = top;
      if (bottom - top < 1) return "";
      const last = index === point.sets.length - 1;
      const r = last ? Math.min(4, (bottom - top) / 2, width / 2) : 0;
      const l = x - width / 2,
        rr = x + width / 2;
      return `<path class="chart-bar" d="M${l},${bottom}V${top + r}Q${l},${top} ${l + r},${top}H${rr - r}Q${rr},${top} ${rr},${top + r}V${bottom}Z"/>`;
    })
    .join("");
}

function repsPanel(series, options, axis, top, bottom) {
  const s = scale(
    [
      ...series.map((point) => point.reps),
      ...rangeCeiling(options),
      options.next?.reps || 0,
    ],
    top,
    bottom,
    { zero: true },
  );
  const next = options.next;
  const nextWidth = Math.min(axis.width, 16);
  return (
    grid(bottom, 0) +
    targetLines(options, s.y) +
    series
      .map((point, index) =>
        setColumn(point, axis.xs[index], s, bottom, axis.width),
      )
      .join("") +
    (next
      ? `<rect class="chart-next-bar" x="${axis.nextX - nextWidth / 2}" y="${s.y(next.reps)}" width="${nextWidth}" height="${bottom - s.y(next.reps)}" rx="3"/>`
      : "") +
    topMarks(series, axis, bottom + 9)
  );
}

// Stacked: reps per session, one block per set, against the target range.
export function stackedChart(series, options) {
  const axis = timeAxis(series, options.next);
  const bottom = 96;
  const body =
    `<text class="chart-axis-title" x="0" y="8">reps</text>` +
    repsPanel(series, options, axis, 24, bottom) +
    nextDivider(options, 12, bottom) +
    xLabels(series, axis, options, bottom + 28);
  return frame(
    "Reps per set",
    // This chart shows no weight, so its description doesn't either.
    summary(series, { ...options, loaded: false }),
    bottom + 32,
    body,
    series,
    options,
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
    grid(s.y(s.max), num(s.max)) +
    grid(s.y(s.min), num(s.min)) +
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
