// Small inline-SVG progress charts for the Progression cards. No chart library: the
// app renders HTML strings, so these do too. Every value a chart shows is also in its
// aria-label and in the card's "Recent results" list.

const W = 320;
const LEFT = 34;
const RIGHT = 52;
const SURFACE = "#1c1c19";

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

// Sessions sit in equal bands so a stepped line and its columns share one x position.
function bands(count) {
  const width = (W - LEFT - RIGHT) / count;
  return { width, x: (index) => LEFT + width * (index + 0.5) };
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

// Transparent full-height hit areas: hover shows the session, tap opens it.
function hits(series, band, top, bottom, dateText) {
  return series
    .map(
      (point, index) =>
        `<rect class="chart-hit" data-action="detail" data-id="${esc(point.id)}" tabindex="0" x="${band.x(index) - band.width / 2}" y="${top}" width="${band.width}" height="${bottom - top}"><title>${esc(dateText(point.date) + " · " + kg(point.weight) + " · " + point.reps + " reps")}</title></rect>`,
    )
    .join("");
}

function dates(series, dateText, y) {
  const short = (value) => dateText(value).replace(/,? \d{4}$/, "");
  return (
    `<text class="chart-tick" x="${LEFT}" y="${y}">${esc(short(series[0].date))}</text>` +
    `<text class="chart-tick" x="${W - RIGHT}" y="${y}" text-anchor="end">${esc(short(series.at(-1).date))}</text>`
  );
}

const dot = (x, y) =>
  `<circle class="chart-dot" cx="${x}" cy="${y}" r="4" stroke="${SURFACE}" stroke-width="2"/>`;

function summary(series, options) {
  const first = series[0],
    last = series.at(-1);
  const sessions = series.length + " sessions";
  return options.loaded
    ? `${options.name}: ${kg(first.weight)} to ${kg(last.weight)}, ${first.reps} to ${last.reps} total reps over ${sessions}`
    : `${options.name}: ${first.reps} to ${last.reps} total reps over ${sessions}`;
}

function frame(kind, label, height, body) {
  return `<figure class="progress-chart"><figcaption class="micro-label">${esc(kind)}</figcaption><svg viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(label)}">${body}</svg></figure>`;
}

// Columns: 4px rounded top, square at the baseline.
function column(x, y, base, width) {
  const r = Math.min(4, (base - y) / 2, width / 2);
  return `<path class="chart-bar" d="M${x - width / 2},${base}V${y + r}Q${x - width / 2},${y} ${x - width / 2 + r},${y}H${x + width / 2 - r}Q${x + width / 2},${y} ${x + width / 2},${y + r}V${base}Z"/>`;
}

function repsColumns(series, options, band, top, bottom) {
  const ceiling = options.bounds
    ? options.bounds.upper * (options.planned || 0)
    : 0;
  const s = scale(
    [...series.map((point) => point.reps), ceiling],
    top,
    bottom,
    {
      zero: true,
    },
  );
  const width = Math.min(24, band.width - 2);
  const last = series.at(-1);
  return (
    grid(bottom, 0) +
    targetLines(options, s.y) +
    series
      .map((point, index) =>
        column(band.x(index), s.y(point.reps), bottom, width),
      )
      .join("") +
    `<text class="chart-value" x="${band.x(series.length - 1)}" y="${s.y(last.reps) - 5}" text-anchor="middle">${last.reps}</text>`
  );
}

// Preview A: a stepped weight line above total-rep columns, sharing the date axis.
export function stackedChart(series, options) {
  const { dateText } = options;
  const band = bands(series.length);
  let body = "";
  let height;
  if (options.loaded) {
    const s = scale(
      series.map((point) => point.weight),
      24,
      72,
    );
    const ys = series.map((point) => s.y(point.weight));
    const path = series
      .map((_, index) =>
        index ? `H${band.x(index)}V${ys[index]}` : `M${band.x(0)},${ys[0]}`,
      )
      .join("");
    body +=
      `<text class="chart-axis-title" x="0" y="8">kg</text>` +
      grid(s.y(s.max), num(s.max)) +
      grid(s.y(s.min), num(s.min)) +
      `<path class="chart-line" d="${path}"/>` +
      series.map((_, index) => dot(band.x(index), ys[index])).join("") +
      `<text class="chart-value" x="${band.x(series.length - 1) + 9}" y="${ys.at(-1) + 4}">${num(series.at(-1).weight)} kg</text>` +
      `<text class="chart-axis-title" x="0" y="98">reps</text>` +
      repsColumns(series, options, band, 112, 166);
    height = 188;
    body += dates(series, dateText, 182) + hits(series, band, 0, 168, dateText);
  } else {
    body +=
      `<text class="chart-axis-title" x="0" y="8">reps</text>` +
      repsColumns(series, options, band, 24, 96);
    height = 118;
    body += dates(series, dateText, 112) + hits(series, band, 0, 98, dateText);
  }
  return frame("Preview A · stacked", summary(series, options), height, body);
}

// Preview B: one line graph. Weight when the exercise is loaded, otherwise total
// reps; the other number is in each session's tooltip.
export function lineChart(series, options) {
  const { dateText } = options;
  const band = bands(series.length);
  const value = (point) => (options.loaded ? point.weight : point.reps);
  const unit = options.loaded ? " kg" : "";
  const top = 24,
    bottom = 110;
  const s = scale(
    [
      ...series.map(value),
      ...(!options.loaded && options.bounds && options.planned
        ? [options.bounds.upper * options.planned]
        : []),
    ],
    top,
    bottom,
  );
  const points = series.map((point, index) => [
    band.x(index),
    s.y(value(point)),
  ]);
  const line = points
    .map(([x, y], index) => (index ? "L" : "M") + x + "," + y)
    .join("");
  const area =
    line + `L${points.at(-1)[0]},${bottom}L${points[0][0]},${bottom}Z`;
  const body =
    `<text class="chart-axis-title" x="0" y="8">${options.loaded ? "kg" : "reps"}</text>` +
    grid(s.y(s.max), num(s.max)) +
    grid(s.y(s.min), num(s.min)) +
    (options.loaded ? "" : targetLines(options, s.y)) +
    `<path class="chart-area" d="${area}"/>` +
    `<path class="chart-line" d="${line}"/>` +
    points.map(([x, y]) => dot(x, y)).join("") +
    `<text class="chart-value" x="${points.at(-1)[0] + 9}" y="${points.at(-1)[1] + 4}">${num(value(series.at(-1)))}${unit}</text>` +
    dates(series, dateText, 128) +
    hits(series, band, 0, bottom + 2, dateText);
  return frame("Preview B · line graph", summary(series, options), 134, body);
}
