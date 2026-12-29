/** Sound effects. Files live in src/assets/sfx. Until one is there, the four
 *  basic sounds are short tones made on the spot. */
import { afterTouch, audio } from "@/audio/context";
import { gainOf, onSoundPrefs, soundPrefs } from "@/audio/prefs";
import { SOUNDS, type SoundName } from "@/audio/sounds";

const urls = import.meta.glob<string>("../assets/sfx/*.mp3", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
const urlOf = (name: SoundName) => urls[`../assets/sfx/${name}.mp3`];

const buffers = new Map<SoundName, AudioBuffer>();
const asked = new Set<SoundName>();
/** Waiting or playing, so an undo can call them off. */
const active = new Set<{ stop: () => void; startsAt: number; name?: SoundName; g?: GainNode }>();
/** The same sound twice in this time is one event drawn on two boards. */
const SAME = 0.08;
const lastAt = new Map<string, number>();
let out: GainNode | null = null;

function output(a: AudioContext): GainNode {
  if (out) return out;
  const g = a.createGain();
  const set = () => g.gain.setTargetAtTime(gainOf(soundPrefs().effects), a.currentTime, 0.015);
  g.gain.value = gainOf(soundPrefs().effects);
  onSoundPrefs(set);
  // Two loud sounds together never crackle.
  const limit = a.createDynamicsCompressor();
  limit.threshold.value = -8;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  g.connect(limit).connect(a.destination);
  return (out = g);
}

async function fetchSound(name: SoundName) {
  const a = audio();
  const url = urlOf(name);
  if (!a || !url) return;
  try {
    const bytes = await (await fetch(url)).arrayBuffer();
    buffers.set(name, await a.decodeAudioData(bytes));
  } catch {
    asked.delete(name); // try again next time
  }
}

/** Gets these ready after the first tap. Off means nothing is downloaded. */
function load(names: Iterable<SoundName>) {
  const wanted = [...names].filter((n) => urlOf(n) && !asked.has(n));
  if (!wanted.length || !soundPrefs().effects.on) return;
  wanted.forEach((n) => asked.add(n));
  afterTouch(() => wanted.forEach((n) => void fetchSound(n)));
}

function tone(
  a: AudioContext,
  t0: number,
  freq: number,
  duration: number,
  type: OscillatorType,
  gain: number,
) {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(output(a));
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
  keep(osc, t0);
}

function keep(source: AudioScheduledSourceNode, startsAt: number, name?: SoundName, g?: GainNode) {
  const entry = { stop: () => source.stop(), startsAt, name, g };
  active.add(entry);
  source.onended = () => active.delete(entry);
}

/** Tones for the basics and the online notices. Quiet, because they used to be the harsh part. */
const TONES: Partial<Record<SoundName, [number, number, OscillatorType, number, number][]>> = {
  move: [[440, 0.08, "triangle", 0.5, 0]],
  capture: [
    [180, 0.18, "triangle", 0.7, 0],
    [120, 0.22, "sine", 0.5, 0.02],
  ],
  joined: [
    [523, 0.16, "sine", 0.6, 0],
    [784, 0.3, "sine", 0.6, 0.13],
  ],
  ready: [
    [659, 0.14, "sine", 0.6, 0],
    [659, 0.14, "sine", 0.6, 0.16],
    [988, 0.3, "sine", 0.6, 0.32],
  ],
  check: [
    [880, 0.12, "triangle", 0.5, 0],
    [1175, 0.14, "triangle", 0.5, 0.08],
  ],
  checkmate: [
    [523, 0.18, "triangle", 0.6, 0],
    [659, 0.2, "triangle", 0.6, 0.12],
    [784, 0.3, "triangle", 0.65, 0.26],
    [392, 0.4, "sine", 0.6, 0.5],
  ],
};

/** What to play for a name right now: its own file, or what stands in for it. */
function voice(name: SoundName): SoundName | null {
  if (buffers.has(name)) return name;
  const other = SOUNDS[name].instead;
  if (other) return voice(other);
  return TONES[name] ? name : null;
}

/** Plays one sound, `delay` milliseconds from now. `higher` is how many times the speed, for a
 *  higher note of the same sound. */
function play(name: SoundName, delay = 0, higher = 1) {
  if (!soundPrefs().effects.on) return;
  load([name]);
  const a = audio();
  if (!a) return;
  if (a.state !== "running") {
    // Asleep, its clock stands still, and everything saved up would play at
    // once later. So wait only a moment, then let this one go.
    const asked = performance.now();
    void a
      .resume()
      .then(() => {
        const late = performance.now() - asked;
        if (a.state === "running" && late < 200) play(name, Math.max(0, delay - late), higher);
      })
      .catch(() => {});
    return;
  }
  const real = voice(name);
  if (!real) return;
  const at = a.currentTime + delay / 1000;
  const note = `${real} ${higher}`;
  const before = lastAt.get(note);
  if (before !== undefined && Math.abs(at - before) < SAME) return;
  lastAt.set(note, at);
  const { level } = SOUNDS[real];
  const buffer = buffers.get(real);
  if (!buffer) {
    for (const [freq, length, type, gain, wait] of TONES[real]!) {
      tone(a, at + wait, freq, length, type, gain * level);
    }
    return;
  }
  const source = a.createBufferSource();
  const g = a.createGain();
  source.buffer = buffer;
  source.playbackRate.value = higher;
  g.gain.value = level;
  source.connect(g).connect(output(a));
  source.start(at);
  keep(source, at, real, g);
}

/** Waits until these can be heard, for something that starts together with its sound. Not when
 *  nothing would be heard anyway: the sound is off, or the page hasn't been touched yet. */
async function ready(names: readonly SoundName[]) {
  if (!soundPrefs().effects.on || audio()?.state !== "running") return;
  await Promise.all(
    names.map((n) => {
      if (buffers.has(n)) return;
      asked.add(n);
      return fetchSound(n);
    }),
  );
}

/** Fades these out, and calls off the ones still to come. */
function hush(names: readonly SoundName[]) {
  const now = audio()?.currentTime ?? 0;
  for (const s of active) {
    if (!s.name || !s.g || !names.includes(s.name)) continue;
    if (s.startsAt > now) s.stop();
    else {
      s.g.gain.setTargetAtTime(0, now, 0.09);
      setTimeout(s.stop, 500);
    }
  }
}

let last = 0;
/** Plays a sound someone has just picked. Waits for its file, so nothing else stands in for it. */
async function hear(name: SoundName) {
  const mine = ++last;
  if (!soundPrefs().effects.on) return;
  if (!buffers.has(name)) {
    asked.add(name);
    await fetchSound(name);
  }
  if (mine === last) play(name);
}

/** Calls off sounds that haven't started: the move was undone. */
function cancel() {
  const now = audio()?.currentTime ?? 0;
  for (const s of active) if (s.startsAt > now) s.stop();
  lastAt.clear();
}

export const sfx = { load, play, hear, cancel, ready, hush };
