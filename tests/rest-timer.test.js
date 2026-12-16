import { test } from "node:test";
import assert from "node:assert/strict";
import { RestTimer, chimeWav, formatRest } from "../src/rest-timer.js";

test("rest countdown rounds up partial seconds and catches up after suspension", (t) => {
  const timer = new RestTimer();
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  timer.timer.deadline = 91000;
  assert.equal(timer.secondsLeft(), 90);
  now = 1501;
  assert.equal(timer.secondsLeft(), 90);
  now = 2000;
  assert.equal(timer.secondsLeft(), 89);
  // A background tab can miss many ticks; elapsed wall time still counts.
  now = 120000;
  assert.equal(timer.secondsLeft(), 0);
  timer.timer.deadline = null;
  timer.timer.remaining = 42;
  now = 240000;
  assert.equal(timer.secondsLeft(), 42);
});

test("invalid rest durations leave the active timer unchanged", () => {
  const timer = new RestTimer();
  timer.timer.deadline = Date.now() + 90000;
  const original = structuredClone(timer.timer);
  for (const seconds of [0, -1, 3601, 1.5, NaN, Infinity, "90", null]) {
    assert.equal(timer.start(seconds), false);
    assert.deepEqual(timer.timer, original);
  }
});

test("rest times display correctly at minute and hour boundaries", () => {
  for (const [seconds, display] of [
    [0, "0:00"],
    [9, "0:09"],
    [59, "0:59"],
    [60, "1:00"],
    [90, "1:30"],
    [3600, "60:00"],
  ])
    assert.equal(formatRest(seconds), display);
});

test("a running rest finishes and notifies while the editor is not shown", (t) => {
  const finished = [];
  const timer = new RestTimer((name) => finished.push(name));
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  timer.timer = {
    duration: 90,
    remaining: 90,
    deadline: 91000,
    name: "Lateral raise",
    finished: false,
  };
  timer.interval = setInterval(() => {}, 1000);
  timer.unmount();
  now = 91000;
  timer.tick();
  assert.equal(timer.timer.finished, true);
  assert.deepEqual(finished, ["Lateral raise"]);
  timer.tick();
  assert.deepEqual(finished, ["Lateral raise"]);
  clearInterval(timer.interval);
});

test("the end-of-rest chime is a 3 second mono WAV", () => {
  const view = new DataView(chimeWav());
  const text = (offset) =>
    String.fromCharCode(...new Uint8Array(view.buffer, offset, 4));
  assert.equal(text(0), "RIFF");
  assert.equal(text(8), "WAVE");
  assert.equal(view.getUint16(22, true), 1);
  const rate = view.getUint32(24, true);
  assert.equal(view.getUint32(40, true) / 2 / rate, 3);
  // Audible, but never clipping.
  let peak = 0;
  for (let offset = 44; offset < view.byteLength; offset += 2)
    peak = Math.max(peak, Math.abs(view.getInt16(offset, true)));
  assert.ok(peak > 10000 && peak < 32767);
});
