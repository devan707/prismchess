import { soundPrefs } from "./prefs";

/** The one audio context. Browsers keep it silent until the player taps or
 *  presses a key, so it wakes up on the first of those. */
let ctx: AudioContext | null = null;
let ready: (() => void)[] = [];
const touched = new Set<() => void>();

export function audio(): AudioContext | null {
  if (ctx || typeof window === "undefined") return ctx;
  try {
    ctx = new (
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    )();
  } catch {
    return null;
  }
  return ctx;
}

/** Runs `f` once the player has touched the page. */
export function afterTouch(f: () => void) {
  if (ctx?.state === "running") f();
  else ready.push(f);
}

/** Runs `f` on every tap and key press, once the sound is awake. */
export function onTouch(f: () => void) {
  touched.add(f);
  return () => void touched.delete(f);
}

/** The phone can put the sound to sleep while the page is away. */
export function resume() {
  if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
}

function wake() {
  const { effects, music } = soundPrefs();
  if (!effects.on && !music.on) return;
  if (!audio()) return;
  resume();
  const run = ready;
  ready = [];
  run.forEach((f) => f());
  touched.forEach((f) => f());
}

if (typeof window !== "undefined") {
  // Kept on: a phone call or a locked screen can put the sound back to sleep.
  for (const e of ["pointerdown", "pointerup", "keydown"]) {
    window.addEventListener(e, wake, { capture: true, passive: true });
  }
}
