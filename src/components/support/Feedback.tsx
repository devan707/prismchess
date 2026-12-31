import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { TagWork, tagsFor, type Tagged } from "@/components/support/TagWork";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForumViewer } from "@/lib/forum-viewer";
import { answerGoes, deviceCanKeep, keepSupportKey } from "@/lib/support-device";
import { errorText } from "@/lib/support-words";
import { FEEDBACK, sendSupportMessage } from "@/lib/support.functions";

/** One box for whatever a player wants to tell us, with or without an account. It arrives where the
 *  support messages do, and is answered the same way. */
export function Feedback({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">{open && <Box onClose={onClose} />}</DialogContent>
    </Dialog>
  );
}

function Box({ onClose }: { onClose: () => void }) {
  const send = useServerFn(sendSupportMessage);
  const viewer = useForumViewer(), hasAccount = viewer === "player" || viewer === "setup";
  const openedAt = useRef(Date.now());
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [tagged, setTagged] = useState<Tagged>({});
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const { key } = await send({ data: { topic: FEEDBACK.value, message, replyEmail: email, website, tags: await tagsFor(tagged), keep: !hasAccount && deviceCanKeep(), openMs: Date.now() - openedAt.current } });
      setAnswer(answerGoes(hasAccount, !hasAccount && !!key && keepSupportKey(key), !!email.trim()));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  if (answer !== null) return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display">Thank you!</DialogTitle>
        <DialogDescription>A person reads every one. {answer}</DialogDescription>
      </DialogHeader>
      <Button className="h-11" onClick={onClose}>Done</Button>
    </>
  );
  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-display">Give feedback</DialogTitle>
        <DialogDescription>On Prism Chess, the Wizard, or anything else.</DialogDescription>
      </DialogHeader>
      <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} required minLength={5} maxLength={3000} aria-label="Your feedback" placeholder="What do you like? What's missing?" />
      <TagWork value={tagged} onChange={setTagged} hasAccount={hasAccount} />
      {viewer && !hasAccount && (
        <div className="space-y-1.5">
          <Label htmlFor="feedback-email">Email, if you&rsquo;d like an answer (optional)</Label>
          <Input id="feedback-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" aria-describedby="feedback-email-hint" />
          <p id="feedback-email-hint" className="text-xs text-muted-foreground">If you&rsquo;re under 13, leave it empty.</p>
        </div>
      )}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="feedback-website">Leave this empty</label>
        <input id="feedback-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full" disabled={sending}>{sending ? "Sending" : "Send"}</Button>
    </form>
  );
}
