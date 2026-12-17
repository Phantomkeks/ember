export function formatRest(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

// Two short beeps and a longer, higher one: about 3 seconds in total.
const BEEPS = [
  [0, 0.45, 660],
  [0.65, 0.45, 660],
  [1.3, 1.6, 880],
];

// A WAV file built in the browser, so the chime needs no download and works offline.
export function chimeWav(rate = 22050) {
  const samples = Math.ceil(rate * 3);
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const text = (offset, value) =>
    [...value].forEach((char, index) =>
      view.setUint8(offset + index, char.charCodeAt(0)),
    );
  text(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples * 2, true);
  for (let index = 0; index < samples; index++) {
    const time = index / rate;
    let value = 0;
    for (const [start, length, frequency] of BEEPS) {
      const local = time - start;
      if (local >= 0 && local < length)
        value +=
          Math.sin(2 * Math.PI * frequency * local) *
          Math.min(1, local / 0.01) *
          Math.exp((-3 * local) / length);
    }
    view.setInt16(44 + index * 2, value * 0.6 * 32767, true);
  }
  return view.buffer;
}

export const restTimerMarkup =
  '<section class="panel rest-timer" aria-label="Rest timer"><div class="rest-timer-heading"><div><span class="micro-label">REST TIMER</span><p id="rest-exercise">Between sets</p></div><output id="rest-countdown" role="timer" aria-label="Rest time remaining">1:30</output></div><div class="rest-timer-controls"><label>Seconds<input id="rest-duration" type="number" min="1" max="3600" step="1" value="90" inputmode="numeric"></label><button type="button" class="button secondary" data-action="rest-toggle">Start</button><button type="button" class="text-button" data-action="rest-reset">Reset</button><span id="rest-status" role="status" aria-live="polite">Ready</span></div></section>';

export class RestTimer {
  constructor(onFinish = () => {}) {
    this.onFinish = onFinish;
    this.key = null;
    this.timer = {
      duration: 90,
      remaining: 90,
      deadline: null,
      name: "",
      finished: false,
    };
    this.interval = null;
  }

  mount(scope, draftId) {
    clearInterval(this.interval);
    const key = "ember-rest:" + scope + ":" + draftId;
    if (this.key !== key) {
      this.releaseWakeLock();
      this.key = key;
      this.timer = {
        duration: 90,
        remaining: 90,
        deadline: null,
        name: "",
        finished: false,
      };
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (
          saved &&
          Number.isInteger(saved.duration) &&
          saved.duration > 0 &&
          saved.duration <= 3600 &&
          Number.isFinite(saved.remaining) &&
          saved.remaining >= 0 &&
          saved.remaining <= 3600 &&
          (saved.deadline === null || Number.isFinite(saved.deadline))
        ) {
          this.timer = {
            ...saved,
            name: typeof saved.name === "string" ? saved.name : "",
            finished: Boolean(saved.finished),
          };
        }
      } catch {
        /* Timer still works when browser storage is unavailable. */
      }
    }
    this.mounted = true;
    // Any tap in the editor unlocks sound, also for a timer restored after a reload.
    if (!this.listening) {
      this.listening = true;
      document.addEventListener("pointerdown", () => {
        if (this.mounted) this.unlockAudio();
      });
      // Locking the phone breaks iOS audio; the next tap rebuilds it.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") this.audioStale = true;
      });
    }
    document.querySelector("#rest-duration").value = this.timer.duration;
    this.tick();
    this.interval = setInterval(() => this.tick(), 250);
    this.requestWakeLock();
  }

  unmount() {
    this.mounted = false;
    // Keep counting a running rest so it still ends on time on other pages.
    if (this.timer.deadline === null) clearInterval(this.interval);
    this.releaseWakeLock();
  }

  persist() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.timer));
    } catch {
      /* Keep running without persistence. */
    }
  }

  secondsLeft() {
    return this.timer.deadline === null
      ? this.timer.remaining
      : Math.max(0, Math.ceil((this.timer.deadline - Date.now()) / 1000));
  }

  start(seconds, name = "") {
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 3600)
      return false;
    this.unlockAudio();
    this.timer = {
      duration: seconds,
      remaining: seconds,
      deadline: Date.now() + seconds * 1000,
      name,
      finished: false,
    };
    document.querySelector("#rest-duration").value = seconds;
    this.persist();
    this.tick();
    this.requestWakeLock();
    return true;
  }

  toggle() {
    if (this.timer.deadline !== null) {
      this.timer.remaining = this.secondsLeft();
      this.timer.deadline = null;
      this.persist();
      this.releaseWakeLock();
      this.tick();
      return;
    }
    const input = document.querySelector("#rest-duration");
    const duration = Number(input.value);
    if (!Number.isInteger(duration) || duration < 1 || duration > 3600) {
      input.setCustomValidity("Enter whole seconds from 1 to 3600.");
      input.reportValidity();
      return;
    }
    input.setCustomValidity("");
    if (
      duration !== this.timer.duration ||
      this.timer.finished ||
      this.timer.remaining === this.timer.duration
    ) {
      this.start(duration, this.timer.name);
    } else {
      this.unlockAudio();
      this.timer.deadline = Date.now() + this.timer.remaining * 1000;
      this.persist();
      this.tick();
      this.requestWakeLock();
    }
  }

  reset() {
    this.timer.deadline = null;
    this.timer.remaining = this.timer.duration;
    this.timer.finished = false;
    this.persist();
    this.releaseWakeLock();
    this.tick();
  }

  clear() {
    this.unmount();
    clearInterval(this.interval);
    try {
      if (this.key) localStorage.removeItem(this.key);
    } catch {
      /* Storage may be unavailable. */
    }
    this.key = null;
  }

  tick() {
    const seconds = this.secondsLeft();
    if (this.timer.deadline !== null && seconds === 0) {
      this.timer.deadline = null;
      this.timer.remaining = 0;
      this.timer.finished = true;
      this.persist();
      this.releaseWakeLock();
      this.chime();
      this.onFinish(this.timer.name);
    }
    if (!this.mounted) {
      if (this.timer.deadline === null) clearInterval(this.interval);
      return;
    }
    const output = document.querySelector("#rest-countdown");
    if (!output) return;
    output.textContent = formatRest(seconds);
    document.querySelector("#rest-exercise").textContent =
      this.timer.name || "Between sets";
    const running = this.timer.deadline !== null;
    output.closest(".rest-timer").classList.toggle("is-running", running);
    document.querySelector("#rest-duration").disabled = running;
    document.querySelector('[data-action="rest-toggle"]').textContent = running
      ? "Pause"
      : this.timer.finished
        ? "Start again"
        : seconds < this.timer.duration
          ? "Resume"
          : "Start";
    document.querySelector("#rest-status").textContent = this.timer.finished
      ? "Rest complete"
      : running
        ? "Resting"
        : seconds < this.timer.duration
          ? "Paused"
          : "Ready";
    output.classList.toggle("rest-complete", this.timer.finished);
  }

  // iOS only plays sound started from a tap, so each tap unlocks it for the chime later.
  unlockAudio() {
    // After the screen was locked, iOS leaves audio "interrupted" (or silently
    // broken) and resume() does not bring it back, so this tap rebuilds both.
    if (
      this.audioStale ||
      ["interrupted", "closed"].includes(this.audio?.state)
    ) {
      if (this.audio) void this.audio.close().catch(() => {});
      this.audio = null;
      this.soundReady = false;
    }
    this.audioStale = false;
    try {
      // "playback" is the only type iOS plays in silent mode; "transient" or
      // "ambient" would be muted by the silent switch.
      if ("audioSession" in navigator) navigator.audioSession.type = "playback";
    } catch {
      /* Older browsers use their default audio behaviour. */
    }
    try {
      if (!this.sound) {
        this.sound = new Audio(
          URL.createObjectURL(new Blob([chimeWav()], { type: "audio/wav" })),
        );
        this.sound.preload = "auto";
      }
      if (!this.soundReady && !this.soundUnlocking) {
        this.soundUnlocking = true;
        this.sound.muted = true;
        Promise.resolve(this.sound.play())
          .then(() => {
            this.sound.pause();
            this.sound.currentTime = 0;
            this.soundReady = true;
          })
          .catch(() => {})
          .finally(() => {
            this.sound.muted = false;
            this.soundUnlocking = false;
          });
      }
    } catch {
      /* The tone below is used instead. */
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.audio ||= new AudioContext();
      void this.audio.resume().catch(() => {});
    } catch {
      /* The visible completion message is always available. */
    }
  }

  chime() {
    try {
      navigator.vibrate?.([400, 200, 400, 200, 900]);
    } catch {
      /* Vibration is optional (not available on iPhone). */
    }
    // Web Audio is the proven path on iPhone, also in silent mode. The audio file
    // only covers the case where iOS has suspended the audio context meanwhile.
    // If the screen was off since the last tap, the context may look "running" but
    // be silent, so the audio file goes first then.
    if (this.audio?.state === "running" && !this.audioStale) this.tone();
    else if (this.sound && this.soundReady) {
      this.sound.muted = false;
      this.sound.currentTime = 0;
      Promise.resolve(this.sound.play()).catch(() => this.tone());
    } else this.tone();
  }

  // Fallback: the same beeps through Web Audio.
  tone() {
    if (!this.audio) return;
    const play = () => {
      const now = this.audio.currentTime;
      for (const [start, length, frequency] of BEEPS) {
        const tone = this.audio.createOscillator();
        const gain = this.audio.createGain();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.2, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + length);
        tone.connect(gain).connect(this.audio.destination);
        tone.start(now + start);
        tone.stop(now + start + length);
      }
    };
    if (this.audio.state === "running") play();
    else
      void this.audio
        .resume()
        .then(play)
        .catch(() => {});
  }

  async requestWakeLock() {
    if (
      !this.mounted ||
      this.timer.deadline === null ||
      document.visibilityState !== "visible" ||
      this.wakeLock ||
      this.wakePending
    )
      return;
    this.wakePending = true;
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (!this.mounted || this.timer.deadline === null) await lock.release();
      else {
        this.wakeLock = lock;
        lock.addEventListener("release", () => {
          if (this.wakeLock === lock) this.wakeLock = null;
        });
      }
    } catch {
      /* Wake lock is optional and not supported in every browser. */
    } finally {
      this.wakePending = false;
    }
  }

  releaseWakeLock() {
    if (this.wakeLock) void this.wakeLock.release().catch(() => {});
    this.wakeLock = null;
  }
}
