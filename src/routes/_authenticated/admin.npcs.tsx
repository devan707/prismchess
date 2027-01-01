import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Heart } from "@/components/icons";
import { HE_IS, whatWentWrong } from "@/components/npcs/words";
import { Checkbox } from "@/components/ui/checkbox";
import { addNpcRule } from "@/lib/npc-teach.functions";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { AppShell } from "@/components/shell/AppShell";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { NpcPost } from "@/lib/npc-voice";
import { FIRST_CHECKED, npcOf, type NpcKey } from "@/lib/npcs";
import { decideNpc, holdNpc, noteNpc, putBackGateHold, readNpcDesk, retryNpc, switchNpc, type GateLine, type NpcDesk, type NpcLine } from "@/lib/npcs.functions";
import { markLinkRead } from "@/lib/notifications.functions";
import { when } from "@/lib/when";

export const Route = createFileRoute("/_authenticated/admin/npcs")({
  head: () => ({ meta: [{ title: "NPCs · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: NpcsPage,
});

const WHERE: Record<NpcPost, string> = {
  update: "A new topic in Updates",
  message: "To a private message",
  topic: "In the forum", reply: "In the forum, to an answer", game: "Under a game", comment: "Under a game, to an answer", request: "To a request", support: "To a support message",
};
const LIST_STATE = { asked: "Asked for", building: "Being built", live: "Built", no_fit: "Doesn't fit" } as const;
const problem = (e: unknown) => toast.error(whatWentWrong(e));
const clock = (at: string) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

function NpcsPage() {
  const [desk, setDesk] = useState<NpcDesk | null | undefined>();
  const load = useCallback(() => readNpcDesk().then(setDesk).catch(() => setDesk((d) => d ?? null)), []);
  useEffect(() => {
    void load();
    markLinkRead({ data: { link: "/admin/npcs" } }).catch(() => {});
  }, [load]);

  if (desk === undefined) return <AppShell title="NPCs" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;
  if (!desk) return <AppShell title="NPCs" back="/more"><p className="py-10 text-center text-sm">This page is for admins.</p></AppShell>;
  return (
    <AppShell title="NPCs" back="/more">
      <div className="space-y-8 py-2">
        <ul className="space-y-2">{desk.npcs.map((n) => <Who key={n.key} who={n} onChange={load} />)}</ul>
        <section aria-labelledby="waiting">
          <h2 id="waiting" className="title-section mb-1">Waiting for you</h2>
          <p className="mb-3 text-sm text-muted-foreground">{desk.waiting.some((l) => l.npc === "gatekeeper") ? "They learn" : "He learns"} from what you change or throw away.</p>
          {desk.waiting.length
            ? <ul className="space-y-3">{desk.waiting.map((l) => <li key={`${l.id}:${l.body}`}><Waiting line={l} onDone={load} /></li>)}</ul>
            : <EmptyState art="games" title="Nothing to check" line={desk.npcs.some((n) => n.on) ? "You get a notice when one of them wants to say something." : "They're all off duty."} />}
        </section>
        <section aria-labelledby="gate">
          <h2 id="gate" className="title-section mb-3">Hidden by the Gatekeeper</h2>
          {desk.gate.some((g) => g.held)
            ? <ul className="space-y-2">{desk.gate.filter((g) => g.held).map((g) => <li key={g.id}><Held line={g} onDone={load} /></li>)}</ul>
            : <p className="text-sm text-muted-foreground">Nothing is hidden. A piece or game with a fault is hidden until its maker fixes it, and shows again by itself.</p>}
          {desk.gate.some((g) => !g.held) && (
            <>
              <h3 className="mb-2 mt-5 text-sm font-semibold">Its last notes to makers</h3>
              <ul className="space-y-2">{desk.gate.filter((g) => !g.held).map((g) => <li key={g.id}><Held line={g} onDone={load} /></li>)}</ul>
            </>
          )}
        </section>
        <section aria-labelledby="list">
          <h2 id="list" className="title-section mb-1">Asked for, not built yet</h2>
          <p className="mb-3 text-sm text-muted-foreground">Only you see this list. The Blacksmith told each player it's being looked at, and writes again when there's news.</p>
          {desk.list.length
            ? <ul className="space-y-2">{desk.list.map((l) => (
                <li key={l.id} className="prism-panel space-y-1 rounded-xl border p-3 text-sm">
                  <p className="text-xs text-muted-foreground">{LIST_STATE[l.state]}{l.unclear && ", unclear"}{l.piece && `, for ${l.piece}`}{l.by && `, by ${l.by}`}, {when(l.at)}</p>
                  <p className="[overflow-wrap:anywhere]">{l.asked}</p>
                  {l.talk.map((t, i) => <p key={i} className="text-xs [overflow-wrap:anywhere]"><span className="text-muted-foreground">{t.q}</span> {t.a}</p>)}
                  {l.missing && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">What they want: {l.missing}</p>}
                </li>
              ))}</ul>
            : <p className="text-sm text-muted-foreground">Nothing on the list.</p>}
        </section>
        {desk.rest.length > 0 && (
          <section aria-labelledby="before">
            <h2 id="before" className="title-section mb-3">Before</h2>
            <ul className="space-y-2">{desk.rest.map((l) => <li key={l.id}><Before line={l} onDone={load} /></li>)}</ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function Face({ npc, small }: { npc: NpcKey; small?: boolean }) {
  return <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted ${small ? "h-8 w-8" : "h-11 w-11"}`}><AvatarFace npc={npc} /></span>;
}

function Who({ who, onChange }: { who: NpcDesk["npcs"][number]; onChange: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const n = npcOf(who.key), id = `duty-${who.key}`;
  const flip = async (on: boolean) => {
    setBusy(true);
    await switchNpc({ data: { key: who.key, on } }).catch(problem);
    await onChange();
    setBusy(false);
  };
  return (
    <li className="prism-panel flex items-center gap-3 rounded-xl border p-3">
      <Link to="/admin/npcs/$key" params={{ key: who.key }} aria-label={`${n.name}: personality and rules`} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Face npc={who.key} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{n.name}</span>
        <span className="block text-xs text-muted-foreground">{n.job}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{who.key === "gatekeeper" ? "Goes by fixed rules, so nothing waits for you" : who.checked < FIRST_CHECKED ? `${who.checked} of the first ${FIRST_CHECKED} okayed` : "Posts without asking you"}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
      <label htmlFor={id} className="-m-2 flex min-h-11 min-w-11 cursor-pointer items-center justify-center p-2"><Switch id={id} checked={who.on} disabled={busy} onCheckedChange={(v) => void flip(v)} aria-label={`${n.name} is on duty`} /></label>
    </li>
  );
}

/** Something the Gatekeeper hides, with its reason, or a note it sent. The staff can overrule a hold. */
function Held({ line, onDone }: { line: GateLine; onDone: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const back = async () => {
    setBusy(true);
    await putBackGateHold({ data: { id: line.id } }).then(() => toast.success("It shows again, and the Gatekeeper leaves it alone")).catch(problem);
    await onDone();
    setBusy(false);
  };
  return (
    <article className="prism-panel space-y-1.5 rounded-xl border p-3 text-sm">
      <p className="text-xs text-muted-foreground">{line.what === "piece" ? "Piece" : "Game"}{line.by && `, by ${line.by}`}, {when(line.at)}</p>
      <p className="font-medium [overflow-wrap:anywhere]">{line.name}</p>
      <p className="[overflow-wrap:anywhere]">{line.says} <span className="text-muted-foreground">{line.fix}</span></p>
      <div className="flex flex-wrap items-center gap-x-4">
        {line.link && <a href={line.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-xs font-medium underline underline-offset-2">Open it</a>}
        {line.held && <Button variant="outline" disabled={busy} onClick={back}>Put it back</Button>}
      </div>
    </article>
  );
}

/** What the player wrote, with a way to it. */
function About({ line }: { line: NpcLine }) {
  const a = line.about;
  if (!a) return <p className="text-sm italic text-muted-foreground">What it answers is gone.</p>;
  return (
    <div className="border-l-2 pl-3 text-sm">
      <p className="text-xs text-muted-foreground">{WHERE[line.kind]}{a.by && `, ${a.by}`}</p>
      {a.title && <p className="font-medium [overflow-wrap:anywhere]">{a.title}</p>}
      {a.text && <p className="line-clamp-5 whitespace-pre-wrap text-foreground/85 [overflow-wrap:anywhere]">{a.text}</p>}
      {a.link && <a href={a.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-xs font-medium underline underline-offset-2">Open it</a>}
    </div>
  );
}

/** The answers a player can tap under a question, and the one they gave. */
const Answers = ({ line }: { line: NpcLine }) => (
  <div className="text-xs text-muted-foreground">
    <p>Answers to tap: {[...(line.options ?? []), "Something else"].join(" / ")}</p>
    {line.picked && <p className="mt-1 text-foreground">They said: {line.picked}</p>}
  </div>
);

const Liked = () => <p className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><Heart className="h-3.5 w-3.5 fill-current text-heart" aria-hidden /> Played it and liked it</p>;

function Waiting({ line, onDone }: { line: NpcLine; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState(line.body);
  const [note, setNote] = useState("");
  const [remember, setRemember] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const n = npcOf(line.npc), noteId = `note-${line.id}`, keepId = `keep-${line.id}`;
  const keepRule = async () => {
    if (!remember || note.trim().length < 2) return;
    await addNpcRule({ data: { key: line.npc, body: note } });
    setRemember(false);
    toast.success("Kept as a rule");
  };
  const again = async () => {
    setBusy(true);
    setRetryError(null);
    try {
      await keepRule();
      const { ideas } = await retryNpc({ data: { id: line.id, note, from: text.trim() || undefined } });
      toast.success(ideas.length > 1 ? `Here are ${ideas.length} new ones. Tap the one you like` : "Here's another try");
      await onDone();
    } catch (e) { setRetryError(`No new line passed, so the old one stays. ${whatWentWrong(e)}`); }
    setBusy(false);
  };
  const decide = async (post: boolean) => {
    setBusy(true);
    try {
      await keepRule();
      const { out } = await decideNpc({ data: { id: line.id, body: text, post, note: note.trim() || undefined } });
      toast.success(out ? `It goes out around ${clock(out)}` : "Thrown away");
      await onDone();
    } catch (e) { problem(e); }
    setBusy(false);
  };
  // A fixed question or an update isn't written by the AI, so it has no second try.
  const rewrites = !line.options && line.kind !== "update";
  return (
    <article className="prism-panel space-y-3 rounded-xl border p-3">
      <About line={line} />
      <div className="flex items-center gap-2"><Face npc={line.npc} small /><span className="text-sm font-semibold">{n.name}</span><NpcTag /></div>
      {line.ideas.length > 1 && (
        <div role="group" aria-label={`New lines from ${n.name}`} className="space-y-2">
          {line.ideas.map((idea) => (
            <button key={idea} type="button" aria-pressed={text === idea} disabled={busy} onClick={() => setText(idea)}
              className={`block min-h-11 w-full rounded-lg border p-3 text-left text-sm [overflow-wrap:anywhere] ${text === idea ? "border-foreground bg-muted font-medium" : "border-border"}`}>{idea}</button>
          ))}
          <p className="text-xs text-muted-foreground">Tap one. You can change its words below.</p>
        </div>
      )}
      <Textarea aria-label={`What ${n.name} says`} rows={Math.max(3, Math.ceil(line.body.length / 32) + 1)} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      {line.options && <Answers line={line} />}
      {line.liked && <Liked />}
      {line.why && <p className="text-xs text-muted-foreground">Why: {line.why}</p>}
      {line.note && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">You said: {line.note}</p>}
      {!noteOpen ? <Button variant="ghost" className="-ml-4 text-muted-foreground" aria-expanded={false} onClick={() => setNoteOpen(true)}>Tell {HE_IS[line.npc].him} what's off</Button> : <form className="space-y-1.5 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); if (rewrites && note.trim().length > 1) void again(); }}>
        <Label htmlFor={noteId}>Tell {HE_IS[line.npc].him} what's off</Label>
        <div className="flex gap-2">
          <Textarea id={noteId} autoFocus rows={2} className="min-h-11 min-w-0 flex-1 [field-sizing:content]" maxLength={300} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} placeholder="The second sentence isn't true" />
          {rewrites && <Button type="submit" variant="outline" className="h-11" disabled={busy || note.trim().length < 2}>{busy ? "Writing…" : "Try again"}</Button>}
        </div>
        <label htmlFor={keepId} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <Checkbox id={keepId} checked={remember} disabled={busy} onCheckedChange={(v) => setRemember(v === true)} /> Remember this for next time
        </label>
        <p className="text-xs text-muted-foreground">It counts for everything written after this too.</p>
      </form>}
      {retryError && <p role="alert" className="text-sm [overflow-wrap:anywhere]">{retryError}</p>}
      <div className="flex gap-2">
        <Button disabled={busy || !text.trim()} onClick={() => decide(true)}>{[line.body, ...line.ideas].includes(text.trim()) ? "Post it" : "Post your version"}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => decide(false)}>Throw it away</Button>
      </div>
    </article>
  );
}

/** For one that's decided already: what to do differently from now on. */
function Remember({ line, onDone }: { line: NpcLine; onDone: () => Promise<unknown> }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await noteNpc({ data: { id: line.id, note } });
      toast.success(`${npcOf(line.npc).name} will remember that`);
      setNote("");
      await onDone();
    } catch (err) { problem(err); }
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="flex gap-2">
      <Input aria-label="What to do differently next time" className="h-11 min-w-0 flex-1" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Next time, do this differently" />
      <Button type="submit" variant="outline" className="h-11" disabled={busy || note.trim().length < 2}>Save</Button>
    </form>
  );
}

const SAYS: Record<Exclude<NpcLine["status"], "waiting">, string> = { ready: "Goes out", posted: "Out since", dropped: "You threw it away", left: "Left it alone" };

function Before({ line, onDone }: { line: NpcLine; onDone: () => Promise<unknown> }) {
  if (line.status === "waiting") return null;
  const hold = () => holdNpc({ data: { id: line.id } }).then(onDone).catch(problem);
  return (
    <details className="prism-panel rounded-xl border px-3 text-sm">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 py-2">
        <Face npc={line.npc} small />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{line.body || line.about?.title || line.about?.text || "Gone"}</span>
          <span className="block text-xs text-muted-foreground">
            {SAYS[line.status]}{line.out && line.status === "ready" ? ` around ${clock(line.out)}` : line.out && line.status === "posted" ? ` ${when(line.out)}` : ""}{line.asked && ". They asked for a person"}
          </span>
        </span>
      </summary>
      <div className="space-y-2 pb-3">
        <About line={line} />
        {line.options && <Answers line={line} />}
        {line.liked && <Liked />}
        {line.why && <p className="text-xs text-muted-foreground">Why: {line.why}</p>}
        {line.note && <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">You said: {line.note}</p>}
        {line.body && line.kind !== "update" && <Remember line={line} onDone={onDone} />}
        {line.status === "ready" && <Button variant="outline" onClick={hold}>Hold it back</Button>}
      </div>
    </details>
  );
}
