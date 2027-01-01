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
/** Quiet to start with, and no music until someone asks for it, or opens the 3D board,
 *  a quest or one of our signature games. */
export const SOUND_DEFAULTS: SoundPrefs = {
  effects: { on: true, volume: 0.4 },
  music: { on: false, volume: 0.3 },
};
const listeners = new Set<() => void>();
let prefs: SoundPrefs | null = null;
/** Only what the player has set themselves. Everything else follows the usual settings. */
let own: {
  /** Silenced from the game screen while only the music was on. */
  onlyMusic?: boolean;
  effects?: Partial<Channel>;
  /** `alone`: music switched on while the sound was already off. */
  music?: Partial<Channel> & { alone?: boolean };
} = {};
let usualMusic = SOUND_DEFAULTS.music;
/** How many things on screen bring music by themselves. */
let bringing = 0;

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
  try {
    own = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    /* private mode, or not ours */
  }
  return (prefs = settle());
}

/** Sound off means music off too, until the player switches the music on by itself. */
function settle(): SoundPrefs {
  const effects = channel(own.effects, SOUND_DEFAULTS.effects);
  const music = channel(own.music, usualMusic);
  return { effects, music: effects.on ? music : { ...music, on: music.on && own.music?.alone === true } };
}

/** The 3D board, quests and signature games have quiet music, unless the player has
 *  switched music or sound off. Say `true` when one opens and `false` when it closes. */
export function musicByItself(on: boolean) {
  soundPrefs();
  bringing = Math.max(0, bringing + (on ? 1 : -1));
  usualMusic = { ...SOUND_DEFAULTS.music, on: bringing > 0 };
  prefs = settle();
  listeners.forEach((l) => l());
}

/** Has the player used the music switch? Then it's theirs, and nothing waits or starts by itself. */
export function musicChosen(): boolean {
  soundPrefs();
  return typeof own.music?.on === "boolean";
}

export function saveSound(which: keyof SoundPrefs, patch: Partial<Channel>) {
  soundPrefs();
  own = { ...own, [which]: { ...own[which], ...patch } };
  if (typeof patch.on === "boolean") {
    own.music = { ...own.music, alone: which === "music" && patch.on && !soundPrefs().effects.on };
    delete own.onlyMusic;
  }
  prefs = settle();
  keep();
  listeners.forEach((l) => l());
}

function keep() {
  try {
    localStorage.setItem(KEY, JSON.stringify(own));
  } catch {
    /* private mode: lasts for this visit */
  }
}

/** One tap on the game screen: everything off, or back the way it was. It moves the same
 *  switches as the options do. */
export function toggleSound() {
  const { effects, music } = soundPrefs();
  if (effects.on || music.on) {
    saveSound("effects", { on: false });
    own.onlyMusic = !effects.on;
    keep();
  } else if (own.onlyMusic) saveSound("music", { on: true });
  else saveSound("effects", { on: true });
}

/** One of the two switches in a quest's pause menu. Unlike the sound switch everywhere else, the effects leave the music as it is. */
export function flipSound(which: keyof SoundPrefs) {
  const was = soundPrefs(), on = !(was[which].on && was[which].volume > 0), stays = which === "effects" && !on && was.music.on;
  saveSound(which, { on, ...(on && !was[which].volume ? { volume: SOUND_DEFAULTS[which].volume } : {}) });
  if (!stays) return;
  own.music = { ...own.music, alone: true };
  prefs = settle();
  keep();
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
