import { useState, type ReactNode } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { ChevronDown, ChevronRight, Minus, Pencil, Plus, Shield, Shuffle, Sparkles, Swords, Trash2, Undo, Users, Wand2, Zap, type LucideIcon } from "@/components/icons";
import { PIECE_LIBRARY } from "@/game/pieces";
import { MAX_RANGE, SELF } from "@/game/powers";
import {
  ABILITY_KINDS, KIND, partOf, partsOf, plainLine, rangeOf, setPart, valueOf, STRUCTURE_KINDS, TEAM_KINDS, line as newLine,
  type AbilityKind, type Context, type Line, type LineKind, type StructureKind,
} from "@/game/sentences";
import type { PieceDef } from "@/game/types";
import { cn } from "@/lib/utils";
import { squareStyle, useLooks } from "@/looks/context";
import { PieceChoice, QUIET, type OwnPieces } from "./PieceChoice";
import { StepsEditor } from "./StepsEditor";

const ICON: Partial<Record<LineKind, LucideIcon>> = {
  attack: Swords, change: Sparkles, place: Plus, magic: Wand2, team: Users, boost: Zap, block: Shield, carry: Shuffle, flip: Undo, kept: Sparkles,
};

/** What the settings add up to, as plain text under them. */
const Result = ({ line, me }: { line: Line; me: PieceDef }) => (
  <p role="status" className="mt-2.5 text-[0.95rem] leading-snug text-muted-foreground">{plainLine(line, { name: me.name }).replace(/^It /, "Now it ")}</p>
);

/** Every setting of a line, its choices right under it when it's open. */
function Settings({ line, parts, part, onPart, onChange, me, own }: {
  line: Line; parts: string[]; part: string | null; onPart: (part: string) => void; onChange: (next: Line) => void; me: PieceDef; own: OwnPieces;
}) {
  const context = { name: me.name };
  return (
    <div className="mt-2 divide-y rounded-md border">
      {parts.map((p) => {
        const info = partOf(line, p, context)!, on = part === p;
        const [label, hint] = info.ask.split(/(?<=\?) /);
        return (
          <div key={p}>
            <button
              type="button"
              data-part={p}
              aria-expanded={on}
              onClick={() => onPart(p)}
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-md px-3 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1 text-[0.95rem] text-muted-foreground">{label}</span>
              <span className="max-w-[55%] text-right text-[0.95rem] font-semibold leading-snug">{valueOf(line, p, context)}</span>
              <ChevronDown aria-hidden className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", on && "rotate-180")} />
            </button>
            {on && <div className="space-y-2.5 px-3 pb-3">{hint && <p className="text-sm text-muted-foreground">{hint}</p>}<Choices line={line} part={p} me={me} context={context} onChange={onChange} own={own} /></div>}
          </div>
        );
      })}
    </div>
  );
}

/** The choices for the setting that's open, and nothing else. */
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
    <div className="space-y-2.5">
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
  /** The setting that's open, when this line is. */
  part: string | null;
  open: boolean;
  onOpen: (part: string | null) => void;
  onChange: (next: Line) => void;
  onRemove?: () => void;
  me: PieceDef;
  own: OwnPieces;
}
/** Open, with none of its settings open yet. */
export const ALL = "all";

/** One way to move, inside the card of how it moves. With `always`, its settings stay in view. */
export function Way({ line, part, open, onOpen, onChange, onRemove, me, own, always }: CardProps & { always?: boolean }) {
  const path = line.k === "path", shown = open || always;
  // A path has the same settings, and its steps under them.
  const flat = path ? newLine("own", { far: "steps", does: line.v.does, when: line.v.when }) : line;
  const change = (next: Line) => onChange(path && next.v.far === "steps" ? { ...line, v: { ...line.v, does: next.v.does, when: next.v.when } } : next);
  const toggle = (p: string) => onOpen(open && part === p ? (always ? null : ALL) : p);
  return (
    <div>
      {!shown && <Head words={plainLine(line, { name: me.name })} open={open} onOpen={onOpen} what="this way to move" />}
      {shown && (
        <>
          <Settings line={flat} parts={path ? ["far", "does", "when"] : partsOf(line)} part={open ? part : null} onPart={toggle} onChange={change} me={me} own={own} />
          {path && <div className="mt-2.5"><StepsEditor steps={line.steps!} onChange={(steps) => onChange({ ...line, steps })} /></div>}
          {always ? <Result line={line} me={me} /> : <Head open={open} onOpen={onOpen} onRemove={onRemove} what="this way to move"><Result line={line} me={me} /></Head>}
        </>
      )}
    </div>
  );
}

/** What it says now, with a button to change it. Open, there's one to close it and one to take it off. */
function Head({ words, open, onOpen, onRemove, what, children }: { words?: string; open: boolean; onOpen: (part: string | null) => void; onRemove?: () => void; what: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">{children}{words && <p onClick={() => onOpen(ALL)} data-part={ALL} className="cursor-pointer py-1 text-[0.95rem] leading-snug">{words}</p>}</div>
      {open && onRemove && (
        <button type="button" aria-label={`Take off ${what}`} title={`Take off ${what}`} onClick={onRemove} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Trash2 className="h-[1.1rem] w-[1.1rem]" />
        </button>
      )}
      <button type="button" data-part={ALL} aria-expanded={open} aria-label={open ? `Done with ${what}` : `Change ${what}`} onClick={() => onOpen(open ? null : ALL)} className="pick shrink-0">{open ? "Done" : "Change"}</button>
    </div>
  );
}

/** Scrolled to, it stops under the board that stays in view. */
export const UNDER_BOARD = "scroll-mt-[calc(min(34dvh,17rem)+6rem)] lg:scroll-mt-24";
export const CARD = "prism-panel relative rounded-lg border px-3.5 pb-3 pt-2.5";

/** One ability, or one thing about a structure. */
export function AbilityCard({ line, part, open, onOpen, onChange, onRemove, me, own }: CardProps) {
  const Icon = ICON[line.k], kept = line.k === "kept";
  const name = kept ? "Ability" : KIND[line.k as "own"].name;
  const title = (
    <h2 className="flex items-center gap-2 text-[0.95rem] font-bold">
      {Icon && <Icon className="h-[1.1rem] w-[1.1rem] shrink-0 text-muted-foreground" />}
      {name}
    </h2>
  );
  if (kept) return (
    <section className={CARD}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">{title}<p className="py-1 text-[0.95rem] leading-snug">{plainLine(line)}</p></div>
        {onRemove && <button type="button" className="pick shrink-0" onClick={onRemove}>Take off</button>}
      </div>
    </section>
  );
  return (
    <section data-open={open || undefined} className={cn(CARD, UNDER_BOARD, open && "prism-edge")}>
      <Head words={open ? undefined : plainLine(line, { name: me.name })} open={open} onOpen={onOpen} onRemove={onRemove} what={name}>{title}</Head>
      {open && <Settings line={line} parts={partsOf(line)} part={part} onPart={(p) => onOpen(part === p ? ALL : p)} onChange={onChange} me={me} own={own} />}
      {open && <Result line={line} me={me} />}
      {line.k === "team" && !(open && part === "then") && <div className="mt-1.5"><TeamPicture line={line} me={me} /></div>}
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
