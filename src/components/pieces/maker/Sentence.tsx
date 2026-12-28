import { Fragment, useState, type ReactNode } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { ChevronRight, Minus, Pencil, Plus, Shield, Shuffle, Sparkles, Swords, Trash2, Undo, Users, Wand2, Zap, type LucideIcon } from "@/components/icons";
import { PIECE_LIBRARY } from "@/game/pieces";
import { MAX_RANGE, SELF } from "@/game/powers";
import {
  ABILITY_KINDS, KIND, partOf, rangeOf, sayLine, setPart, STRUCTURE_KINDS, TEAM_KINDS, line as newLine,
  type AbilityKind, type Context, type Line, type LineKind, type StructureKind, type Word,
} from "@/game/sentences";
import type { PieceDef } from "@/game/types";
import { cn } from "@/lib/utils";
import { squareStyle, useLooks } from "@/looks/context";
import { PieceChoice, QUIET, type OwnPieces } from "./PieceChoice";
import { StepsEditor } from "./StepsEditor";

const ICON: Partial<Record<LineKind, LucideIcon>> = {
  attack: Swords, change: Sparkles, place: Plus, magic: Wand2, team: Users, boost: Zap, block: Shield, carry: Shuffle, flip: Undo, kept: Sparkles,
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One sentence. Every word in it that can be changed is a button. */
function Words({ words, part, open, onPart }: { words: Word[]; part: string | null; open: boolean; onPart: (part: string) => void }) {
  const out: ReactNode[] = [];
  words.forEach((w, i) => {
    const first = i === 0;
    if (typeof w === "string") {
      // The comma after a word stays on its line.
      const after = typeof words[i - 1] === "object" ? /^[.,]+/.exec(w)?.[0] ?? "" : "";
      const rest = w.slice(after.length);
      if (rest) out.push(<Fragment key={i}>{first ? cap(rest) : rest}</Fragment>);
      return;
    }
    const next = words[i + 1], after = typeof next === "string" ? /^[.,]+/.exec(next)?.[0] : undefined;
    out.push(
      <span key={i} className="whitespace-nowrap">
        <button
          type="button"
          data-part={w.part}
          aria-pressed={open && part === w.part}
          onClick={() => onPart(w.part)}
          className={cn(
            "inline max-w-full cursor-pointer whitespace-normal rounded-sm box-decoration-clone px-0.5 py-1.5 text-left font-semibold leading-[1.75] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            open && part === w.part ? "bg-foreground px-1.5 py-0.5 text-background" : "text-maker-word underline decoration-[1.5px] underline-offset-[5px] hover:text-foreground",
          )}
        >
          {first ? cap(w.words) : w.words}
        </button>
        {after}
      </span>,
    );
  });
  return <p className="text-[1.05rem] leading-[1.75]">{out}</p>;
}

/** The choices for the word that was tapped, and nothing else. */
function Choices({ line, part, me, context, onChange, own }: { line: Line; part: string; me: PieceDef; context: Context; onChange: (next: Line) => void; own: OwnPieces }) {
  const info = partOf(line, part, context);
  const value = line.v[part] ?? "";
  const [more, setMore] = useState(!!info?.options?.some((x) => x.more && x.value === value));
  const [exact, setExact] = useState(false);
  if (!info) return null;
  const set = (v: string) => onChange(setPart(line, part, v));
  const shown = info.options?.filter((x) => more || !x.more || x.value === value) ?? [];
  const team = line.k === "team" && part === "then";
  return (
    <div className="mt-2.5 space-y-2.5 border-t pt-3">
      <h3 className="font-sans text-sm font-semibold tracking-normal">{info.ask}</h3>
      {info.pick && <PieceChoice ask={info.ask} pick={info.pick} value={value} onChange={set} own={own} />}
      {team && (
        <div role="group" aria-label={info.ask} className="space-y-1.5">
          {TEAM_KINDS.map((then) => (
            <button key={then} type="button" aria-pressed={value === then} onClick={() => set(then)} className="pick w-full flex-col items-stretch gap-1.5 px-3 py-2 text-left">
              <span className="font-semibold">{info.options!.find((x) => x.value === then)!.label}</span>
              <TeamPicture line={value === then ? line : newLine("team", { then })} me={me} />
            </button>
          ))}
        </div>
      )}
      {info.options && !team && (
        <div role="group" aria-label={info.ask} className="flex flex-wrap gap-2">
          {shown.map((x) => (
            <button key={x.value} type="button" className="pick" aria-pressed={!exact && x.value === value} onClick={() => { setExact(false); set(x.value); }}>{x.label}</button>
          ))}
          {!more && info.options.some((x) => x.more && x.value !== value) && <button type="button" className="pick" onClick={() => setMore(true)}>More</button>}
          {info.range && !info.options.some((x) => x.label === "Set it myself") && value !== "board" && (
            <button type="button" className="pick" aria-pressed={exact} onClick={() => setExact(true)}>Set it myself</button>
          )}
        </div>
      )}
      {info.range && value !== "board" && (exact || info.options!.some((x) => x.label === "Set it myself")) && <Range value={value} onChange={set} />}
    </div>
  );
}

/** From this many squares to that many. */
function Range({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [min, max] = rangeOf(value), top = max ?? MAX_RANGE;
  const row = (label: string, n: number, set: (n: number) => void) => (
    <span className="flex items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      <button type="button" className="pick w-11 px-0" aria-label={`${label}, less`} disabled={n <= 1} onClick={() => set(n - 1)}><Minus className="h-4 w-4" /></button>
      <span className="min-w-5 text-center font-semibold tabular-nums">{n}</span>
      <button type="button" className="pick w-11 px-0" aria-label={`${label}, more`} disabled={n >= MAX_RANGE} onClick={() => set(n + 1)}><Plus className="h-4 w-4" /></button>
    </span>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {row("From", min, (n) => onChange(`${n}-${Math.max(n, top)}`))}
      {row("to", top, (n) => onChange(`${Math.min(min, n)}-${n}`))}
    </div>
  );
}

/** Two pieces before and after they move together. */
export function TeamPicture({ line, me }: { line: Line; me: PieceDef }) {
  const { board: theme } = useLooks();
  const id = line.v.who?.split(",")[0];
  const mate = !id ? PIECE_LIBRARY.B : id === SELF ? me : PIECE_LIBRARY[id] ?? me.needs?.find((n) => n.id === id) ?? me;
  const A = me, B = mate, _ = null;
  const [from, to] = ({
    castle: line.v.where === "beside" ? [[A, B, _, _, _], [_, B, A, _, _]] : [[A, _, _, _, B], [_, B, A, _, _]],
    along: [[B, A, _, _, _], [_, _, B, A, _]],
    swap: [[A, _, _, B, _], [B, _, _, A, _]],
    throw: [[A, B, _, _, _], [A, _, _, _, B]],
    mirror: [[A, _, _, _, B], [_, A, _, B, _]],
  } as Record<string, (PieceDef | null)[][]>)[line.v.then] ?? [[A], [A]];
  const strip = (row: (PieceDef | null)[]) => (
    <span className="grid min-w-0 flex-1 overflow-hidden rounded-sm" style={{ gridTemplateColumns: `repeat(${row.length}, 1fr)`, containerType: "inline-size" }}>
      {row.map((d, i) => (
        <span key={i} className="relative flex aspect-square items-center justify-center" style={{ ...squareStyle(theme, i % 2 === 0), fontSize: `${60 / row.length}cqw` }}>
          {d && <PieceById id={d.id} color="w" def={d} />}
        </span>
      ))}
    </span>
  );
  return <span aria-hidden className="flex items-center gap-1.5">{strip(from)}<ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />{strip(to)}</span>;
}

interface CardProps {
  line: Line;
  /** The word that's open, when this sentence is. */
  part: string | null;
  open: boolean;
  onOpen: (part: string | null) => void;
  onChange: (next: Line) => void;
  onRemove?: () => void;
  me: PieceDef;
  own: OwnPieces;
}

/** One way to move, inside the card of how it moves. */
export function Way({ line, part, open, onOpen, onChange, onRemove, me, own }: CardProps) {
  const context = { name: me.name };
  if (line.k === "path") return (
    <div className="relative">
      <p className="pr-10 text-[1.05rem] leading-[1.75]">
        <button type="button" aria-expanded={open} onClick={() => onOpen(open ? null : "steps")} className="cursor-pointer text-left font-semibold text-maker-word underline decoration-[1.5px] underline-offset-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {cap(sayLine(line).join(""))}
        </button>
      </p>
      {open && onRemove && <Remove label="Take off this way to move" onClick={onRemove} />}
      {open && (
        <div className="mt-2.5 space-y-3 border-t pt-3">
          <div role="group" aria-label="What can it do there?" className="flex flex-wrap gap-2">
            {[["both", "Move or take"], ["move", "Only move"], ["take", "Only take"]].map(([v, l]) => (
              <button key={v} type="button" className="pick" aria-pressed={line.v.does === v} onClick={() => onChange({ ...line, v: { ...line.v, does: v } })}>{l}</button>
            ))}
            <button type="button" className="pick" aria-pressed={line.v.when === "first"} onClick={() => onChange({ ...line, v: { ...line.v, when: line.v.when === "first" ? "any" : "first" } })}>Only its first move</button>
          </div>
          <StepsEditor steps={line.steps!} onChange={(steps) => onChange({ ...line, steps })} />
        </div>
      )}
    </div>
  );
  return (
    <div className="relative">
      <div className={onRemove && open ? "pr-10" : undefined}><Words words={sayLine(line, context, open)} part={part} open={open} onPart={(p) => onOpen(open && part === p ? null : p)} /></div>
      {open && onRemove && <Remove label="Take off this way to move" onClick={onRemove} />}
      {open && part && <Choices key={part} line={line} part={part} me={me} context={context} onChange={onChange} own={own} />}
    </div>
  );
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="absolute -right-2 -top-1.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <Trash2 className="h-[1.1rem] w-[1.1rem]" />
  </button>
);

export const CARD = "prism-panel relative rounded-lg border px-3.5 pb-3 pt-2.5";

/** One ability, or one thing about a structure. */
export function AbilityCard({ line, part, open, onOpen, onChange, onRemove, me, own }: CardProps) {
  const context = { name: me.name };
  const Icon = ICON[line.k];
  return (
    <section data-open={open || undefined} className={cn(CARD, open && "prism-edge")}>
      <div className="relative">
        <h2 className="flex items-center gap-2 text-[0.95rem] font-bold">
          {Icon && <Icon className="h-[1.1rem] w-[1.1rem] shrink-0 text-muted-foreground" />}
          {line.k === "kept" ? "Ability" : KIND[line.k as "own"].name}
        </h2>
        {(open || line.k === "kept") && onRemove && <Remove label={`Take off ${line.k === "kept" ? "this ability" : KIND[line.k as "own"].name}`} onClick={onRemove} />}
      </div>
      <Words words={sayLine(line, context, open)} part={part} open={open} onPart={(p) => onOpen(open && part === p ? null : p)} />
      {line.k === "team" && !(open && part === "then") && <div className="mt-1.5"><TeamPicture line={line} me={me} /></div>}
      {open && part && <Choices key={part} line={line} part={part} me={me} context={context} onChange={onChange} own={own} />}
    </section>
  );
}

/** What kind of ability to add, or what a structure does. */
export function KindPicker({ structure, onPick, me }: { structure?: boolean; onPick: (k: AbilityKind | StructureKind) => void; me: PieceDef }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(structure ? STRUCTURE_KINDS : ABILITY_KINDS).map((k) => {
        const Icon = ICON[k]!;
        return (
          <button key={k} type="button" onClick={() => onPick(k)} className={cn("pick flex-col items-start justify-start gap-1 p-3 text-left", k === "team" && "col-span-2")}>
            <span className="flex items-center gap-2"><Icon className="h-5 w-5 shrink-0" /><span className="font-display text-base font-bold text-foreground">{KIND[k].name}</span></span>
            <span className="text-sm font-normal leading-snug">{KIND[k].line}</span>
            {k === "team" && <span className="mt-1 w-full"><TeamPicture line={newLine("team")} me={me} /></span>}
          </button>
        );
      })}
    </div>
  );
}

export { Pencil, QUIET };
