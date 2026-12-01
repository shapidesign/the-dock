const KEY = "harbor-muted";
let ctx: AudioContext | null = null;
let lastHonk = 0;
let muted = (() => {
  try {
    return typeof window !== "undefined" && localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
})();
const listeners = new Set<() => void>();

export const isMuted = () => muted;

export function subscribeMuted(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {}
  listeners.forEach((cb) => cb());
}

/** Browsers only allow audio after a user gesture, so the context is created on the first one. */
export function armAudio() {
  const unlock = () => {
    ctx ??= new AudioContext();
    void ctx.resume();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

const live = () => (!muted && ctx && ctx.state === "running" ? ctx : null);

function voice(
  ac: AudioContext,
  { at, dur, hz, type = "sawtooth", peak = 0.09, cutoff = 1400, glideTo }: {
    at: number;
    dur: number;
    hz: number[];
    type?: OscillatorType;
    peak?: number;
    cutoff?: number;
    glideTo?: number;
  }
) {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.03, dur / 4));
  gain.gain.setValueAtTime(peak, at + dur * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  filter.connect(gain).connect(ac.destination);
  for (const f of hz) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(f * glideTo, at + dur);
    osc.connect(filter);
    osc.start(at);
    osc.stop(at + dur);
  }
}

/** Two detuned sawtooths through a lowpass: a truck air horn. `pitch` scales the chord. */
export function honk(pitch = 1) {
  const ac = live();
  if (!ac) return;
  const t = ac.currentTime;
  if (t - lastHonk < 0.35) return;
  lastHonk = t;
  const j = () => 0.97 + Math.random() * 0.06;
  voice(ac, { at: t, dur: 0.25 + Math.random() * 0.3, hz: [311 * pitch * j(), 370 * pitch * j()] });
}

/** Rubber duck: short rising square chirp. */
export function squeak() {
  const ac = live();
  if (!ac) return;
  const t = ac.currentTime;
  voice(ac, { at: t, dur: 0.14, hz: [880], type: "square", peak: 0.05, cutoff: 3200, glideTo: 1.5 });
  voice(ac, { at: t + 0.16, dur: 0.1, hz: [990], type: "square", peak: 0.04, cutoff: 3200, glideTo: 1.3 });
}

/** Seagull: two falling sawtooth cries. */
export function squawk() {
  const ac = live();
  if (!ac) return;
  const t = ac.currentTime;
  for (const [o, hz] of [[0, 1500], [0.24, 1350]] as const) {
    voice(ac, { at: t + o, dur: 0.2, hz: [hz, hz * 1.01], peak: 0.05, cutoff: 2600, glideTo: 0.55 });
  }
}

/** Horn fanfare for the Konami code (La Cucaracha-ish opening). */
export function playTune() {
  const ac = live();
  if (!ac) return;
  const t = ac.currentTime + 0.05;
  const C = 262, F = 349, A = 440;
  const notes: Array<[number, number, number]> = [
    [0, 0.14, C], [0.17, 0.14, C], [0.34, 0.14, C], [0.51, 0.34, F], [0.9, 0.34, A],
    [1.4, 0.14, C], [1.57, 0.14, C], [1.74, 0.14, C], [1.91, 0.34, F], [2.3, 0.5, A],
  ];
  for (const [o, d, hz] of notes) voice(ac, { at: t + o, dur: d, hz: [hz, hz * 1.19], peak: 0.07 });
  lastHonk = t + 2.8;
}

function burst(
  ac: AudioContext,
  { at, dur, freq, glideTo, q = 1, peak = 0.07 }: {
    at: number;
    dur: number;
    freq: number;
    glideTo?: number;
    q?: number;
    peak?: number;
  }
) {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, at);
  if (glideTo) filter.frequency.exponentialRampToValueAtTime(glideTo, at + dur);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.018, dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(at);
  src.stop(at + dur);
}

/** Signature WebAudio feedback when deleting a ship, container, crate, or package. */
export function playUnitDestroy(kind: "sink" | "smash" | "explode" | "rip") {
  if (!muted && ctx?.state === "suspended") void ctx.resume();
  const ac = live();
  if (!ac) return;
  const t = ac.currentTime;
  if (kind === "sink") {
    // Mournful ship horn groan + rushing hull breach + deep plunge gulp + trailing air bubbles
    voice(ac, { at: t, dur: 0.95, hz: [110, 130.8], peak: 0.068, cutoff: 460, glideTo: 0.58 });
    burst(ac, { at: t + 0.2, dur: 1.4, freq: 580, glideTo: 210, q: 0.75, peak: 0.05 });
    voice(ac, { at: t + 1.55, dur: 0.65, hz: [86, 62], type: "triangle", peak: 0.08, cutoff: 260, glideTo: 0.42 });
    burst(ac, { at: t + 1.6, dur: 0.62, freq: 340, glideTo: 130, q: 0.9, peak: 0.055 });
    const bubbles = [
      [0.55, 300],
      [0.85, 360],
      [1.18, 410],
      [1.52, 340],
      [1.88, 460],
      [2.14, 540],
      [2.38, 620],
      [2.62, 710],
    ] as const;
    for (const [o, f] of bubbles) {
      voice(ac, { at: t + o, dur: 0.095, hz: [f], type: "sine", peak: 0.042, cutoff: 2400, glideTo: 1.68 });
    }
  } else if (kind === "smash") {
    voice(ac, { at: t + 0.07, dur: 0.24, hz: [92, 136], type: "triangle", peak: 0.1, cutoff: 340, glideTo: 0.36 });
    burst(ac, { at: t + 0.07, dur: 0.18, freq: 1150, glideTo: 420, q: 1.3, peak: 0.085 });
    voice(ac, { at: t + 0.09, dur: 0.2, hz: [440, 622], type: "square", peak: 0.03, cutoff: 1700, glideTo: 0.72 });
  } else if (kind === "explode") {
    voice(ac, { at: t, dur: 0.08, hz: [210], type: "sine", peak: 0.035, cutoff: 1200, glideTo: 1.55 });
    voice(ac, { at: t + 0.09, dur: 0.32, hz: [132, 84], type: "sawtooth", peak: 0.1, cutoff: 420, glideTo: 0.28 });
    burst(ac, { at: t + 0.09, dur: 0.26, freq: 520, glideTo: 180, q: 0.7, peak: 0.095 });
    for (const [o, f] of [[0.14, 1750], [0.21, 2150], [0.28, 1500]] as const) {
      burst(ac, { at: t + o, dur: 0.045, freq: f, q: 2.4, peak: 0.055 });
    }
  } else {
    burst(ac, { at: t + 0.05, dur: 0.15, freq: 1150, glideTo: 2650, q: 1.8, peak: 0.07 });
    burst(ac, { at: t + 0.16, dur: 0.24, freq: 820, glideTo: 1950, q: 1.5, peak: 0.085 });
  }
}
