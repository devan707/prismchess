import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { musicByItself, SOUND_DEFAULTS, soundPrefs } from "@/audio/prefs";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { filmAsCards, playFilm, tellTale } from "@/quests/frame/tale.js";
import { TALES, type MapTale as Tale } from "@/quests/frame/tales.js";
import tape from "@/quests/frame/music/beginning.mp3?url&no-inline";
import "@/quests/frame/tale.css";

const art = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../quests/frame/img/{open,face,tale}-*.webp", { eager: true, query: "?url&no-inline", import: "default" }))
    .map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]),
);

/** Story on the map, over the whole screen: its film if it has one, then its cards. Skip ends either. */
export default function MapTale({ id, onDone }: { id: string; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null), done = useRef(onDone);
  done.current = onDone;
  useBackCloses(true, () => done.current());
  useEffect(() => {
    const box = root.current!, tale = TALES[id] as Tale, still = !animationsOn();
    let gone = false;
    musicByItself(true);
    const { effects, music } = soundPrefs(), song = tale.film && !still ? new Audio(tape) : null;
    if (song) song.volume = Math.min(1, 0.8 * Math.max(music.on ? music.volume / SOUND_DEFAULTS.music.volume : 0, effects.on ? effects.volume / SOUND_DEFAULTS.effects.volume : 0));
    void (async () => {
      if (tale.film && !still) await playFilm(box, tale.film, "Dark Prism", { art, tape: song });
      if (!gone) await tellTale(box, [...(tale.film && still ? filmAsCards(tale.film) : []), ...tale.cards], { art, calm: still });
      if (!gone) done.current();
    })();
    return () => { gone = true; box.querySelector<HTMLElement>(".st-skip")?.click(); song?.pause(); musicByItself(false); box.innerHTML = ""; };
  }, [id]);
  return createPortal(<div ref={root} />, document.body);
}
