import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/shell/AppShell";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Textarea } from "@/components/ui/textarea";
import { npcOf } from "@/lib/npcs";
import { answerNpcQuestion, askPerson, readNpcAnswer, type NpcAnswer } from "@/lib/npcs.functions";
import { when } from "@/lib/when";

export const Route = createFileRoute("/_authenticated/answers/$id")({
  head: () => ({ meta: [{ title: "Your answer · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: AnswerPage,
});

/** What an NPC answered to a request or a support message, with a way to a person. */
function AnswerPage() {
  const { id } = Route.useParams();
  const [it, setIt] = useState<NpcAnswer | null | undefined>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { readNpcAnswer({ data: { id } }).then(setIt).catch(() => setIt(null)); }, [id]);

  if (it === undefined) return <AppShell title="Your answer" back="/more"><p role="status" className="py-24 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;
  if (!it) {
    return (
      <AppShell title="Your answer" back="/more">
        <EmptyState art="lost" title="There's no answer here" line="It may have been for another account.">
          <Button asChild variant="outline"><Link to="/help">Contact support</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }
  const npc = npcOf(it.npc);
  const person = async () => {
    setBusy(true);
    try {
      await askPerson({ data: { id } });
      setIt({ ...it, person: true });
    } catch {
      toast.error("That didn't work. Try again.");
    }
    setBusy(false);
  };
  return (
    <AppShell title="Your answer" back="/more">
      <div className="space-y-4 py-2">
        <section className="space-y-1 px-1">
          <h2 className="text-xs font-medium text-muted-foreground">You wrote</h2>
          <p className="whitespace-pre-wrap text-sm text-foreground/85 [overflow-wrap:anywhere]">{it.asked}</p>
        </section>
        <article className="prism-panel space-y-3 rounded-xl border p-4">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted"><AvatarFace avatar={npc.avatar} name={npc.name} /></span>
            <Link to="/u/$username" params={{ username: npc.username }} className="truncate text-sm font-semibold hover:underline">{npc.name}</Link>
            <NpcTag />
            <time dateTime={it.at} className="shrink-0 text-xs text-muted-foreground">{when(it.at)}</time>
          </div>
          <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{it.body}</p>
        </article>
        {it.options && !it.person && <Question id={id} options={it.options} picked={it.picked} name={npc.name} onSaid={(picked) => setIt({ ...it, picked })} />}
        {it.person
          ? <p role="status" className="px-1 text-sm text-muted-foreground">A person will read this and answer you.</p>
          : <Button variant="outline" disabled={busy} onClick={person}>Ask a person</Button>}
      </div>
    </AppShell>
  );
}

/** The answers to a question about their request: one tap, or their own words. */
function Question({ id, options, picked, name, onSaid }: { id: string; options: string[]; picked: string | null; name: string; onSaid: (picked: string) => void }) {
  const [own, setOwn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (picked) return <p role="status" className="px-1 text-sm">You said: <span className="font-medium [overflow-wrap:anywhere]">{picked}</span>. {name} takes another look and writes to you.</p>;
  const say = async (answer: string) => {
    setBusy(true);
    try {
      const { ok } = await answerNpcQuestion({ data: { id, answer } });
      if (ok) onSaid(answer);
      else toast("Somebody answered this one already. Look in your messages.");
    } catch {
      toast.error("That didn't work. Try again.");
    }
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      {options.map((o) => <Button key={o} variant="outline" disabled={busy} onClick={() => void say(o)} className="h-auto min-h-11 w-full justify-start whitespace-normal py-2.5 text-left">{o}</Button>)}
      {own === null
        ? <Button variant="outline" disabled={busy} onClick={() => setOwn("")} className="h-auto min-h-11 w-full justify-start py-2.5 text-left">Something else</Button>
        : (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (own.trim()) void say(own.trim()); }}>
            <Textarea autoFocus aria-label="Your answer" placeholder="What should it do?" rows={3} maxLength={200} value={own} onChange={(e) => setOwn(e.target.value)} />
            <Button type="submit" disabled={busy || !own.trim()}>Send</Button>
          </form>
        )}
    </div>
  );
}
