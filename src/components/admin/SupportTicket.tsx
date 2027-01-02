import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Suspense, lazy, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { adminAnswerSupport, adminSetSupportStatus, topicLabel, type adminListSupportMessages } from "@/lib/support.functions";
import { placeOf } from "@/lib/support-inbox";
import { AssignNpc } from "@/components/admin/AssignNpc";
import { MessageTranslation, ReplyTranslation } from "@/components/admin/MessageTranslation";

const SupportAbout = lazy(() => import("@/components/admin/SupportAbout").then((m) => ({ default: m.SupportAbout })));

export type SupportMessage = Awaited<ReturnType<typeof adminListSupportMessages>>[number];

const day = (at: string) => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Whether an answer can get to this person, in plain words. */
export function reachLine(m: Pick<SupportMessage, "reach" | "reply_until" | "reply_email" | "username">): string {
  const mail = m.reply_email ? " They left an email, so you can still answer there." : "";
  switch (m.reach) {
    case "account": return `Your answer goes to ${m.username ? `@${m.username}` : "them"} as a message in the game.`;
    case "device": return `Your answer shows when they open the game on the device they wrote from, until ${day(m.reply_until!)}.`;
    case "expired": return `Too late for the game: their device could show an answer until ${day(m.reply_until!)}.${mail}`;
    case "none": return m.reply_email
      ? "An answer can only reach them by email."
      : "An answer can't reach this person. They have no account, left no email, and their device isn't set to show one.";
  }
}

/** Opens your own mail app, for someone the game can't reach. */
const mailTo = (m: SupportMessage, answer = "") =>
  `mailto:${m.reply_email}?subject=${encodeURIComponent("Your message to Prism Chess")}&body=${encodeURIComponent(`${answer}\n\nYou wrote:\n${m.message}`)}`;

export function SupportTicket({ message: m, onChange }: { message: SupportMessage; onChange: () => void }) {
  const answer = useServerFn(adminAnswerSupport);
  const setStatus = useServerFn(adminSetSupportStatus);
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inGame = m.reach === "account" || m.reach === "device";
  const latest = m.answers.at(-1);
  const place = placeOf(m);

  const run = async (work: () => Promise<{ ok: true; emailed?: string }>, done?: string) => {
    setBusy(true);
    try {
      const { emailed } = await work();
      if (emailed === "failed") toast.warning("They have it in the game, but the email didn't go out.");
      else if (done) toast.success(done);
      setText(null);
      onChange();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="prism-panel space-y-2 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{topicLabel(m.topic)}</span>
        <span className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString()}</span>
      </div>
      <p dir="auto" className="whitespace-pre-wrap break-words">{m.message}</p>
      <MessageTranslation source={{ kind: "support", id: m.id }} original={m.message} />
      {m.tagged && <Suspense fallback={null}><SupportAbout id={m.id} /></Suspense>}
      <p className="text-xs text-muted-foreground">
        {m.username ? <Link to="/u/$username" params={{ username: m.username }} className="underline">@{m.username}</Link> : "Not signed in"}
        {" · "}
        {m.reply_email ? <a href={`mailto:${m.reply_email}`} className="underline">{m.reply_email}</a> : "No email left"}
      </p>
      {m.forum_topic && (
        <p className="text-xs text-muted-foreground">
          Also in the forum:{" "}
          <Link to="/forum/$topicId" params={{ topicId: m.forum_topic.id }} className="break-words text-foreground underline">{m.forum_topic.title}</Link>
          {" · "}
          {m.forum_topic.reply_count === 1 ? "1 reply" : `${m.forum_topic.reply_count} replies`}
        </p>
      )}
      {place === "needs" && m.wrote_back_at && (
        <p className="rounded-lg border border-primary/40 bg-primary/5 px-3 py-2">
          They wrote back on {day(m.wrote_back_at)}.{" "}
          {m.thread && <Link to="/messages/$threadId" params={{ threadId: m.thread }} className="font-medium underline">Open the conversation</Link>}
        </p>
      )}

      {m.answers.map((a) => (
        <div key={a.id} className="border-l-2 border-primary/60 pl-3">
          <p className="whitespace-pre-wrap break-words">{a.body}</p>
          <p className="text-xs text-muted-foreground">
            You, {day(a.created_at)}
            {" · "}
            {a.via === "account" ? "Sent as a message in the game" : a.seen_at ? `Opened ${day(a.seen_at)}` : "Not opened yet"}
          </p>
        </div>
      ))}

      <p className="text-xs text-muted-foreground">{reachLine(m)}</p>
      {inGame && latest && m.reply_email && (
        <p className="text-xs text-muted-foreground">
          They also left an email, and answers go there too. If one didn't go out,{" "}
          <a href={mailTo(m, latest.body)} className="text-foreground underline">email it yourself</a>.
        </p>
      )}

      {text !== null ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => answer({ data: { id: m.id, body: text } }), "Answer sent");
          }}
        >
          <Textarea autoFocus dir="auto" aria-label="Your answer" rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <ReplyTranslation source={{ kind: "support", id: m.id }} draft={text} onChange={setText} disabled={busy} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className="min-h-11" disabled={busy || !text.trim()}>{busy ? "Sending…" : "Send answer"}</Button>
            <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => setText(null)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {m.forum_topic && m.status === "open" && (
            <Button asChild size="sm"><Link to="/forum/$topicId" params={{ topicId: m.forum_topic.id }} hash="replies">Answer in the forum</Link></Button>
          )}
          {inGame
            ? <Button size="sm" variant={m.forum_topic ? "outline" : "default"} onClick={() => setText("")}>{m.forum_topic ? "Reply in private" : latest ? "Reply again" : "Reply"}</Button>
            : m.reply_email && <Button asChild size="sm"><a href={mailTo(m)}>Reply by email</a></Button>}
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void run(() => setStatus({ data: { id: m.id, status: m.status === "open" ? "closed" : "open" } }))}
          >
            {m.status === "open" ? "Already done" : "Reopen"}
          </Button>
        </div>
      )}
      {m.forum_topic ? null : m.reach === "account" && m.status === "open" && m.answers.length === 0 ? (
        <AssignNpc kind="support" id={m.id} onSent={onChange} />
      ) : m.reach === "account" ? (
        <p className="text-xs text-muted-foreground">
          {m.status !== "open"
            ? "This ticket is closed, so it can't be assigned to an NPC. You can still type a reply."
            : "This ticket already has an answer, so it can't be assigned to an NPC. You can still type a reply."}
        </p>
      ) : null}
    </li>
  );
}
