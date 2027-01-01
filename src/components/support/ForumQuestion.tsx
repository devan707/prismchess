import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { PostingAs } from "@/components/forum/parts";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NPC_PORTRAITS } from "@/looks/npc-portraits";
import { askAboutForum, postSupportInForum } from "@/lib/support.functions";
import { errorText } from "@/lib/support-words";

type Ask = NonNullable<Awaited<ReturnType<typeof askAboutForum>>>;

/** After a message is sent: the Gatekeeper asks whether it may go in the forum too, when it could help others.
 *  The message is safe already, so nothing here can lose it, and nothing is posted without a yes. */
export function ForumQuestion({ id, me }: { id: string; me: { name: string } | null }) {
  const look = useServerFn(askAboutForum), publish = useServerFn(postSupportInForum);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [step, setStep] = useState<"reading" | "asking" | "posting" | "private" | "none">("reading");
  const [topicId, setTopicId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const begun = useRef(false);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    look({ data: { id } }).then((a) => { setAsk(a); setStep(a ? "asking" : "none"); }).catch(() => setStep("none"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (topicId) {
    return <p>It's in the forum's Help section too. <Link to="/forum/$topicId" params={{ topicId }} className="font-medium underline underline-offset-2">See your post</Link></p>;
  }
  if (step === "reading") return <p className="text-muted-foreground">One moment. The Gatekeeper is checking if this could help others too…</p>;
  if (step === "private") return <p>It stays between you and us.</p>;
  if (!ask || step === "none") return null;

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setStep("posting");
    setError(null);
    try {
      setTopicId((await publish({ data: { id, title: ask.title.trim(), body: ask.body.trim() } })).topicId);
    } catch (err) {
      setError(errorText(err));
      setStep("asking");
    }
  };
  const busy = step === "posting", ready = ask.title.trim().length >= 3 && !!ask.body.trim();
  return (
    <form onSubmit={post} aria-label="Post it in the forum?" className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
      <div className="flex items-start gap-3">
        {ask.npc && <img src={NPC_PORTRAITS.gatekeeper} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover" />}
        <div className="min-w-0">
          {ask.npc && <p className="flex items-center gap-1.5 font-semibold">Gatekeeper <NpcTag /></p>}
          <p>Others may wonder about this too. May I post it in the forum? Questions there are answered first.</p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="support-post-title">Title</Label>
        <Input id="support-post-title" value={ask.title} onChange={(e) => setAsk({ ...ask, title: e.target.value })} required minLength={3} maxLength={140} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="support-post">What everyone will read</Label>
        <Textarea id="support-post" value={ask.body} onChange={(e) => setAsk({ ...ask, body: e.target.value })} rows={4} required maxLength={3000} />
      </div>
      <PostingAs me={me} />
      {error && <p role="alert" className="text-destructive">It isn't in the forum yet. {error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={busy || !ready}>{busy ? "Posting…" : "Post it in the forum"}</Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => setStep("private")}>Keep it private</Button>
      </div>
    </form>
  );
}
