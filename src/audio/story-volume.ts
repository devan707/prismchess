import { SOUND_DEFAULTS, type SoundPrefs } from "./prefs";

/** Effects must never switch a story's music back on. */
export function storyMusicGain(prefs: SoundPrefs, base = 0.8) {
  return prefs.music.on ? Math.min(1, base * prefs.music.volume / SOUND_DEFAULTS.music.volume) : 0;
}