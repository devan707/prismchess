import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PiecePicker } from "@/components/community/PiecePicker";
import { ArrowRight, Pencil, Sparkles, Swords, Users } from "@/components/icons";
import { GamePicker } from "@/components/play/GamePicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateShowcase } from "@/lib/forum.functions";
import type { GamePick } from "@/lib/game-picks";
import { LINK_HELP, outsideLink } from "@/lib/outside-link";
import { findPlayable } from "@/lib/playable";
import { chipsOf, STAGES, type ShowcaseBits, type Stage } from "@/lib/showcase";
import { errorText } from "./parts";

/** What kind of Showcase post it is, above its title. */
export function ShowcaseChips(t: { stage: string | null; playable: boolean; test_question: string | null }) {
  const chips = chipsOf(t);
  if (!chips.length) return null;
  return (
    <div className="mb-1.5 flex flex-wrap gap-1.5">
      {chips.map((c) => <span key={c} className="rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium">{c}</span>)}
    </div>
  );
}

/** The one link in a post that can be tapped. It says which site it opens. */
export function OutsideLink({ url, playable, onOpen }: { url: string | null; playable?: boolean; onOpen?: () => void }) {
  const link = outsideLink(url);
  if (!link) return null;
  return (
    <Button asChild variant={playable ? "outline" : "default"} className="h-auto min-h-11 max-w-full flex-1 whitespace-normal py-2 [overflow-wrap:anywhere]">
      <a href={link.url} onClick={onOpen} onAuxClick={onOpen} target="_blank" rel="noopener noreferrer nofollow ugc">Open on {link.site} <ArrowRight aria-hidden /><span className="sr-only">(new tab)</span></a>
    </Button>
  );
}

/** Who made it, how the version here differs, and what's missing here to build it. */
export function ShowcaseFacts({ t }: { t: ShowcaseBits }) {
  const rows = [["Made by", t.made_by], ["Different here", t.adaptation_note], ["Needs from Prism Chess", t.missing_rule]].filter(([, v]) => v);
  if (!rows.length) return null;
  return (
    <dl className="space-y-1 text-sm">
      {rows.map(([k, v]) => <div key={k} className="break-words"><dt className="inline text-muted-foreground">{k}: </dt><dd className="inline">{v}</dd></div>)}
    </dl>
  );
}

/** What the maker wants to know from people who try it. Stands over the replies. */
export function TestQuestion({ question }: { question: string | null }) {
  if (!question) return null;
  return (
    <div className="prism-panel flex gap-3 rounded-xl border border-primary/40 p-3">
      <Users className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0"><p className="text-xs text-muted-foreground">The maker asks testers</p><p className="break-words font-medium">{question}</p></div>
    </div>
  );
}

// ── Writing one ─────────────────────────────────────────────────────────────
export interface ShowcaseDraft { stage: Stage; url: string; mine: boolean; madeBy: string; missing: string; testers: boolean; question: string }
export const emptyShowcase = (stage: Stage = "here"): ShowcaseDraft => ({ stage, url: "", mine: true, madeBy: "", missing: "", testers: false, question: "" });
/** What still has to be filled in, or null. */
export function showcaseProblem(d: ShowcaseDraft, added: boolean): string | null {
  if (d.stage === "here" && !added) return "Pick the game or piece you want to show.";
  if (d.stage === "elsewhere" && !outsideLink(d.url)) return d.url.trim() ? `That link doesn't look right. ${LINK_HELP}` : "Add the link to your game.";
  if (!d.mine && !d.madeBy.trim()) return "Say who made it.";
  if (d.testers && !d.question.trim()) return "Write a question for your testers.";
  return null;
}
export const showcaseInput = (d: ShowcaseDraft) => ({
  stage: d.stage,
  outsideUrl: d.stage === "elsewhere" ? d.url.trim() : null,
  madeBy: d.mine ? null : d.madeBy.trim(),
  missingRule: d.stage === "here" ? null : d.missing.trim(),
  testQuestion: d.testers ? d.question.trim() : null,
});

/** The first question of a Showcase post: where is it? */
export function StagePicker({ value, onChange }: { value: Stage; onChange: (s: Stage) => void }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1.5 text-sm font-medium">Where is your game or piece?</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {STAGES.map((s) => <button key={s.stage} type="button" className="pick" aria-pressed={value === s.stage} onClick={() => onChange(s.stage)}>{s.label}</button>)}
      </div>
    </fieldset>
  );
}

export function OutsideField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const wrong = value.trim().length > 12 && !outsideLink(value);
  return (
    <div className="space-y-1.5">
      <Label htmlFor="outside">Link to your game</Label>
      <Input id="outside" type="url" inputMode="url" maxLength={500} placeholder="https://" value={value} aria-describedby="outside-help" aria-invalid={wrong} onChange={(e) => onChange(e.target.value)} />
      <p id="outside-help" className={`px-1 text-xs ${wrong ? "text-destructive" : "text-muted-foreground"}`}>{wrong ? LINK_HELP : "It becomes a button on your post, and opens in a new tab."}</p>
    </div>
  );
}

