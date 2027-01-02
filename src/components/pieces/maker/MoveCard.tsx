import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ChevronDown, Pencil, Plus, Trash2 } from "@/components/icons";
import { NativeSelect } from "@/components/ui/input";
import type { MoveStep } from "@/game/customMovement";
import { dirsOf, partOf, plainLine, setPart, wordsFor, type Line } from "@/game/sentences";
import { cn } from "@/lib/utils";
import { Far, Rose, Turns, type Reach } from "./Compass";
import { DrawPath } from "./DrawPath";
import { CARD } from "./Sentence";
import { addStep, asLine, asStepDir, canRepeat, dropStep, isPlain, MAX_STEPS, stepsOf, tapWay, waysOfStep, withSteps } from "./steps";

const Label = ({ children }: { children: ReactNode }) => <p className="mb-1 text-xs text-muted-foreground">{children}</p>;
const FAMILIES = [["all", "Every way"], ["orth", "Straight"], ["diag", "Diagonal"]] as const;
const REL: Record<string, string> = { same: "straight on", "perp-cw": "turn right", "perp-ccw": "turn left", "any-perp": "left or right", "half-cw": "half right", "half-ccw": "half left", "any-half": "half left or right" };
const farOf = (far: string): Reach => (far === "any" ? { n: "any", exact: false } : { n: Number(far.replace("x", "")), exact: far[0] === "x" });
const farIn = ({ n, exact }: Reach) => (n === "any" ? "any" : n === 1 ? "1" : `${exact ? "x" : ""}${n}`);

