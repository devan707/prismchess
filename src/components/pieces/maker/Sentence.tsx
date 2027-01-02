import { useEffect, useState, type ReactNode } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { ArrowUp, ChevronDown, ChevronRight, Compass, Minus, Pencil, Plus, RefreshCw, Shield, Shuffle, Sparkles, Swords, Trash2, Undo, Users, Wand2, Zap, type LucideIcon } from "@/components/icons";
import type { Side } from "@/game/facing";
import { PIECE_LIBRARY } from "@/game/pieces";
import { MAX_RANGE, SELF } from "@/game/powers";
import {
  ABILITY_KINDS, armoredSides, COMPASS, dirFrom, dirsOf, KIND, partOf, partsOf, plainLine, rangeOf, setPart, settingOf, squareKinds, valueOf, STRUCTURE_KINDS, TEAM_KINDS, line as newLine,
  type AbilityKind, type Context, type Line, type LineKind, type StructureKind,
} from "@/game/sentences";
import type { PieceDef } from "@/game/types";
import { cn } from "@/lib/utils";
import { squareStyle, useLooks } from "@/looks/context";
import { PieceChoice, QUIET, type OwnPieces } from "./PieceChoice";
import { AttackQuick } from "./AttackQuick";
import { StepsEditor } from "./StepsEditor";

const ICON: Partial<Record<LineKind, LucideIcon>> = {
  body: Compass, attack: Swords, change: Sparkles, place: Plus, magic: Wand2, guard: Shield, again: RefreshCw, team: Users, boost: Zap, block: Shield, carry: Shuffle, flip: Undo, kept: Sparkles,
};

/** Open, with nothing more asked for than that. */
export const ALL = "all";

/** What the settings add up to, as plain text under them. */
const Result = ({ line, me }: { line: Line; me: PieceDef }) => (
  <p role="status" className="mt-2.5 text-[0.95rem] leading-snug text-muted-foreground">{plainLine(line, { name: me.name }).replace(/^It /, "Now it ")}</p>
);

/** What a line is mostly about. Its choices are there right away, and the rest is a tap away. */
const MAIN: Partial<Record<LineKind, string[]>> = { own: ["far", "dir"] };
const mainOf = (l: Line) => MAIN[l.k] ?? [KIND[l.k as "own"].first];

/** Every setting of a line, its choices right under it when it's open. Each one opens and closes by itself,
 *  so nothing else moves. `part` is the one they came for. */
