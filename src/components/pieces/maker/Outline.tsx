import { useEffect, useRef } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { ArrowUp, Box, ChevronRight, Plus, Sparkles, Swords, Wand2, type LucideIcon } from "@/components/icons";
import { PartTabs } from "@/components/make/PartTabs";
import { OUR_LINES } from "@/game/ours";
import { PIECE_LIBRARY } from "@/game/pieces";
import { isWay, plainLine, type Line } from "@/game/sentences";
import { cn } from "@/lib/utils";
import { nextWords } from "./ideas";
import { CARD } from "./Sentence";

export type MakerTab = "moves" | "attacks" | "abilities" | "body" | "style";
const TABS: Record<MakerTab, [string, LucideIcon]> = { moves: ["Moves", ArrowUp], attacks: ["Attacks", Swords], abilities: ["Abilities", Sparkles], body: ["Body", Box], style: ["Style", Wand2] };

/** Everything a piece is made of, in view the whole time, with how much of each it has. */
export function MakerTabs({ tabs, on, counts, structure, onTab }: { tabs: MakerTab[]; on: MakerTab; counts: Partial<Record<MakerTab, number>>; structure: boolean; onTab: (tab: MakerTab) => void }) {
  return <PartTabs label="Parts of your piece" on={on} onPick={onTab} parts={tabs.map((id) => ({ id, name: structure && id === "moves" ? "What it does" : TABS[id][0], icon: TABS[id][1], n: structure ? 0 : counts[id] }))} />;
}

const NORMAL = ["K", "Q", "R", "B", "N", "P"];
const CHIP = "pick h-16 w-[3.4rem] shrink-0 snap-start flex-col gap-0 px-0 text-[0.65rem]";
const Face = ({ id }: { id: string }) => <span aria-hidden className="flex h-9 items-center text-[1.5rem] leading-none"><PieceById id={id} color="w" def={PIECE_LIBRARY[id]} /></span>;

/** A head start: the moves of a piece that's there already, to change and add to. Or with `add`, one more move like that of another. */
export function StartStrip({ on, add, note, onPick, onStill }: { on?: string; add?: boolean; note?: string; onPick: (from: string) => void; onStill?: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  // One from further on is brought into view, sideways only.
  useEffect(() => { const it = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (it && row.current) row.current.scrollLeft = Math.max(0, it.offsetLeft - 60); }, [on]);
  return (
    <div className={add ? "rounded-lg border border-dashed px-3 pb-2.5 pt-2" : undefined}>
      <p className="mb-1.5 text-sm">{add ? <b>Add another move</b> : <><b>Start from</b> <span className="text-muted-foreground">any piece, then change anything</span></>}</p>
      <div ref={row} role="group" aria-label={add ? "Add a move like" : "Start from"} className="relative -mx-3 flex snap-x scroll-px-3 gap-1.5 overflow-x-auto px-3 pb-1">
        <button type="button" className={CHIP} aria-pressed={add ? undefined : on === ""} onClick={() => onPick("")}><Plus aria-hidden className="my-2 h-5 w-5" /> {add ? "New" : "Blank"}</button>
        {[...NORMAL, ...(add ? [] : Object.keys(OUR_LINES))].map((p) => (
          <button key={p} type="button" className={CHIP} title={PIECE_LIBRARY[p].name} aria-label={PIECE_LIBRARY[p].name} aria-pressed={add ? undefined : on === p} onClick={() => onPick(p)}><Face id={p} /><span aria-hidden className="w-full truncate px-0.5">{PIECE_LIBRARY[p].name}</span></button>
        ))}
        {onStill && <button type="button" className={cn(CHIP, "w-auto px-2.5")} onClick={onStill}><Face id="X" /> Structure</button>}
      </div>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** The whole piece in words. Each line leads to where it's set. */
export function SoFar({ lines, structure, name, body, worth, onOpen }: { lines: Line[]; structure: boolean; name: string; body?: number; worth: number; onOpen: (i: number) => void }) {
  const ways = lines.filter(isWay);
  const all = [...lines.keys()].filter((i) => lines[i].k !== "body" || i === body);
  return (
    <section aria-label="Your piece so far" className={CARD}>
      <div className="flex items-baseline justify-between gap-2"><h2 className="text-[0.95rem] font-bold">Your piece so far</h2><p className="text-xs text-muted-foreground">Worth about {worth}</p></div>
      <ul className="mt-1 divide-y">
        {all.map((i) => {
          const l = lines[i], n = ways.indexOf(l) + 1, after = ways.findIndex((w) => w.id && w.id === l.v.moveIds) + 1;
          return (
            <li key={i}>
              <button type="button" onClick={() => onOpen(i)} className="flex min-h-11 w-full cursor-pointer items-center gap-2 py-1.5 text-left text-sm leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="min-w-0 flex-1">{!structure && ways.length > 1 && (n > 0 || after > 0) && <span className="text-muted-foreground">{n > 0 ? `Move ${n}: ` : `With move ${after}: `}</span>}{nextWords(l, lines) ?? plainLine(l, { name: name.trim() || undefined })}</span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
