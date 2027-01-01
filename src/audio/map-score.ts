import { claimScore } from "./focus";
import { musicByItself, onSoundPrefs, soundPrefs } from "./prefs";
import { storyMusicGain } from "./story-volume";
import { tapeOf } from "./tape";

/** Only the visible map owns this loop; a new visit never resumes an outgoing level. */
export function startMapScore(url: string, makeSong = tapeOf) {
  const release = claimScore();
  musicByItself(true);
  const volume = () => storyMusicGain(soundPrefs(), 0.5);
  const song = makeSong(url, volume(), { loop: true, fadeIn: 1200 });
  const visibility = () => { if (document.hidden) song?.pause(); else void song?.play(); };
  visibility();
  document.addEventListener("visibilitychange", visibility);
  const unsubscribe = onSoundPrefs(() => song?.setVolume(volume()));
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    unsubscribe();
    document.removeEventListener("visibilitychange", visibility);
    song?.fade(300);
    musicByItself(false);
    setTimeout(() => { song?.end(); release(); }, 320);
  };
}