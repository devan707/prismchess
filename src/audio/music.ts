/** Background music for a game. The control stays hidden until there is a
 *  track in src/assets/music. Those tracks are for every game: they play one after
 *  another, then start over. Our signature games have a track of their own in
 *  src/assets/music/signature, which repeats. Only the track being played is fetched. */
import { useEffect } from "react";
import { audio, onTouch, resume } from "./context";
import { makePlayer } from "./player";
import { hasScore, onScoreChange } from "./focus";
import { isChessMusicScreen } from "./music-screen";
import { gainOf, musicByItself, musicChosen, onSoundPrefs, soundPrefs } from "./prefs";
import { signatureTrack, type SignatureTrack } from "./signature";

const shared = Object.values(
  import.meta.glob<string>("../assets/music/*.mp3", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
);
export const HAS_MUSIC = shared.length > 0;

/** By file name, each as a list of one. */
const signature = new Map(
  Object.entries(
    import.meta.glob<string>("../assets/music/signature/*.mp3", {
      eager: true,
      query: "?url&no-inline",
      import: "default",
    }),
  ).map(([file, url]) => [file.replace(/^.*\/|\.mp3$/g, ""), [url]]),
);

/** What the game on screen plays. */
let tracks = shared;

/** How many games are on screen. Music plays while there is one. */
let games = 0;
let player: ReturnType<typeof makePlayer> | null = null;
let gain: GainNode | null = null;

/** A signature game on screen whose music starts by itself, but not before the first move. */
let waiting = false;
/** The signature game whose music has started by itself. A new round of it goes straight on. */
let begun: SignatureTrack | null = null;
/** The next note heard comes in softly. */
let soft = false;
/** The loudness it was last sent to, so a tap doesn't cut a soft start short. */
let aim = -1;
let ending: ReturnType<typeof setTimeout> | undefined;

const wanted = () =>
  games > 0 && isChessMusicScreen(window.location.pathname) && !hasScore() && soundPrefs().music.on && !document.hidden && (!waiting || musicChosen());

function discard() {
  clearTimeout(ending);
  player?.dispose();
  gain?.disconnect();
  player = null;
  gain = null;
  soft = false;
  aim = -1;
}

// Preview updates must not leave an obsolete player alive behind the new one.
import.meta.hot?.dispose(() => { games = 0; discard(); });

function start(): boolean {
  if (player) return true;
  const a = audio();
  if (!a) return false;
  const element = new Audio();
  // An iPhone ignores a player's own volume, so it goes through a gain.
  gain = a.createGain();
  a.createMediaElementSource(element).connect(gain).connect(a.destination);
  player = makePlayer({ tracks, element, wanted });
  element.addEventListener("playing", () => {
    if (!soft) return;
    soft = false;
    loudness(SOFTLY);
  });
  return true;
}

/** Seconds to get most of the way there. */
const SOFTLY = 1.5;
function loudness(over = 0.05) {
  aim = gainOf(soundPrefs().music);
  gain!.gain.setTargetAtTime(aim, audio()!.currentTime, over);
}

function update() {
  clearTimeout(ending);
  if (!wanted()) {
    if (hasScore()) {
      if (gain) { gain.gain.cancelScheduledValues(0); gain.gain.value = 0; }
      aim = -1;
      player?.check();
      return;
    }
    if (!player || document.hidden) return player?.check();
    // It fades before it stops, when somebody leaves a game or switches it off.
    gain!.gain.setTargetAtTime(0, audio()!.currentTime, 0.12);
    aim = -1;
    ending = setTimeout(() => { if (!wanted()) { if (!games) discard(); else player?.check(); } }, 500);
    return;
  }
  if (!start()) return;
  player!.use(tracks);
  if (soft) {
    gain!.gain.cancelScheduledValues(0);
    gain!.gain.value = 0;
  } else if (aim !== gainOf(soundPrefs().music)) loudness();
  player!.check();
}

/** Back on the page: the phone may have put the sound to sleep. */
function seen() {
  if (player && wanted()) resume();
  update();
}

/** `underWay`: a game is being played, with at least one move made. Our signature games start
 *  their music then, softly, unless the player has switched music or sound off. */
export function useMusic(name: string, board: { rows: number; cols: number }, underWay: boolean) {
  const own = signatureTrack(name, board);
  useEffect(() => {
    if (!HAS_MUSIC) return;
    if (!games) discard();
    games++;
    tracks = (own && signature.get(own)) || shared;
    waiting = !!own && begun !== own;
    if (own) musicByItself(true);
    update();
    // The browser keeps music waiting until the first tap. Later taps bring it back
    // when something stopped it.
    const off = [onSoundPrefs(update), onTouch(update), onScoreChange(update)];
    document.addEventListener("visibilitychange", seen);
    return () => {
      games--;
      waiting = false;
      off.forEach((f) => f());
      document.removeEventListener("visibilitychange", seen);
      if (own) musicByItself(false);
      update();
      // A new round of the same game opens in the same moment. Anything else starts over.
      queueMicrotask(() => {
        if (!games) begun = null;
      });
    };
  }, [own]);
  useEffect(() => {
    if (!HAS_MUSIC || !own || !underWay || !waiting) return;
    if (!wanted()) soft = true;
    waiting = false;
    begun = own;
    update();
  }, [own, underWay]);
}
