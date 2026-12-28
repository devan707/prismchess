import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PostingAs } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { joinPath, useForumViewer } from "@/lib/forum-viewer";
import { deviceCanKeep, keepSupportKey, saveSupportDraft, takeSupportDraft } from "@/lib/support-device";
import { SUPPORT_TOPICS, postSupportInForum, sendSupportMessage } from "@/lib/support.functions";
import { blankEmails, canGoPublic, titleFrom } from "@/lib/support-words";

type Topic = (typeof SUPPORT_TOPICS)[number]["value"];
interface Sent {
  id: string;
  /** Where an answer goes, in words. */
  answer: string;
  post: { title: string; body: string } | null;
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
  const [website, setWebsite] = useState("");
  const [wantsPost, setWantsPost] = useState(false);
  // Null while they follow the message. Set once someone changes them by hand.
  const [title, setTitle] = useState<string | null>(null);
  const [post, setPost] = useState<string | null>(null);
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
    setWantsPost(left.forum);
    setTitle(left.title);
    setPost(left.post);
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

  const mayPost = canGoPublic(topic);
  const posting = mayPost && wantsPost && viewer === "player";
  const postTitle = title ?? titleFrom(message);
  const postBody = post ?? blankEmails(message);
  const postReady = postTitle.trim().length >= 3 && !!postBody.trim();

  const signIn = (words: string) => (
    <Link
      to={joinPath(viewer) as never}
      search={{ redirect: "/help" } as never}
      onClick={() => saveSupportDraft({ topic, message, replyEmail, forum: wantsPost, title, post })}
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
        data: { topic, message, replyEmail, website, keep: canKeep && !hasAccount, openMs: Date.now() - openedAt.current },
      });
      const here = !hasAccount && !!key && keepSupportKey(key);
      const mail = !!replyEmail.trim();
      setSent({
        id,
        answer: hasAccount
          ? "Any answer comes to you in the game, under the bell."
          : here
            ? `Any answer ${mail ? "comes by email, and also shows" : "shows"} in the game when you open it on this device.`
            : mail ? "Any answer comes by email." : "",
        post: posting ? { title: postTitle.trim(), body: postBody.trim() } : null,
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
    setWantsPost(false);
    setTitle(null);
    setPost(null);
    openedAt.current = Date.now();
  };

  if (sent) {
    return (
      <div ref={thanks} className="space-y-3" role="status">
        <p>Thanks, we got your message. A person reads every one.</p>
        {sent.answer && <p>{sent.answer}</p>}
        {sent.post && <ForumPost id={sent.id} post={sent.post} />}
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
          placeholder={topic === "copyright" ? "What is your work, and where is the copy? Links help." : "If something broke, tell us which game or piece and what you did."}
        />
        {topic === "copyright" && (
          <p className="text-xs text-muted-foreground">
            For a formal copyright notice, the{" "}
            <Link to="/terms" hash="copyright" target="_blank" className="underline">Terms</Link> list what to put in it. We send
            a formal notice on to the player who posted the copy.
          </p>
        )}
      </div>

      {mayPost && (
        <div className="space-y-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <Checkbox checked={wantsPost} onCheckedChange={(v) => setWantsPost(v === true)} />
            Also post this in the forum
          </label>
          {wantsPost && viewer && viewer !== "player" && (
            <p className="rounded-lg border border-primary/40 bg-primary/5 p-3">
              {viewer === "setup"
                ? <>Pick a player name before you post. {signIn("Finish my account")}.</>
                : <>Posting needs a free account. {signIn("Sign in or join")}.</>}{" "}
              Your message waits here. You can also send it now, just to us.
            </p>
          )}
          {posting && (
            <div className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
              <p>This is what other players will see. Change it as you like.</p>
              <div className="space-y-1.5">
                <Label htmlFor="support-post-title">Title</Label>
                <Input id="support-post-title" value={postTitle} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={140} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="support-post">Post</Label>
                <Textarea id="support-post" value={postBody} onChange={(e) => setPost(e.target.value)} rows={4} required maxLength={3000} />
              </div>
              <PostingAs me={me} />
            </div>
          )}
        </div>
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
      <Button type="submit" disabled={sending || (posting && !postReady)}>
        {sending ? "Sending" : posting ? "Send and post" : "Send message"}
      </Button>
    </form>
  );
}

/** The forum post goes after the message, so a problem here never loses the message. */
function ForumPost({ id, post }: { id: string; post: { title: string; body: string } }) {
  const publish = useServerFn(postSupportInForum);
  const [state, setState] = useState<{ topicId?: string; why?: string } | null>(null);
  const begun = useRef(false);

  const run = async () => {
    setState(null);
    try {
      setState({ topicId: (await publish({ data: { id, ...post } })).topicId });
    } catch (e) {
      setState({ why: errorText(e) });
    }
  };
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let line: ReactNode = "Posting it in the forum…";
  if (state?.topicId) {
    line = <>It's in the forum too. <Link to="/forum/$topicId" params={{ topicId: state.topicId }} className="font-medium underline underline-offset-2">See your post</Link></>;
  } else if (state) {
    line = <>It isn't in the forum yet. {state.why}</>;
  }
  return (
    <div className="space-y-2">
      <p>{line}</p>
      {state?.why && <Button size="sm" className="min-h-11" onClick={() => void run()}>Try the forum again</Button>}
    </div>
  );
}

/** Validation errors arrive as a JSON list, so show the first message in it. */
function errorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  try {
    const first = JSON.parse(raw)?.[0]?.message;
    if (typeof first === "string") return first;
  } catch {
    /* a plain message */
  }
  return raw || "Couldn't send that. Please try again.";
}
