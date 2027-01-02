import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { errorText } from "@/components/forum/parts";
import { HouseRulesLink } from "@/components/HouseRulesLink";
import { ArrowLeft, Check } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { did } from "@/lib/levels";
import { createReply, topicsToShareIn } from "@/lib/forum.functions";
import type { Post } from "@/lib/post";
import { when } from "@/lib/when";

type Topics = Awaited<ReturnType<typeof topicsToShareIn>>;

/** Pick a topic, say a word, and the game or piece goes in as a reply. */
export function PostInTopic({ post, name, onBack, onClose }: { post: Post; name: string; onBack: () => void; onClose: () => void }) {
  const navigate = useNavigate();
  const [find, setFind] = useState("");
  const [topics, setTopics] = useState<Topics | "failed" | null>(null);
  const [topic, setTopic] = useState<Topics[number] | null>(null);
  const [body, setBody] = useState(`Take a look at ${name}.`);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      topicsToShareIn({ data: { find } }).then((r) => { if (alive) setTopics(r); }).catch(() => { if (alive) setTopics("failed"); });
    }, find ? 300 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [find]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;
    setBusy(true);
    try {
      await createReply({ data: { topicId: topic.id, body: body.trim(), shared: { kind: post.kind, id: post.id } as { kind: "builtin"; id: string } } });
      onClose();
      did("You replied");
      toast.success("Posted in the forum", { action: { label: "See it", onClick: () => void navigate({ to: "/forum/$topicId", params: { topicId: topic.id }, hash: "replies" }) } });
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1 pr-8">
        <Button type="button" size="icon" variant="ghost" className="-ml-2 h-11 w-11 shrink-0" aria-label="Back" onClick={() => (topic ? setTopic(null) : onBack())}><ArrowLeft /></Button>
        <div className="min-w-0">
          <DialogTitle className="truncate font-display">{topic ? topic.title : "Pick a thread"}</DialogTitle>
          <DialogDescription className="truncate">{topic ? `${name} goes with your reply` : `For ${name}`}</DialogDescription>
        </div>
      </div>
      {topic ? (
        <form onSubmit={send} className="space-y-3">
          <Textarea aria-label="What do you want to say?" rows={3} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} />
          <p className="text-xs text-muted-foreground">Anyone can read this. Be kind, and leave out real names, schools, addresses and phone numbers. <HouseRulesLink /></p>
          <Button type="submit" className="h-11 w-full" disabled={busy || !body.trim()}>{busy ? "Posting…" : <><Check /> Post reply</>}</Button>
        </form>
      ) : (
        <>
          <Input type="search" aria-label="Find a thread" placeholder="Find a thread" value={find} onChange={(e) => setFind(e.target.value)} className="h-11" />
          <div className="-mx-2 min-h-40 flex-1 overflow-y-auto">
            {topics === null ? (
              <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
            ) : topics === "failed" ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Couldn't load the threads. Check your connection.</p>
            ) : topics.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">{find.trim() ? "No thread with those words. Try others, or start a new one." : "No threads yet. Start the first one."}</p>
            ) : (
              <ul className="divide-y">
                {topics.map((t) => (
                  <li key={t.id}>
                    <button type="button" onClick={() => setTopic(t)} className="block min-h-14 w-full cursor-pointer rounded-md px-2 py-2 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                      <span className="line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]">{t.title}</span>
                      <span className="text-xs text-muted-foreground">{t.reply_count === 1 ? "1 reply" : `${t.reply_count} replies`} · {when(t.last_activity_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </>
  );
}
