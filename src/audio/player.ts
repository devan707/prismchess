/** Plays the tracks one after another, and comes back by itself when something stops them:
 *  a call or another app that takes the sound, a poor line, a phone that puts sound to sleep. */

type Sound = Pick<HTMLAudioElement, "play" | "pause" | "load" | "addEventListener"> & {
  src: string;
  loop: boolean;
  currentTime: number;
  readonly paused: boolean;
  readonly ended: boolean;
};

interface Setup {
  tracks: string[];
  element: Sound;
  /** Should there be music right now? */
  wanted: () => boolean;
  now?: () => number;
}

/** Cut off this soon after starting, something else is still using the sound. */
const CUT_SHORT = 10_000;
const FIRST_WAIT = 15_000;
const LONGEST_WAIT = 120_000;
/** Playing, but not a step further in this time: the download got stuck. */
const STUCK = 6_000;

export function makePlayer({ tracks: first, element: el, wanted, now = Date.now }: Setup) {
  let tracks = first;
  let track = 0;
  /** Not before this time: a call shouldn't lose its sound on every tap. */
  let notBefore = 0;
  let wait = FIRST_WAIT;
  let startedAt = 0;
  /** The last place the music was heard at, and when. */
  let place = 0;
  let movedAt = 0;
  let broken = false;
  let disposed = false;

  el.loop = tracks.length === 1;
  el.src = tracks[track];

  function go() {
    if (disposed) return;
    movedAt = now();
    // Before the first tap the browser says no. The next tap asks again.
    void Promise.resolve(el.play()).catch(() => {});
  }
  /** Fetches the track again and goes on from the same place. */
  function reload() {
    broken = false;
    const from = place;
    el.src = tracks[track];
    el.load();
    if (from) el.currentTime = from;
    go();
  }

  el.addEventListener("playing", () => {
    startedAt = movedAt = now();
  });
  el.addEventListener("timeupdate", () => {
    if (el.currentTime === place) return;
    place = el.currentTime;
    movedAt = now();
    if (movedAt - startedAt > 2 * CUT_SHORT) wait = FIRST_WAIT;
  });
  el.addEventListener("ended", () => {
    if (disposed) return;
    track = (track + 1) % tracks.length;
    place = 0;
    el.src = tracks[track];
    if (!disposed && wanted()) go();
  });
  el.addEventListener("error", () => {
    broken = true;
    notBefore = now() + 3_000;
  });
  el.addEventListener("pause", () => {
    if (!el.paused || el.ended || broken || !wanted()) return;
    // Not us: another app or a call took the sound.
    if (now() - startedAt > CUT_SHORT) return void (notBefore = now() + 1_000);
    notBefore = now() + wait;
    wait = Math.min(LONGEST_WAIT, wait * 2);
  });

  return {
    /** A different screen gets a fresh player, never this one's paused position. */
    dispose() {
      disposed = true;
      el.pause();
      el.currentTime = 0;
      track = place = notBefore = 0;
    },
    /** Another game, another set of tracks. The same set goes on where it was. */
    use(next: string[]) {
      if (disposed) return;
      if (next === tracks) return;
      tracks = next;
      track = place = notBefore = 0;
      wait = FIRST_WAIT;
      broken = false;
      el.loop = tracks.length === 1;
      el.src = tracks[track];
    },
    /** Call it whenever something changed, and on every tap. */
    check() {
      if (disposed) return el.pause();
      if (!wanted()) return el.pause();
      if (now() < notBefore) return;
      if (broken || (!el.paused && now() - movedAt > STUCK)) return reload();
      if (el.paused) go();
    },
  };
}
