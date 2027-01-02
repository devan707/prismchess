import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { Avatar, type Face } from "@/components/forum/parts";
import { Clock } from "@/components/icons";
import { LevelTag } from "@/components/levels/LevelTag";
import type { Badge } from "@/lib/badges";
import { formatClock } from "@/lib/time-control";

/** Who a player is, as far as a game shows it. */
export interface StripPlayer {
  face: Face | null;
  /** False while their picture is on its way. */
  loaded?: boolean;
  /** Left out for someone without an account. */
  level?: number;
  badge?: Badge | null;
  /** In place of the usual round picture: a computer opponent's own. */
  picture?: ReactNode;
}

interface Props {
  name: string;
  /** Their picture, level and badge. Leave out for the computer, an empty seat or a visitor. */
  player?: StripPlayer;
  /** A short note beside the name, such as the computer's level. */
  note?: string;
  isTurn: boolean;
  /** Reads the time left. Leave out for a game without a clock. */
  timeLeft?: () => number;
  /** The clock is counting down right now. */
  running?: boolean;
  /** Turns red below this many milliseconds. */
  lowAt?: number;
  children?: ReactNode;
  /** A second line under the name: what this player has captured. */
  under?: ReactNode;
  /** Takes the place of the name for a moment, such as a tip about a piece. */
  instead?: ReactNode;
}

/** One player above or below the board, with their clock. */
export function PlayerStrip({ name, player, note, isTurn, timeLeft, running = false, lowAt = 30_000, children, under, instead }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, [running]);
  const left = timeLeft?.();
  const low = left !== undefined && left < lowAt;
  return (
    <div
      className={`w-full board-width rounded-lg border bg-card px-3 flex ${under ? "h-13 shrink-0 short:h-11" : "min-h-11 py-2"} items-center justify-between gap-3 ${isTurn ? "prism-edge" : ""}`}
    >
      {instead ?? (player ? <Who name={name} player={player} note={note} under={under} /> : (
        <div className="min-w-0 short:flex short:items-center short:gap-2">
          <div className="truncate leading-5 short:min-w-9">
            <span className="font-display font-semibold">{name}</span>
            {note && <span className="ml-2 text-xs text-muted-foreground">{note}</span>}
          </div>
          {under}
        </div>
      ))}
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {left !== undefined && (
          <div
            role="timer"
            aria-label={`${name}, time left`}
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-base tabular-nums ${
              isTurn ? "bg-secondary font-semibold" : "text-muted-foreground"
            } ${low ? "text-destructive" : ""}`}
          >
            <Clock className="h-3.5 w-3.5" /> {formatClock(left)}
          </div>
        )}
      </div>
    </div>
  );
}

/** What gives way when there isn't room, in this order: the badge, then "Level 4" becomes "Lv 4",
 *  then the level, and at the very last the picture. This much of a long name stays before any of it is cut. */
const FITS = ["all", "level", "short", "name", "bare"] as const;
const NAME_KEEPS = 9;

function Who({ name, player: { face, loaded, level, badge, picture }, note, under }: Pick<Props, "name" | "note" | "under"> & { player: StripPlayer }) {
  const all = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const nameAt = useRef<HTMLSpanElement>(null);
  const seen = useRef("");
  const fit = () => {
    const el = all.current;
    // A browser that translates the page puts the words deeper inside.
    let text: Node | null | undefined = nameAt.current?.firstChild;
    while (text && text.nodeType !== 3) text = text.firstChild;
    if (!el || !text || !nameAt.current) return;
    // Its words say what's in it, captured pieces too. The same again needs no measuring.
    const now = `${el.clientWidth} ${window.innerHeight} ${badge?.id} ${el.textContent}`;
    if (now === seen.current) return;
    seen.current = now;
    const start = document.createRange();
    start.setStart(text, 0);
    start.setEnd(text, Math.min(NAME_KEEPS, text.textContent?.length ?? 0));
    const need = Math.ceil(start.getBoundingClientRect().width);
    const line = nameAt.current.parentElement!, second = line.nextElementSibling;
    const said = line.querySelector<HTMLElement>("[data-note]");
    el.style.setProperty("--needs", `${need + (said ? said.offsetWidth + 6 : 0)}px`);
    // On a short screen the captured pieces stand beside the name, so they need their room too.
    const beside = !!second && getComputedStyle(words.current!).display === "flex";
    const cut = (x: Element) => x.clientWidth > 1 && x.scrollWidth > x.clientWidth + 1;
    for (const f of FITS) {
      el.dataset.fit = f;
      // The picture stays when only the captured pieces are short of room.
      if (nameAt.current.clientWidth >= need - 1 && !cut(line) && !(beside && f !== "name" && [second, ...second.querySelectorAll("*")].some(cut))) break;
    }
  };
  const again = useRef(fit);
  again.current = fit;
  useLayoutEffect(() => again.current());
  useEffect(() => {
    const look = new ResizeObserver(() => again.current());
    look.observe(all.current!);
    void document.fonts?.ready.then(() => { seen.current = ""; if (all.current) again.current(); });
    return () => look.disconnect();
  }, []);
  return (
    <div ref={all} data-fit="all" className="group/who flex min-w-0 flex-1 items-center gap-2">
      {picture ? <span className="-my-1 h-9 w-9 shrink-0 group-data-[fit=bare]/who:hidden short:h-7 short:w-7">{picture}</span> : <Avatar author={face} loaded={loaded} className="-my-1 h-9 w-9 text-sm group-data-[fit=bare]/who:hidden short:h-7 short:w-7 short:text-xs" />}
      <div ref={words} className="min-w-0 flex-1 short:flex short:items-center short:gap-2">
        <div className="flex h-5 min-w-0 items-center gap-1.5 leading-5 short:min-w-[min(var(--needs,2.25rem),70%)]">
          <span ref={nameAt} className="min-w-0 truncate font-display font-semibold group-data-[fit=bare]/who:min-w-9 group-data-[fit=bare]/who:shrink-[999]">{name}</span>
          <LevelTag level={level} shortens className="group-data-[fit=bare]/who:sr-only group-data-[fit=name]/who:sr-only" />
          {badge && <BadgePicture badge={badge} alt={`${badge.name} badge`} className="h-5 w-5 group-data-[fit=bare]/who:sr-only group-data-[fit=level]/who:sr-only group-data-[fit=short]/who:sr-only group-data-[fit=name]/who:sr-only" />}
          {note && <span data-note className="shrink-0 truncate text-xs text-muted-foreground group-data-[fit=bare]/who:max-w-[calc(100%-2.625rem)]">{note}</span>}
        </div>
        {under}
      </div>
    </div>
  );
}
