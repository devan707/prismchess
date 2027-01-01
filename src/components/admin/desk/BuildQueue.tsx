import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { agentPrompt, builtLine, SIZE_SAYS, type DeskAsk } from "@/lib/desk";
import { approveForBuild, finishRequest, finishSupport } from "@/lib/desk.functions";
import { adminAnswerSupport, adminSetSupportStatus } from "@/lib/support.functions";
import { TheirWords } from "./AskCard";
import { PromptButtons } from "./PromptButtons";

export interface QueueItem { ask: DeskAsk; /** An answer can get to this person in the game. */ reachable: boolean }

/** What's approved: hand it to an agent, and tell the players once it's published. */
export function BuildQueue({ items, onChange }: { items: QueueItem[]; onChange: () => Promise<unknown> }) {
  // Everything is in, until one is taken out.
  const [out, setOut] = useState<string[]>([]);
  const chosen = items.filter((i) => !out.includes(i.ask.id)).map((i) => i.ask);
  if (!items.length) return <p className="text-sm text-muted-foreground">Nothing yet. What you approve collects here, with one prompt for all of it.</p>;
  return (
    <div className="space-y-3">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
        <li>Copy the prompt and paste it into Lovable, Claude or ChatGPT.</li>
        <li>Check what it made, and publish.</li>
        <li>Tap It&rsquo;s live. The player hears about it at once.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <PromptButtons primary disabled={!chosen.length} label={`Copy the prompt for ${chosen.length === items.length && items.length > 1 ? `all ${items.length}` : chosen.length}`} text={() => agentPrompt(chosen, "build")} />
      </div>
      <ul className="space-y-3">{items.map((i) => (
        <li key={i.ask.id}><Item item={i} onChange={onChange} on={!out.includes(i.ask.id)} onPick={(on) => setOut((o) => (on ? o.filter((x) => x !== i.ask.id) : [...o, i.ask.id]))} /></li>
      ))}</ul>
    </div>
  );
}

function Item({ item: { ask: a, reachable }, on, onPick, onChange }: { item: QueueItem; on: boolean; onPick: (on: boolean) => void; onChange: () => Promise<unknown> }) {
  const approve = useServerFn(approveForBuild), finish = useServerFn(finishRequest), supportDone = useServerFn(finishSupport), answer = useServerFn(adminAnswerSupport), close = useServerFn(adminSetSupportStatus);
  const [open, setOpen] = useState<"built" | "note" | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const title = a.note?.wants ?? a.asked, id = `build-${a.id}`;
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await work(); toast.success(done); setOpen(null); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await onChange();
    setBusy(false);
  };
  const built = async () => {
    if (a.kind === "request") { await finish({ data: { id: a.id, built: true, message: text } }); return; }
    if (reachable) await answer({ data: { id: a.id, body: text } });
    await supportDone({ data: { id: a.id } });
    await close({ data: { id: a.id, status: "closed" } });
  };
  const show = (what: "built" | "note") => { setOpen((o) => (o === what ? null : what)); setText(what === "built" ? builtLine(a.bug) : a.ownerNote ?? ""); };
  return (
    <article className="prism-panel space-y-3 rounded-xl border p-4">
      <div className="flex items-start gap-3">
        <Checkbox id={id} checked={on} onCheckedChange={(v) => onPick(v === true)} className="mt-0.5 h-5 w-5" />
        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer"><span className="line-clamp-4 text-sm font-medium [overflow-wrap:anywhere]">{title}</span>
          <span className="block text-xs text-muted-foreground">{a.note && `${SIZE_SAYS[a.note.size]}, `}{a.by ? `asked by ${a.by}` : "asked through support"}{a.also > 0 && ` and ${a.also} more`}</span></label>
      </div>
      {a.ownerNote && open !== "note" && <p className="text-sm [overflow-wrap:anywhere]"><span className="text-muted-foreground">Your note:</span> {a.ownerNote}</p>}
      <details><summary className="flex min-h-11 cursor-pointer items-center text-xs underline underline-offset-4">In their own words</summary><TheirWords ask={a} /></details>
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" variant="secondary" disabled={busy} aria-expanded={open === "built"} onClick={() => show("built")}>It&rsquo;s live</Button>
        <Button className="min-h-11" variant="outline" disabled={busy} aria-expanded={open === "note"} onClick={() => show("note")}>{a.ownerNote ? "Change your note" : "Add a note"}</Button>
        <Button className="min-h-11" variant="ghost" disabled={busy} onClick={() => void run(() => approve({ data: { kind: a.kind, id: a.id, on: false } }), "Off the list")}>Take it off</Button>
      </div>
      {open === "note" && (
        <div className="space-y-2 rounded-lg border p-3">
          <Textarea autoFocus aria-label="Your note for whoever builds it" placeholder="Anything whoever builds it should know" rows={2} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} />
          <Button className="min-h-11" disabled={busy} onClick={() => void run(() => approve({ data: { kind: a.kind, id: a.id, on: true, note: text } }), "Note kept")}>Keep it</Button>
        </div>
      )}
      {open === "built" && (
        <div className="space-y-2 rounded-lg border p-3">
          {a.kind === "request" || reachable
            ? <><p className="text-sm text-muted-foreground">Only once it&rsquo;s published. {a.kind === "request" ? "The Blacksmith tells everyone who asked:" : "They get this as your answer:"}</p>
              <Textarea autoFocus dir="auto" aria-label="What the player reads" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></>
            : <p className="text-sm text-muted-foreground">An answer can&rsquo;t reach this person in the game, so this only closes it.</p>}
          <Button className="min-h-11" disabled={busy || !text.trim()} onClick={() => void run(built, reachable || a.kind === "request" ? "They've been told" : "Done")}>{a.kind === "request" || reachable ? "Tell them" : "Close it"}</Button>
        </div>
      )}
    </article>
  );
}