function Settings({ line, parts, part, onPart, onChange, me, own }: {
  line: Line; parts: string[]; part: string | null; onPart: (part: string) => void; onChange: (next: Line) => void; me: PieceDef; own: OwnPieces;
}) {
  const context = { name: me.name };
  const came = part && part !== ALL ? part : null;
  const [shown, setShown] = useState<readonly string[]>(() => [...mainOf(line), ...(came ? [came] : [])]);
  useEffect(() => { if (came) setShown((was) => (was.includes(came) ? was : [...was, came])); }, [came]);
  const tap = (p: string, on: boolean) => { setShown(on ? shown.filter((x) => x !== p) : [...shown, p]); onPart(on ? ALL : p); };
  return (
    <div className="mt-2 divide-y rounded-md border">
      {parts.map((p) => {
        const info = partOf(line, p, context)!, on = shown.includes(p);
        const [label, hint] = info.ask.split(/(?<=\?) /);
        return (
          <div key={p}>
            <button
              type="button"
              data-part={p}
              aria-expanded={on}
              onClick={() => tap(p, on)}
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
  const value = settingOf(line, part);
  const [more, setMore] = useState(!!info?.options?.some((x) => x.more && x.value === value) && !info?.squares);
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
      {info.squares && <Squares ask={info.ask} value={value} onChange={set} />}
      {info.number && <Stepper value={+value} from={info.number[0]} to={info.number[1]} onChange={(n) => set(String(n))} />}
      {info.compass && <Directions ask={info.ask} value={value} options={info.options!} onChange={set} />}
      {info.sides && <Sides ask={info.ask} sides={armoredSides(line)} most={info.sides} onChange={set} me={me} />}
      {info.options && !team && !info.squares && !info.number && !info.compass && !info.sides && (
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

const squares = (n: number) => (n === 1 ? "1 square" : `${n} squares`);
/** One number, a square less or more. */
function Stepper({ value, from, to, onChange }: { value: number; from: number; to: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="pick w-11 px-0" aria-label="One square less" disabled={value <= from} onClick={() => onChange(value - 1)}><Minus className="h-4 w-4" /></button>
      <span role="status" className="min-w-[5.5rem] text-center font-semibold tabular-nums">{squares(value)}</span>
      <button type="button" className="pick w-11 px-0" aria-label="One square more" disabled={value >= to} onClick={() => onChange(value + 1)}><Plus className="h-4 w-4" /></button>
    </div>
  );
}

/** How far it goes: any number of squares, up to that many or exactly. */
export function Squares({ ask, value, onChange }: { ask: string; value: string; onChange: (v: string) => void }) {
  const { shown, others } = squareKinds(), n = Number(value.replace("x", "")) || 0;
  const [more, setMore] = useState(others.some((o) => o.value === value));
  const upTo = /^\d+$/.test(value) && n > 1, exact = value[0] === "x";
  const on = (v: string) => (v === "2" ? upTo : v === "x2" ? exact : v === value);
  return (
    <div className="space-y-2.5">
      <div role="group" aria-label={ask} className="flex flex-wrap gap-2">
        {[...shown, ...(more ? others : [])].map((o) => (
          <button key={o.value} type="button" className="pick" aria-pressed={on(o.value)} onClick={() => { if (!on(o.value)) onChange(o.value === "2" && n > 1 ? String(n) : o.value === "x2" && n > 1 ? `x${n}` : o.value); }}>{o.label}</button>
        ))}
        {!more && <button type="button" className="pick" onClick={() => setMore(true)}>More</button>}
      </div>
      {(upTo || exact) && <Stepper value={n} from={2} to={MAX_RANGE} onChange={(k) => onChange(`${exact ? "x" : ""}${k}`)} />}
    </div>
  );
}

const ARROW: Record<string, number> = Object.fromEntries(COMPASS.map((d, i) => [d, i * 45]));
const ROSE = ["NW", "N", "NE", "W", "", "E", "SW", "S", "SE"];
const DIR_NAME: Record<string, string> = { N: "Forward", NE: "Forward right", E: "Right", SE: "Back right", S: "Back", SW: "Back left", W: "Left", NW: "Forward left" };
/** Which way: the usual ones as buttons, and any mix of the eight on a small compass. */
function Directions({ ask, value, options, onChange }: { ask: string; value: string; options: { value: string; label: string; more?: true }[]; onChange: (v: string) => void }) {
  const usual = options.filter((o) => !o.more && !o.value.includes(","));
  const [own, setOwn] = useState(!usual.some((o) => o.value === value));
  const dirs = dirsOf(value);
  const flip = (d: string) => { const next = dirs.includes(d) ? dirs.filter((x) => x !== d) : [...dirs, d]; if (next.length) onChange(dirFrom(next)); };
  return (
    <div className="space-y-2.5">
      <div role="group" aria-label={ask} className="flex flex-wrap gap-2">
        {usual.map((o) => <button key={o.value} type="button" className="pick" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
        {!own && <button type="button" className="pick" onClick={() => setOwn(true)}>Set it myself</button>}
      </div>
      {own && value !== "any" && (
        <div className="flex items-center gap-4">
          <div role="group" aria-label="Every direction" className="grid w-max grid-cols-3 gap-1.5">
            {ROSE.map((d) => (d ? (
              <button key={d} type="button" className="pick h-11 w-11 px-0" aria-label={DIR_NAME[d]} title={DIR_NAME[d]} aria-pressed={dirs.includes(d)} disabled={dirs.length === 1 && dirs[0] === d} onClick={() => flip(d)}>
                <ArrowUp aria-hidden className="h-5 w-5" style={{ transform: `rotate(${ARROW[d]}deg)` }} />
              </button>
            ) : <span key="me" aria-hidden className="flex h-11 w-11 items-center justify-center"><span className="h-2.5 w-2.5 rounded-full bg-foreground" /></span>))}
          </div>
          <p className="text-sm text-muted-foreground">Tap each way you want. Up is forward.</p>
        </div>
      )}
    </div>
  );
}

const SIDE_AT: [Side, string, string][] = [["F", "Front", "col-start-2 row-start-1"], ["L", "Left", "col-start-1 row-start-2"], ["R", "Right", "col-start-3 row-start-2"], ["B", "Back", "col-start-2 row-start-3"]];
/** Its four sides around a picture of it, to tap on and off. */
function Sides({ ask, sides, most, onChange, me }: { ask: string; sides: readonly Side[]; most: number; onChange: (v: string) => void; me: PieceDef }) {
  return (
    <div className="space-y-2.5">
      <div role="group" aria-label={ask} className="grid w-max grid-cols-3 items-center gap-1.5">
        {SIDE_AT.map(([s, name, place]) => {
          const on = sides.includes(s);
          return <button key={s} type="button" className={cn("pick h-11 w-[4.5rem] px-0", place)} aria-pressed={on} disabled={on ? sides.length === 1 : sides.length >= most} onClick={() => onChange(SIDE_AT.map(([x]) => x).filter((x) => (x === s ? !on : sides.includes(x))).join(","))}>{name}</button>;
        })}
        <span aria-hidden className="col-start-2 row-start-2 flex h-12 w-12 items-center justify-center justify-self-center rounded-sm bg-piece-tile text-[2rem]"><PieceById id={me.id} color="w" def={me} /></span>
      </div>
      {most < 4 && <p className="text-sm text-muted-foreground">One side stays open. That's its weak spot.</p>}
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
    along: line.v.many === "all" ? [[B, A, B, _, _], [_, _, B, A, B]] : [[B, A, _, _, _], [_, _, B, A, _]],
    swap: [[A, _, _, B, _], [B, _, _, A, _]],
    throw: [[A, B, _, _, _], [A, _, _, _, B]],
    pull: [[A, _, _, _, B], [A, B, _, _, _]],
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

/** One way to move, inside the card of how it moves. With `always`, its settings stay in view. */
export function Way({ line, part, open, onOpen, onChange, onRemove, me, own, always }: CardProps & { always?: boolean }) {
  const path = line.k === "path", shown = open || always;
  // A path has the same settings, and its steps under them.
  const flat = path ? newLine("own", { far: "steps", does: line.v.does, when: line.v.when }) : line;
  const change = (next: Line) => onChange(path && next.v.far === "steps" ? { ...line, v: { ...line.v, does: next.v.does, when: next.v.when } } : next);
  return (
    <div>
      {!shown && <Head words={plainLine(line, { name: me.name })} open={open} onOpen={onOpen} what="this way to move" />}
      {shown && (
        <>
          <Settings line={flat} parts={path ? ["far", "does", "when"] : partsOf(line)} part={open ? part : null} onPart={onOpen} onChange={change} me={me} own={own} />
          {path && <div className="mt-2.5"><StepsEditor steps={line.steps!} again={line.v.again === "yes"} onChange={(steps, again) => { const { again: _, ...v } = line.v; onChange({ ...line, v: again && steps.length > 1 ? { ...v, again: "yes" } : v, steps }); }} /></div>}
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
      <button type="button" data-part={ALL} aria-expanded={open} aria-label={open ? `Done with ${what}` : `Edit ${what}`} onClick={() => onOpen(open ? null : ALL)} className="pick shrink-0">{open ? "Done" : "Edit"}</button>
    </div>
  );
}

/** Scrolled to, it stops under the board that stays in view. */
export const UNDER_BOARD = "scroll-mt-[calc(min(27dvh,13.5rem)+6rem)] lg:scroll-mt-24";
/** That board on a phone. It leaves room for the settings under it. */
export const BOARD_WIDTH = "w-[min(43%,22dvh,10rem)]";
export const CARD = "prism-panel relative rounded-lg border px-3.5 pb-3 pt-2.5";

/** One ability, or one thing about a structure. */
export function AbilityCard({ line, part, open, onOpen, onChange, onRemove, me, own, note }: CardProps & { /** What to know about it as it is now. */ note?: string }) {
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
      {line.k==="attack"&&<AttackQuick line={line} onChange={onChange}/>}
      {open && <Settings line={line} parts={partsOf(line)} part={part} onPart={onOpen} onChange={onChange} me={me} own={own} />}
      {open && <Result line={line} me={me} />}
      {note && <p className="mt-1.5 text-sm text-muted-foreground">{note}</p>}
      {line.k === "team" && !open && <div className="mt-1.5"><TeamPicture line={line} me={me} /></div>}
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
