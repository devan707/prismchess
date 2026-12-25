/** Background music for a game. The control stays hidden until there is a
 *  track in src/assets/music. Tracks play one after another, then start over. */
import { useEffect } from "react";
import { audio, onTouch, resume } from "./context";
import { makePlayer } from "./player";
import { gainOf, onSoundPrefs, soundPrefs } from "./prefs";

const tracks = Object.values(
  import.meta.glob<string>("../assets/music/*.mp3", {
    eager: true,
    query: "?url&no-inline",
    import: "default",
  }),
);
export const HAS_MUSIC = tracks.length > 0;

/** How many games are on screen. Music plays while there is one. */
let games = 0;
let player: ReturnType<typeof makePlayer> | null = null;
let gain: GainNode | null = null;

const wanted = () => games > 0 && soundPrefs().music.on && !document.hidden;

function start(): boolean {
  if (player) return true;
  const a = audio();
  if (!a) return false;
  const element = new Audio();
  // An iPhone ignores a player's own volume, so it goes through a gain.
  gain = a.createGain();
  a.createMediaElementSource(element).connect(gain).connect(a.destination);
  player = makePlayer({ tracks, element, wanted });
  return true;
}

function update() {
  if (!wanted()) return player?.check();
  if (!start()) return;
  gain!.gain.setTargetAtTime(gainOf(soundPrefs().music), audio()!.currentTime, 0.05);
  player!.check();
}

/** Back on the page: the phone may have put the sound to sleep. */
function seen() {
  if (player && wanted()) resume();
  update();
}

export function useMusic() {
  useEffect(() => {
    if (!HAS_MUSIC) return;
    games++;
    update();
    // The browser keeps music waiting until the first tap. Later taps bring it back
    // when something stopped it.
    const off = [onSoundPrefs(update), onTouch(update)];
    document.addEventListener("visibilitychange", seen);
    return () => {
      games--;
      off.forEach((f) => f());
      document.removeEventListener("visibilitychange", seen);
      update();
    };
  }, []);
}
