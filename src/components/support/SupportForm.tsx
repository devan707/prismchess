import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ForumQuestion } from "@/components/support/ForumQuestion";
import { TagWork, tagsFor, type Tagged } from "@/components/support/TagWork";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { answerGoes, deviceCanKeep, keepSupportKey, saveSupportDraft, takeSupportDraft } from "@/lib/support-device";
import { SUPPORT_TOPICS, sendSupportMessage } from "@/lib/support.functions";
import { canGoPublic, errorText } from "@/lib/support-words";

type Topic = (typeof SUPPORT_TOPICS)[number]["value"];
interface Sent {
  id: string;
  /** Where an answer goes, in words. */
  answer: string;
  /** Worth asking if it may go in the forum too. */
  ask: boolean;
}

/** Reaches a person. Works with or without an account. */
export function SupportForm({ about }: { about?: Topic }) {
  const send = useServerFn(sendSupportMessage);
  const form = useRef<HTMLFormElement>(null);
  const thanks = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const viewer = useForumViewer();
  const hasAccount = viewer === "player" || viewer === "setup";
  const [canKeep, setCanKeep] = useState(true);
  const [topic, setTopic] = useState<Topic>(about ?? "bug");
  const [message, setMessage] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [tagged, setTagged] = useState<Tagged>({});
  const [website, setWebsite] = useState("");
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openedAt.current = Date.now();
    setCanKeep(deviceCanKeep());
    // They went to sign in halfway. Their words are still here.
    const left = takeSupportDraft();
    if (!left) return;
    openedAt.current -= 60_000;
    if (SUPPORT_TOPICS.some((t) => t.value === left.topic)) setTopic(left.topic as Topic);
    setMessage(left.message);
    setReplyEmail(left.replyEmail);
    setTagged(left.tagged ?? {});
    form.current?.scrollIntoView({ block: "start" });
  }, []);

  // The thanks is much shorter than the form, so without this it ends up above the screen.
  useEffect(() => {
    if (sent) thanks.current?.scrollIntoView({ block: "center" });
  }, [sent]);

  useEffect(() => {
    if (viewer !== "player") return;
    supabase.rpc("get_my_profile").then(({ data }) => {
      const p = data as { username?: string; display_name?: string | null } | null;
      if (p?.username) setMe({ name: p.display_name || p.username });
    });
  }, [viewer]);

  const signIn = (words: string) => (
    <Link
      to={joinPath(viewer) as never}
      search={{ redirect: "/help" } as never}
      onClick={() => saveSupportDraft({ topic, message, replyEmail, tagged })}
      className="font-medium underline underline-offset-2"
    >
      {words}
    </Link>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const { id, key } = await send({
        data: { topic, message, replyEmail, website, tags: topic === "account" ? undefined : await tagsFor(tagged), keep: canKeep && !hasAccount, openMs: Date.now() - openedAt.current },
      });
      const here = !hasAccount && !!key && keepSupportKey(key);
      const mail = !!replyEmail.trim();
      setSent({
        id,
        answer: answerGoes(hasAccount, here, mail),
        ask: viewer === "player" && canGoPublic(topic),
      });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const again = () => {
    setSent(null);
    setMessage("");
    setTagged({});
    openedAt.current = Date.now();
  };

  if (sent) {
    return (
      <div ref={thanks} className="space-y-3" role="status">
        <p>Thanks, we got your message. A person reads every one.</p>
        {sent.answer && <p>{sent.answer}</p>}
        {sent.ask && <ForumQuestion key={sent.id} id={sent.id} me={me} />}
        <Button variant="outline" onClick={again}>Send another</Button>
      </div>
    );
  }

  return (
    <form ref={form} onSubmit={submit} className="scroll-mt-20 space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="support-topic">What's it about?</Label>
        <NativeSelect
          id="support-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value as Topic)}
        >
          {SUPPORT_TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </NativeSelect>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="support-message">Your message</Label>
        <Textarea
          id="support-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          required
          minLength={5}
          maxLength={3000}
          placeholder={topic === "copyright" ? "What is your work, and where is the copy? Links help." : "If something broke, tell us what you did and what happened."}
        />
        {topic === "copyright" && (
          <p className="text-xs text-muted-foreground">
            For a formal copyright notice, the{" "}
            <Link to="/terms" hash="copyright" target="_blank" className="underline">Terms</Link> list what to put in it. We send
            a formal notice on to the player who posted the copy.
          </p>
        )}
      </div>

      {topic !== "account" && <TagWork value={tagged} onChange={setTagged} hasAccount={hasAccount} />}

      {canGoPublic(topic) && viewer && viewer !== "player" && (
        <p className="rounded-lg border border-primary/40 bg-primary/5 p-3">
          Questions in the forum are answered first, and posting there needs a free account.{" "}
          {signIn(viewer === "setup" ? "Finish my account" : "Sign in or join")}. Your message waits here. You can also send it now, just to us.
        </p>
      )}

      {viewer && (
        <p>
          <strong>Want an answer?</strong>{" "}
          {hasAccount
            ? "It comes to you in the game, under the bell."
            : canKeep
              ? <>{signIn("Sign in")}, or leave your email below. Without either, you only see it in the game on this device.</>
              : <>{signIn("Sign in")}, or leave your email below. Without either, we can't reach you.</>}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="support-email">Email (optional)</Label>
        <Input
          id="support-email"
          type="email"
          value={replyEmail}
          onChange={(e) => setReplyEmail(e.target.value)}
          maxLength={254}
          autoComplete="email"
          aria-describedby="support-email-hint"
        />
        <p id="support-email-hint" className="text-xs text-muted-foreground">
          We only use it to answer you. If you're under 13, leave it empty or ask a parent to write.
        </p>
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="support-website">Leave this empty</label>
        <input id="support-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={sending}>
        {sending ? "Sending" : "Send message"}
      </Button>
    </form>
  );
}
