/** Background music for a game. The control stays hidden until there is a
 *  track in src/assets/music. Those tracks are for every game: they play one after
 *  another, then start over. Our signature games have a track of their own in
 *  src/assets/music/signature, which repeats. Only the track being played is fetched. */
import { useEffect } from "react";
import { audio, onTouch, resume } from "./context";
import { makePlayer } from "./player";
import { gainOf, onSoundPrefs, soundPrefs } from "./prefs";
import { signatureTrack } from "./signature";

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
  player!.use(tracks);
  gain!.gain.setTargetAtTime(gainOf(soundPrefs().music), audio()!.currentTime, 0.05);
  player!.check();
}

/** Back on the page: the phone may have put the sound to sleep. */
function seen() {
  if (player && wanted()) resume();
  update();
}

export function useMusic(name: string, board: { rows: number; cols: number }) {
  const own = signatureTrack(name, board);
  useEffect(() => {
    if (!HAS_MUSIC) return;
    games++;
    tracks = (own && signature.get(own)) || shared;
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
  }, [own]);
}
