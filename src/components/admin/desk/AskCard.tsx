import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AssignNpc } from "@/components/admin/AssignNpc";
import { MessageTranslation, ReplyTranslation } from "@/components/admin/MessageTranslation";
import { Check, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adminResolveAbilityRequest } from "@/lib/admin.functions";
import { agentPrompt, NO_FIT_LINE, type DeskAsk } from "@/lib/desk";
import { approveForBuild, finishRequest, setRequestAside } from "@/lib/desk.functions";
import { when } from "@/lib/when";
import { AskNote } from "./AskNote";
import { PromptButtons } from "./PromptButtons";

type Open = "reply" | "no_fit" | null;

/** The player's own words, and what they said when somebody asked. */
export function TheirWords({ ask: a }: { ask: DeskAsk }) {
  return (
    <div className="space-y-2 border-l-2 pl-3 text-sm">
      <p dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{a.asked}</p>
      {a.talk.map((t, i) => <p key={i} className="text-xs [overflow-wrap:anywhere]"><span className="text-muted-foreground">{t.q}</span> {t.a}</p>)}
      {a.lastReply && <details><summary className="flex min-h-11 cursor-pointer items-center text-xs underline underline-offset-4">What was written to them</summary><p className="whitespace-pre-wrap text-xs text-muted-foreground [overflow-wrap:anywhere]">{a.lastReply}</p></details>}
      {a.wroteBack && <p dir="auto" className="whitespace-pre-wrap rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 [overflow-wrap:anywhere]">They wrote back: {a.wroteBack}</p>}
      {a.pieceNow && <details><summary className="flex min-h-11 cursor-pointer items-center text-xs underline underline-offset-4">What {a.piece ?? "the piece"} does now</summary><p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{a.pieceNow}</p></details>}
    </div>
  );
}

/** One thing a player asked for: what it comes down to, and everything to do about it. */
export function AskCard({ ask: a, summing, onSumUp, onChange }: { ask: DeskAsk; summing: boolean; onSumUp: () => void; onChange: () => Promise<unknown> }) {
  const approve = useServerFn(approveForBuild), finish = useServerFn(finishRequest), reply = useServerFn(adminResolveAbilityRequest), aside = useServerFn(setRequestAside);
  const [open, setOpen] = useState<Open>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const show = (what: Open) => { setOpen((o) => (o === what ? null : what)); setText(what === "no_fit" ? NO_FIT_LINE : what === "reply" && a.note?.fit === "unclear" ? a.note.advice : ""); };
  const run = async (work: () => Promise<{ emailed?: string | null } | unknown>, done: string) => {
    setBusy(true);
    try {
      const got = (await work()) as { emailed?: string | null } | undefined;
      if (got?.emailed === "failed") toast.warning("They have it in the game, but the email didn't go out."); else toast.success(done);
      setOpen(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await onChange();
    setBusy(false);
  };
  const putAside = async (how: "ignore" | "done") => {
    setBusy(true);
    try {
      const { was } = await aside({ data: { id: a.id, how } });
      const undo = () => void aside({ data: { id: a.id, was: was! } }).then(onChange).catch(() => toast.error("That didn't come back. Try again."));
      toast.success(how === "done" ? "Marked as already done" : "Ignored", { description: "The player wasn't told.", action: { label: "Undo", onClick: undo } });
    } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await onChange();
    setBusy(false);
  };
  const send = (status: "pending" | "answered") => void run(() => reply({ data: { requestId: a.id, status, adminNote: text } }), status === "pending" ? "Sent. It comes back here when they answer." : "Sent, and done");

  return (
    <article className="prism-panel space-y-3 rounded-xl border p-4" aria-label={`Request${a.by ? ` by ${a.by}` : ""}`}>
      <p className="text-xs text-muted-foreground">{a.bug ? "Something may be broken" : "Request"}{a.piece && `, for ${a.piece}`}{a.by && `, by ${a.by}`}, {when(a.at)}{a.also > 0 && `. ${a.also} more asked for the same`}</p>
      <AskNote note={a.note} busy={summing} onAgain={onSumUp} />
      <TheirWords ask={a} />
      <MessageTranslation source={{ kind: "request", id: a.id }} original={a.asked} />
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11" disabled={busy} onClick={() => void run(() => approve({ data: { kind: "request", id: a.id, on: true } }), "On the list to build")}>Approve to build</Button>
        <Button variant="outline" className="min-h-11" aria-expanded={open === "reply"} disabled={busy} onClick={() => show("reply")}>Reply</Button>
        <Button variant="outline" className="min-h-11" aria-expanded={open === "no_fit"} disabled={busy} onClick={() => show("no_fit")}>Doesn&rsquo;t fit</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => void putAside("done")}><Check /> Already done</Button>
        <Button variant="ghost" className="min-h-11" disabled={busy} onClick={() => void putAside("ignore")}><X /> Ignore</Button>
        <span className="text-xs text-muted-foreground">The player isn&rsquo;t told.</span>
      </div>
      {open && (
        <div className="space-y-2 rounded-lg border p-3">
          <Textarea autoFocus dir="auto" aria-label={open === "reply" ? "Your reply" : "What the player reads"} rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <ReplyTranslation source={{ kind: "request", id: a.id }} draft={text} onChange={setText} disabled={busy} />
          {open === "reply" ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" disabled={busy || !text.trim()} onClick={() => send("pending")}>Send and wait for them</Button>
                <Button variant="outline" className="min-h-11" disabled={busy || !text.trim()} onClick={() => send("answered")}>Send, and it&rsquo;s done</Button>
              </div>
              {a.place === "needs" && !a.lastReply && <AssignNpc kind="request" id={a.id} onSent={() => void onChange()} />}
            </>
          ) : (
            <Button className="min-h-11" disabled={busy || !text.trim()} onClick={() => void run(() => finish({ data: { id: a.id, built: false, message: text } }), "The Blacksmith told them")}>Let the Blacksmith tell them</Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t pt-3"><PromptButtons label="Copy a prompt to look into it" text={() => agentPrompt([a], "look")} /></div>
    </article>
  );
}
