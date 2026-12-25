/** The player's sound settings, kept on this device. */
import { useSyncExternalStore } from "react";

export interface Channel {
  on: boolean;
  /** 0 to 1, where the slider stands. */
  volume: number;
}
export interface SoundPrefs {
  effects: Channel;
  music: Channel;
}

const KEY = "play:sound";
/** Quiet to start with, and no music until someone asks for it. */
export const SOUND_DEFAULTS: SoundPrefs = {
  effects: { on: true, volume: 0.4 },
  music: { on: false, volume: 0.3 },
};
const listeners = new Set<() => void>();
let prefs: SoundPrefs | null = null;

function channel(saved: unknown, usual: Channel): Channel {
  const s = (saved ?? {}) as Partial<Channel>;
  return {
    on: typeof s.on === "boolean" ? s.on : usual.on,
    volume:
      typeof s.volume === "number" && s.volume >= 0 && s.volume <= 1 ? s.volume : usual.volume,
  };
}

export function soundPrefs(): SoundPrefs {
  if (prefs || typeof window === "undefined") return prefs ?? SOUND_DEFAULTS;
  let saved: Partial<SoundPrefs> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    /* private mode, or not ours */
  }
  prefs = {
    effects: channel(saved.effects, SOUND_DEFAULTS.effects),
    music: channel(saved.music, SOUND_DEFAULTS.music),
  };
  return prefs;
}

export function saveSound(which: keyof SoundPrefs, patch: Partial<Channel>) {
  const now = soundPrefs();
  prefs = { ...now, [which]: { ...now[which], ...patch } };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* private mode: lasts for this visit */
  }
  listeners.forEach((l) => l());
}

export function onSoundPrefs(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export const useSoundPrefs = () =>
  useSyncExternalStore(onSoundPrefs, soundPrefs, () => SOUND_DEFAULTS);

/** How loud a channel is. Ears hear a squared curve as even steps. */
export const gainOf = (c: Channel) => (c.on ? c.volume * c.volume : 0);
