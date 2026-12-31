import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { musicByItself, SOUND_DEFAULTS, soundPrefs } from "@/audio/prefs";
import { tapeOf } from "@/audio/tape";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { filmAsCards, playFilm, tellTale } from "@/quests/frame/tale.js";
import { rememberSeen } from "@/quests/realms";
import { TALES, type MapTale as Tale } from "@/quests/frame/tales.js";
import { playYard } from "@/quests/frame/yard.js";
import tape from "@/quests/frame/music/beginning.mp3?url&no-inline";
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

const art = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../quests/frame/img/{open-*,face-*,tale-*,big-king,big-brother,big-hawk,big-princess,big-war-sword,who-*}.webp", { eager: true, query: "?url&no-inline", import: "default" }))
    .map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
);

/** Story on the map, over the whole screen: its film if it has one, a little to play, then its cards. Skip ends it all.
 *  first: the map hasn't shown yet, so the phone's back button leaves the realm. */
export default function MapTale({ id, first = false, onDone }: { id: string; first?: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null), done = useRef(onDone);
  done.current = onDone;
  useBackCloses(!first, () => done.current());
  useEffect(() => {
    const box = root.current!, tale = TALES[id] as Tale, still = !animationsOn();
    let gone = false;
    musicByItself(true);
    const { effects, music } = soundPrefs(), loud = Math.min(1, 0.8 * Math.max(music.on ? music.volume / SOUND_DEFAULTS.music.volume : 0, effects.on ? effects.volume / SOUND_DEFAULTS.effects.volume : 0));
    const hear = (sound: string, loudness = 0.5) => {
      if (!SOUNDS[sound] || !effects.on) return;
      const a = new Audio(SOUNDS[sound]);
      a.volume = Math.min(1, loudness * (effects.volume / SOUND_DEFAULTS.effects.volume));
      void a.play().catch(() => { /* then it stays silent */ });
      return a;
    };
    const song = tale.film && !still ? tapeOf(tape, loud) : null;
    void (async () => {
      const how = { art: tale.torn ? { ...art, "who-warrior": art["who-warrior-torn"] } : art, calm: still, hear, names: tale.names };
      let skipped = !!tale.film && (still ? await tellTale(box, filmAsCards(tale.film), how) : await playFilm(box, tale.film, "Dark Prism", { art, tape: song }));
      if (tale.yard && !gone && !skipped) {
        skipped = await playYard(box, tale.yard, how);
        if (!gone && !skipped) rememberSeen("yard");
      }
      if (!gone && !skipped) await tellTale(box, tale.cards, how);
      if (!gone) done.current();
    })();
    return () => { gone = true; box.querySelector<HTMLElement>(".st-skip")?.click(); song?.end(); musicByItself(false); box.innerHTML = ""; };
  }, [id]);
  return createPortal(<div ref={root} className={first ? "st-dark" : undefined} />, document.body);
}