/** One way it moves. Closed it's one line that says all of it, and open everything about it is here at once. */
export function MoveCard({ line: saved, number, name, after, open, onOpen, onChange, onRemove, onThen, full, children, onFocus }: {
  line: Line;
  number: number;
  name: string;
  /** What it comes right after, when it's only an extra move. */
  after?: string;
  open: boolean;
  onOpen: () => void;
  onChange: (l: Line) => void;
  onRemove?: () => void;
  /** "Then" was tapped. Left out for a move that comes after another one. */
  onThen?: () => void;
  /** It has all the attacks and abilities it can have. */
  full: boolean;
  /** What happens right after it. */
  children?: ReactNode;
  onFocus?: () => void;
}) {
  const line = asLine(saved), plain = isPlain(line), steps = stepsOf(line);
  const [chosen, setChosen] = useState(0), [draw, setDraw] = useState(false);
  const at = Math.min(chosen, steps.length - 1), step = steps[at], last = at === steps.length - 1;
  const put = (patch: Partial<MoveStep>) => onChange(withSteps(line, steps.map((s, i) => (i === at ? { ...s, ...patch } : s))));
  const set = (part: string, value: string) => onChange(setPart(line, part, value));
  const more = () => { const { line: next, lost } = addStep(line); onChange(next); setChosen(steps.length); if (lost) toast.message(lost); };

  const dirs = plain ? dirsOf(line.v.dir) : waysOfStep(step), relative = !plain && step.direction.kind === "relative";
  const family = FAMILIES.find(([id]) => dirsOf(id).length === dirs.length && dirsOf(id).every((d) => dirs.includes(d)))?.[0];
  const pick = (d: string) => (plain ? onChange(tapWay(line, d)) : put({ direction: { kind: "absolute", dir: asStepDir([d])! } }));
  const reach: Reach = plain ? farOf(line.v.far) : { n: step.distance === "unlimited" ? "any" : step.distance, exact: !step.each };
  const setReach = (r: Reach) => (plain ? set("far", farIn(r)) : put({ distance: r.n === "any" ? "unlimited" : r.n, each: r.n !== "any" && r.n > 1 && !r.exact ? true : undefined, exact: undefined }));
  const between = plain ? partOf(line, "jump")!.options! : [{ value: "no", label: "They block it" }, { value: "yes", label: "It jumps over" }];
  const near = plain && line.v.far === "1";
  const stepName = (s: MoveStep) => (s.direction.kind === "relative" ? REL[s.direction.rel] : wordsFor({ k: "own", v: { does: "both", far: "1", jump: "no", when: "any", dir: plain ? line.v.dir : ({ "any-8": "all", "any-orth": "orth", "any-diag": "diag" } as Record<string, string>)[s.direction.dir] ?? s.direction.dir } }, "dir"));

  return (
    <section className={cn(CARD, "px-3", open && "prism-edge")} aria-label={`Move ${number}`} onFocusCapture={onFocus} onPointerDownCapture={onFocus}>
      <button type="button" aria-expanded={open} aria-label={`Move ${number}: ${open ? "close" : "change"}`} onClick={onOpen} className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-bold">{number}</span>
        <span className="min-w-0 flex-1">
          {after && <span className="block text-xs text-muted-foreground">{after}</span>}
          <span className={cn("leading-snug", open ? "line-clamp-2 min-h-[2.75em] text-sm" : "block text-[0.95rem]")}>{plainLine(after && line.v.when === "then" ? { ...line, v: { ...line.v, when: "any" } } : line, { name })}</span>
        </span>
        <ChevronDown aria-hidden className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 space-y-3 border-t pt-2.5">
          <div role="tablist" aria-label="Steps" className="flex flex-wrap gap-1.5">
            {steps.length > 1 && steps.map((s, i) => (
              <button key={i} type="button" role="tab" aria-selected={at === i} className="pick h-11 gap-1 px-2.5 text-xs" aria-label={`Step ${i + 1}`} onClick={() => setChosen(i)}>
                <b>{i + 1}</b> {stepName(s)}, {s.distance === "unlimited" ? "any" : s.distance}
              </button>
            ))}
            {steps.length < MAX_STEPS && <button type="button" className="pick h-11 gap-1 border-dashed px-2.5 text-xs" onClick={more}><Plus aria-hidden className="h-4 w-4" /> Add a step</button>}
            <button type="button" aria-label="Draw it" title="Draw it" className="pick h-11 min-w-11 gap-1 px-2.5 text-xs" onClick={() => setDraw(true)}><Pencil aria-hidden className="h-4 w-4" />{steps.length < 2 && " Draw it"}</button>
          </div>

          <div role={steps.length > 1 ? "tabpanel" : undefined} aria-label={steps.length > 1 ? `Step ${at + 1} settings` : undefined} className="space-y-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3.5">
              <div>
                <Label>{steps.length > 1 ? `Step ${at + 1} goes` : "Tap where it goes"}</Label>
                {relative ? <Turns value={step.direction.kind === "relative" ? step.direction.rel : undefined} onChange={(rel) => put({ direction: { kind: "relative", rel } })} /> : <Rose dirs={dirs} onTap={pick} />}
              </div>
              <div className="min-w-0 space-y-2">
                <div><Label>How far</Label><Far value={reach} any={last} onChange={setReach} /></div>
                <label className="block text-xs text-muted-foreground"><span className="mb-1 block">Pieces in between</span>
                  <NativeSelect className="px-2 text-sm" disabled={near} value={near ? "no" : plain ? line.v.jump : step.jumps ? "yes" : "no"} onChange={(e) => (plain ? set("jump", e.target.value) : put({ jumps: e.target.value === "yes", hop: undefined, over: undefined, whose: undefined }))}>
                    {near ? <option value="no">None at 1 square</option> : between.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                  </NativeSelect>
                </label>
              </div>
            </div>
            <div className="flex gap-1.5" role="group" aria-label={at ? "What its direction goes by" : "All of these ways"}>
              {at > 0 && <button type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={relative} onClick={() => put({ direction: { kind: "relative", rel: "any-perp" } })}>Turns from step {at}</button>}
              {at > 0 && relative
                ? <button type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={false} onClick={() => put({ direction: { kind: "absolute", dir: "any-8" } })}>Any way of its own</button>
                : FAMILIES.map(([id, label]) => <button key={id} type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={family === id} onClick={() => (plain ? set("dir", id) : put({ direction: { kind: "absolute", dir: asStepDir(dirsOf(id))! } }))}>{label}</button>)}
            </div>
            {plain && (line.v.jump === "hop" || line.v.jump === "past") && (
              <label className="block text-xs text-muted-foreground"><span className="mb-1 block">Over whose pieces</span>
                <NativeSelect value={line.v.whose ?? "any"} onChange={(e) => set("whose", e.target.value)}>{partOf(line, "whose")!.options!.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</NativeSelect>
              </label>
            )}
            {!last && (
              <div><Label>After step {at + 1}, it may also</Label>
                <div className="flex gap-1.5">
                  <button type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={!!step.stop} onClick={() => put({ stop: step.stop ? undefined : true })}>Stop there</button>
                  <button type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={!!step.take} onClick={() => put({ take: step.take ? undefined : true })}>Take there and go on</button>
                  <button type="button" aria-label={`Remove step ${at + 1}`} className="pick w-11 shrink-0 px-0" onClick={() => { onChange(dropStep(line, at)); setChosen(Math.max(0, at - 1)); }}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            )}
            {last && steps.length > 1 && (
              <div className="flex gap-1.5">
                {canRepeat(steps) && <button type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={line.v.again === "yes" || line.v.far === "LL"} onClick={() => onChange(withSteps(line, steps, !(line.v.again === "yes" || line.v.far === "LL")))}>Repeat it in a line</button>}
                <button type="button" className="pick min-w-0 flex-1 gap-1 px-1 text-xs" onClick={() => { onChange(dropStep(line, at)); setChosen(Math.max(0, at - 1)); }}><Trash2 aria-hidden className="h-4 w-4" /> Remove step {at + 1}</button>
              </div>
            )}
          </div>

          <div><Label>Where it lands</Label>
            <div className="flex gap-1.5" role="group" aria-label="Where it lands">
              {([["both", "Move or take"], ["move", "Only move"], ["take", "Only take"]] as const).map(([id, label]) => <button key={id} type="button" className="pick min-w-0 flex-1 px-1 text-xs" aria-pressed={line.v.does === id} onClick={() => onChange({ ...line, v: { ...line.v, does: id, ...(id === "move" && line.v.jump === "run" ? { jump: "no" } : {}) } })}>{label}</button>)}
            </div>
          </div>
          <div className="flex items-end gap-2">
            <label className="min-w-0 flex-1 text-xs text-muted-foreground"><span className="mb-1 block">When</span>
              <NativeSelect className="text-sm" value={line.v.when} onChange={(e) => onChange({ ...line, v: { ...line.v, when: e.target.value } })}>
                {partOf({ k: "own", v: { ...line.v, far: "1" } }, "when")!.options!.filter((x) => x.value !== "then" || line.v.when === "then").map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
              </NativeSelect>
            </label>
            {onRemove && <button type="button" className="pick gap-1 text-xs" aria-label={`Remove move ${number}`} onClick={onRemove}><Trash2 aria-hidden className="h-4 w-4" /> Remove</button>}
          </div>
        </div>
      )}
      {(children || (open && onThen)) && (
        <div className="mt-2.5 space-y-2 border-t pt-2.5">
          {children}
          {open && onThen && (
            <button type="button" data-then="ability" disabled={full} onClick={onThen} className="pick min-h-12 w-full justify-start gap-2.5 border-dashed px-3 text-left">
              <Plus aria-hidden className="h-4 w-4 shrink-0" />
              <span className="min-w-0"><b className="text-foreground">Then…</b> <span className="text-xs font-normal">{full ? "It has all 3 attacks and abilities it can have" : "hit, burst, move again, freeze"}</span></span>
            </button>
          )}
        </div>
      )}
      {draw && <DrawPath steps={steps} onClose={() => setDraw(false)} onUse={(s) => { onChange(withSteps(line, s, false)); setChosen(0); setDraw(false); }} />}
    </section>
  );
}