/** The rest of it: who made it, testers, and what's missing here. */
export function ShowcaseMore({ d, onChange }: { d: ShowcaseDraft; onChange: (patch: Partial<ShowcaseDraft>) => void }) {
  const tick = "flex min-h-11 cursor-pointer items-center gap-2.5 text-sm";
  return (
    <div className="space-y-2">
      <label className={tick}><Checkbox checked={d.testers} onCheckedChange={(v) => onChange({ testers: v === true })} /> I'm looking for testers</label>
      {d.testers && <Input aria-label="Your question for testers" maxLength={200} placeholder="Is the new piece too strong?" value={d.question} onChange={(e) => onChange({ question: e.target.value })} />}
      <label className={tick}><Checkbox checked={!d.mine} onCheckedChange={(v) => onChange({ mine: v !== true })} /> Someone else made it</label>
      {!d.mine && <Input aria-label="Who made it?" maxLength={80} placeholder="Who made it?" value={d.madeBy} onChange={(e) => onChange({ madeBy: e.target.value })} />}
      {d.stage !== "here" && (
        <div className="space-y-1.5 pt-1">
          <Label htmlFor="missing">What would Prism Chess need for this? <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="missing" maxLength={140} placeholder="A hexagon board" value={d.missing} onChange={(e) => onChange({ missing: e.target.value })} />
        </div>
      )}
    </div>
  );
}

// ── Keeping it up to date ───────────────────────────────────────────────────
/** Only for its maker, under their own post: something to play here, and the details. */
export function ShowcaseTools({ id, t, playable, featured, onDone }: { id: string; t: ShowcaseBits; playable: boolean; featured: boolean; onDone: () => Promise<unknown> | void }) {
  const save = useServerFn(updateShowcase);
  const [picking, setPicking] = useState<"game" | "piece" | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const from = { url: t.outside_url ?? "", missing: t.missing_rule ?? "", question: t.test_question ?? "", note: t.adaptation_note ?? "" };
  const [f, setF] = useState(from);
  const elsewhere = t.stage !== "here";

  const send = async (data: { outsideUrl?: string; missingRule?: string; testQuestion?: string; adaptationNote?: string; shared?: { kind: "game" | "piece"; id: string } }, said: string) => {
    setBusy(true);
    try {
      await save({ data: { id, ...data } });
      await onDone();
      toast.success(said);
      return true;
    } catch (e) { toast.error(errorText(e)); return false; } finally { setBusy(false); }
  };
  const add = (kind: "game" | "piece", what: string) => send({ shared: { kind, id: what } }, "Added. Players can try it right in your post now.");
  const pickGame = async (g: GamePick) => {
    setPicking(null);
    const game = await findPlayable(g.id).catch(() => null);
    const [, kind, gameId] = /^(\w+):(.+)$/.exec(game?.id ?? "") ?? [];
    if (!kind || !gameId) { toast.error("That game isn't here anymore."); return; }
    if (kind !== "published") { toast.error(kind === "saved" ? "Only you have that game. Share it with everyone first, then add it here." : "Pick a game that players made."); return; }
    await add("game", gameId);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const said = { testQuestion: f.question, adaptationNote: f.note, ...(elsewhere ? { missingRule: f.missing, outsideUrl: f.url } : {}) };
    if (await send(said, "Saved")) setOpen(false);
  };
  return (
    <section aria-label="Your post" className="prism-panel space-y-3 rounded-xl border p-3">
      {elsewhere && !playable && (
        <div className="space-y-2">
          <p className="text-sm">Want players to try it right here? Build a small version, or just one piece of it, and add it as a demo.{featured ? "" : " It also keeps your post in the feed on Home for good."}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => setPicking("game")}><Swords /> Add a game</Button>
            <Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => setPicking("piece")}><Sparkles /> Add a piece</Button>
          </div>
        </div>
      )}
      <Button variant="ghost" className="-ml-2 min-h-11" aria-expanded={open} onClick={() => { setF(from); setOpen(!open); }}><Pencil /> {elsewhere ? "Change the link and details" : "Ask for testers"}</Button>
      {open && (
        <form onSubmit={submit} className="space-y-3">
          {elsewhere && <OutsideField value={f.url} onChange={(url) => setF({ ...f, url })} />}
          <Field id="ask-testers" label="Your question for testers" max={200} value={f.question} onChange={(question) => setF({ ...f, question })} />
          {elsewhere && playable && <Field id="differs" label="What's different in the version here?" max={300} value={f.note} onChange={(note) => setF({ ...f, note })} />}
          {elsewhere && <Field id="needs" label="What would Prism Chess need for this?" max={140} value={f.missing} onChange={(missing) => setF({ ...f, missing })} />}
          <Button type="submit" disabled={busy}>Save</Button>
        </form>
      )}
      {picking === "game" && <GamePicker chosen="" onPick={(g) => void pickGame(g)} onClose={() => setPicking(null)} />}
      {picking === "piece" && <PiecePicker onPick={(card) => { setPicking(null); void add("piece", card.post.id); }} onClose={() => setPicking(null)} />}
    </section>
  );
}

const Field = ({ id, label, max, value, onChange }: { id: string; label: string; max: number; value: string; onChange: (v: string) => void }) => (
  <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} /></div>
);
