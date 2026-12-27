import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { musicByItself, SOUND_DEFAULTS, soundPrefs } from "@/audio/prefs";
import { tapeOf } from "@/audio/tape";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { filmAsCards, playFilm, tellTale } from "@/quests/frame/tale.js";
import { TALES, type MapTale as Tale } from "@/quests/frame/tales.js";
import tape from "@/quests/frame/music/beginning.mp3?url&no-inline";
import memory from "@/quests/frame/sfx/memory.mp3?url&no-inline";
import "@/quests/frame/tale.css";

const art = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../quests/frame/img/{open,face,tale}-*.webp", { eager: true, query: "?url&no-inline", import: "default" }))
    .map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
);

/** Story on the map, over the whole screen: its film if it has one, then its cards. Skip ends it all.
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
    const hear = (sound: string) => {
      if (sound !== "memory" || !effects.on) return;
      const a = new Audio(memory);
      a.volume = Math.min(1, 0.5 * (effects.volume / SOUND_DEFAULTS.effects.volume));
      void a.play().catch(() => { /* then it stays silent */ });
    };
    const song = tale.film && !still ? tapeOf(tape, loud) : null;
    void (async () => {
      const skipped = !!tale.film && !still && (await playFilm(box, tale.film, "Dark Prism", { art, tape: song }));
      if (!gone && !skipped) await tellTale(box, [...(tale.film && still ? filmAsCards(tale.film) : []), ...tale.cards], { art, calm: still, hear });
      if (!gone) done.current();
    })();
    return () => { gone = true; box.querySelector<HTMLElement>(".st-skip")?.click(); song?.end(); musicByItself(false); box.innerHTML = ""; };
  }, [id]);
  return createPortal(<div ref={root} className={first ? "st-dark" : undefined} />, document.body);
}
