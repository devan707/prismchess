/** Background music for a game. The control stays hidden until there is a
 *  track in src/assets/music. Tracks play one after another, then start over. */
import { useEffect } from "react";
import { audio, afterTouch } from "./context";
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
let player: HTMLAudioElement | null = null;
let gain: GainNode | null = null;
let track = 0;

function start(): boolean {
  if (player) return true;
  const a = audio();
  if (!a) return false;
  player = new Audio(tracks[track]);
  player.loop = tracks.length === 1;
  player.onended = () => {
    track = (track + 1) % tracks.length;
    player!.src = tracks[track];
    void player!.play().catch(() => {});
  };
  // An iPhone ignores a player's own volume, so it goes through a gain.
  gain = a.createGain();
  a.createMediaElementSource(player).connect(gain).connect(a.destination);
  return true;
}

function update() {
  const { music } = soundPrefs();
  const play = games > 0 && music.on && !document.hidden;
  if (!play) return player?.pause();
  if (!start()) return;
  gain!.gain.setTargetAtTime(gainOf(music), audio()!.currentTime, 0.05);
  if (player!.paused) void player!.play().catch(() => {});
}

export function useMusic() {
  useEffect(() => {
    if (!HAS_MUSIC) return;
    games++;
    update();
    if (soundPrefs().music.on) afterTouch(update);
    const off = onSoundPrefs(() => {
      update();
      // Switched on before anyone touched the page, the browser keeps it waiting.
      if (soundPrefs().music.on) afterTouch(update);
    });
    document.addEventListener("visibilitychange", update);
    return () => {
      games--;
      off();
      document.removeEventListener("visibilitychange", update);
      update();
    };
  }, []);
}
