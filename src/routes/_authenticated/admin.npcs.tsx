import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, MessageCircle } from "@/components/icons";
import { About, Answers, clock, Face, Held, Liked, problem, Waiting } from "@/components/admin/NpcDrafts";
import { TalkAbout } from "@/components/npcs/NpcChat";
import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import { FIRST_CHECKED, npcOf } from "@/lib/npcs";
import { holdNpc, readNpcDesk, switchNpc, type NpcDesk, type NpcLine } from "@/lib/npcs.functions";
import { markLinkRead } from "@/lib/notifications.functions";
import { when } from "@/lib/when";

export const Route = createFileRoute("/_authenticated/admin/npcs")({
  head: () => ({ meta: [{ title: "NPCs · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: NpcsPage,
});

const LIST_STATE = { asked: "Asked for", building: "Being built", live: "Built", no_fit: "Doesn't fit" } as const;

function NpcsPage() {
  const [desk, setDesk] = useState<NpcDesk | null | undefined>();
  const load = useCallback(() => readNpcDesk().then(setDesk).catch(() => setDesk((d) => d ?? null)), []);
  useEffect(() => {
    void load();
    markLinkRead({ data: { link: "/admin/npcs" } }).catch(() => {});
  }, [load]);

  if (desk === undefined) return <AdminShell title="NPCs" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AdminShell>;
  if (!desk) return <AdminShell title="NPCs" back="/more"><p className="py-10 text-center text-sm">This page is for admins.</p></AdminShell>;
  return (
    <AdminShell title="NPCs" back="/more">
      <div className="space-y-8 py-2">
        <ul className="space-y-2">{desk.npcs.map((n) => <Who key={n.key} who={n} onChange={load} />)}</ul>
        <section aria-labelledby="waiting">
          <h2 id="waiting" className="title-section mb-1">Waiting for you</h2>
          <p className="mb-3 text-sm text-muted-foreground">They learn from what you tell them, change or throw away.</p>
          {desk.waiting.length
            ? <ul className="space-y-3">{desk.waiting.map((l) => <li key={l.id}><Waiting line={l} onDone={load} /></li>)}</ul>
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
    </AdminShell>
  );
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
      <Link to="/admin/npcs/$key" params={{ key: who.key }} hash="chat" aria-label={`Chat with ${n.name}`} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><MessageCircle className="h-5 w-5" aria-hidden /></Link>
      <label htmlFor={id} className="-m-2 flex min-h-11 min-w-11 cursor-pointer items-center justify-center p-2"><Switch id={id} checked={who.on} disabled={busy} onCheckedChange={(v) => void flip(v)} aria-label={`${n.name} is on duty`} /></label>
    </li>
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
        {line.body && <TalkAbout npc={line.npc} id={line.id} onChange={onDone} />}
        {line.status === "ready" && <Button variant="outline" onClick={hold}>Hold it back</Button>}
      </div>
    </details>
  );
}
