import { soundPrefs } from "./prefs";

/** The one audio context. Browsers keep it silent until the player taps or
 *  presses a key, so it wakes up on the first of those. */
let ctx: AudioContext | null = null;
let ready: (() => void)[] = [];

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

function wake() {
  const { effects, music } = soundPrefs();
  if (!effects.on && !music.on) return;
  const a = audio();
  if (!a) return;
  if (a.state !== "running") void a.resume().catch(() => {});
  const run = ready;
  ready = [];
  run.forEach((f) => f());
}

if (typeof window !== "undefined") {
  // Kept on: a phone call or a locked screen can put the sound back to sleep.
  for (const e of ["pointerdown", "pointerup", "keydown"]) {
    window.addEventListener(e, wake, { capture: true, passive: true });
  }
}
