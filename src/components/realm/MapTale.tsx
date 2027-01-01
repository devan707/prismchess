import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HAS_MUSIC } from "@/audio/music";
import { claimScore } from "@/audio/focus";
import { musicByItself, onSoundPrefs, SOUND_DEFAULTS, soundPrefs, useSoundPrefs } from "@/audio/prefs";
import { tapeOf } from "@/audio/tape";
import { SoundSettings } from "@/components/audio/SoundSettings";
import { Volume2, VolumeX } from "@/components/icons";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { filmAsCards, playFilm, tellTale } from "@/quests/frame/tale.js";
import { rememberSeen } from "@/quests/realms";
import { QUEEN_PORTRAITS } from "@/quests/queen-portraits";
import { TALES, type MapTale as Tale } from "@/quests/frame/tales.js";
import { playYard } from "@/quests/frame/yard.js";
import tape from "@/quests/frame/music/beginning.mp3?url&no-inline";
import campfireScore from "@/assets/realms/campfire-secrets.mp3.asset.json";
import memory from "@/quests/frame/sfx/memory.mp3?url&no-inline";
import birds from "@/quests/frame/sfx/birds.mp3?url&no-inline";
import clash from "@/quests/frame/sfx/clash.mp3?url&no-inline";
import clashSoft from "@/quests/frame/sfx/clash-soft.mp3?url&no-inline";
import dusk from "@/quests/frame/sfx/dusk.mp3?url&no-inline";
import hitArrow from "@/assets/sfx/hit-arrow.mp3?url&no-inline";
import hitStone from "@/assets/sfx/hit-stone.mp3?url&no-inline";
import launchArrow from "@/assets/sfx/launch-arrow.mp3?url&no-inline";
import move from "@/assets/sfx/move.mp3?url&no-inline";
import stepStone from "@/assets/sfx/step-stone.mp3?url&no-inline";
import "@/quests/frame/tale.css";
import "@/quests/frame/yard.css";

const SOUNDS: Record<string, string> = { memory, birds, clash, "clash-soft": clashSoft, dusk, "hit-arrow": hitArrow, "hit-stone": hitStone, "launch-arrow": launchArrow, move, "step-stone": stepStone };

const art = { ...Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../quests/frame/img/{open-*,face-*,tale-*,big-king,big-brother,big-hawk,big-princess,big-war-sword,who-*}.webp", { eager: true, query: "?url&no-inline", import: "default" }))
    .map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
), ...QUEEN_PORTRAITS };

const effectGain = (loudness: number) => {
  const { effects } = soundPrefs();
  return effects.on ? Math.min(1, loudness * (effects.volume / SOUND_DEFAULTS.effects.volume)) : 0;
};
const musicGain = () => {
  const { effects, music } = soundPrefs();
  return Math.min(1, 0.8 * Math.max(music.on ? music.volume / SOUND_DEFAULTS.music.volume : 0, effects.on ? effects.volume / SOUND_DEFAULTS.effects.volume : 0));
};

/** The same sound settings as the rest of the game, on the intro and the yard. */
function StorySound() {
  const [open, setOpen] = useState(false);
  const { effects, music } = useSoundPrefs();
  const silent = !effects.on && !(HAS_MUSIC && music.on);
  return (
    <div className="st-sound">
      <button type="button" aria-expanded={open} aria-label={silent ? "Sound, off" : "Sound"} onClick={() => setOpen((v) => !v)}>
        {silent ? <VolumeX /> : <Volume2 />}
      </button>
      {open && <div className="st-sound-panel"><SoundSettings /></div>}
    </div>
  );
}

/** Story on the map, over the whole screen: its film if it has one, a little to play, then its cards.
 *  Skip on the film ends only the film. Skip on the yard leaves the yard.
 *  first: the map hasn't shown yet, so the phone's back button leaves the realm. */
export default function MapTale({ id, first = false, onDone }: { id: string; first?: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null), done = useRef(onDone);
  done.current = onDone;
  useBackCloses(!first, () => done.current());
  useEffect(() => {
    const box = root.current!, tale = TALES[id] as Tale, still = !animationsOn();
    const releaseScore = claimScore();
    let gone = false;
    box.classList.add("st-hold");
    /** Out of the story as softly as into it. */
    const leave = async () => { if (!still && box.animate) await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {}); };
    musicByItself(true);
    const heard = new Map<HTMLAudioElement, number>();
    const hear = (sound: string, loudness = 0.5) => {
      if (!SOUNDS[sound]) return;
      const gain = effectGain(loudness);
      if (gain <= 0) return;
      const a = new Audio(SOUNDS[sound]);
      a.volume = gain;
      heard.set(a, loudness);
      a.addEventListener("ended", () => heard.delete(a));
      void a.play().catch(() => { /* then it stays silent */ });
      return a;
    };
    const scored = id === "campfire";
    const scoreGain = () => { const { music } = soundPrefs(); return music.on ? Math.min(1, 0.6 * music.volume / SOUND_DEFAULTS.music.volume) : 0; };
    const song = scored ? tapeOf(campfireScore.url, scoreGain(), { loop: true, fadeIn: 1200 }) : tale.film && !still ? tapeOf(tape, musicGain()) : null;
    const look = () => { if (scored) { if (document.hidden) song?.pause(); else void song?.play(); } };
    if (scored) { void song?.play(); document.addEventListener("visibilitychange", look); }
    const hush = onSoundPrefs(() => {
      song?.setVolume(scored ? scoreGain() : musicGain());
      for (const [a, loudness] of heard) {
        const gain = effectGain(loudness);
        a.volume = gain;
        if (gain <= 0) a.pause();
      }
    });
    void (async () => {
      const how = { art: tale.torn ? { ...art, "who-warrior": art["who-warrior-torn"] } : art, calm: still, hear, names: tale.names };
      if (tale.film) {
        if (still) await tellTale(box, filmAsCards(tale.film), { ...how, skip: "Skip intro" });
        else await playFilm(box, tale.film, "Dark Prism", { art, tape: song, skip: "Skip intro" });
      }
      let skipped = false;
      if (tale.yard && !gone) {
        skipped = await playYard(box, tale.yard, how);
        if (!gone && !skipped) rememberSeen("yard");
      }
      if (!gone && !skipped) await tellTale(box, tale.cards, { ...how, skip: "Skip story" });
      if (scored) song?.fade(450);
      if (!gone) await leave();
      if (!gone) done.current();
    })();
    return () => { gone = true; hush(); document.removeEventListener("visibilitychange", look); box.querySelector<HTMLElement>(".st-skip")?.click(); song?.fade(300); setTimeout(() => { song?.end(); releaseScore(); }, 320); musicByItself(false); box.innerHTML = ""; };
  }, [id]);
  return createPortal(<><div ref={root} className={first ? "st-dark" : undefined} /><StorySound /></>, document.body);
}
