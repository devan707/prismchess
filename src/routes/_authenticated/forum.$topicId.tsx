import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getTopic, createReply, toggleLike } from "@/lib/forum.functions";
import { adminDeleteForumReply } from "@/lib/admin.functions";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Gamepad2, Heart, Megaphone, Pin, Play, Star } from "lucide-react";
import { toast } from "sonner";
import { saveDesign } from "@/game/design";
import type { Design, PieceDef } from "@/game/types";
import { PostBody } from "@/components/announcements/PostBody";
import { ReportDialog } from "@/components/social/ReportDialog";
import { updateLabel } from "@/lib/updates";
import { PieceById } from "@/components/chess/PieceGlyph";

export const Route = createFileRoute("/_authenticated/forum/$topicId")({
  head: () => ({ meta: [{ title: "Topic — Prism Chess" }] }),
  component: TopicPage,
});

type TopicData = Awaited<ReturnType<typeof getTopic>>;

function TopicPage() {
  const { topicId } = Route.useParams();
  const navigate = useNavigate();
  const fetchTopic = useServerFn(getTopic);
  const reply = useServerFn(createReply);
  const like = useServerFn(toggleLike);
  const [data, setData] = useState<TopicData | null>(null);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const { isModOrAdmin } = useIsAdmin();
  const delReply = useServerFn(adminDeleteForumReply);

  const load = () => fetchTopic({ data: { topicId } }).then(setData).catch((e) => toast.error(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [topicId]);

  const onLike = async (type: "topic" | "reply", id: string) => {
    try { await like({ data: { targetType: type, targetId: id } }); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await reply({ data: { topicId, body: body.trim() } });
      setBody("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally { setBusy(false); }
  };

  if (!data) return <div className="p-6 text-muted-foreground">Loading…</div>;
  const { topic, replies } = data;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="max-w-3xl mx-auto px-4 pt-6">
        <Link to="/forum" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to community
        </Link>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <article className={`rounded-xl border bg-card p-5 ${topic.is_featured ? "border-primary/60 bg-primary/5" : ""}`}>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {topic.is_pinned && <Pin className="h-3.5 w-3.5 text-muted-foreground" aria-label="Pinned" />}
            {updateLabel(topic.update_kind) && (
              <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-primary/20 text-primary font-semibold">
                <Megaphone className="h-3 w-3" /> {updateLabel(topic.update_kind)}
              </span>
            )}
            {topic.is_featured && (
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-primary/20 text-primary font-semibold">
                <Star className="h-3 w-3" /> Featured
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold">{topic.title}</h1>
          <p className="text-xs text-muted-foreground mt-1">
            by {topic.author?.display_name ?? topic.author?.username ?? "unknown"} · {new Date(topic.created_at).toLocaleString()}
          </p>
          <div className="mt-4"><PostBody body={topic.body} pictures={topic.pictures} /></div>
          {topic.shared_design && (
            <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-3 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm min-w-0">
                <Gamepad2 className="h-4 w-4 text-primary shrink-0" />
                <span className="truncate"><strong>{topic.shared_design_name ?? "Custom game"}</strong></span>
              </span>
              <Button
                size="sm"
                onClick={() => {
                  try {
                    saveDesign(topic.shared_design as unknown as Design);
                    navigate({ to: "/play" });
                  } catch {
                    toast.error("Couldn't load that game.");
                  }
                }}
              >
                <Play className="h-3.5 w-3.5 mr-1" /> Play
              </Button>
            </div>
          )}
          {topic.shared_piece && (() => {
            const sp = topic.shared_piece as { id: string; slug: string; name: string; description: string; def: unknown; image_url: string | null };
            const baseDef = (sp.def ?? {}) as PieceDef;
            const def: PieceDef = { ...baseDef, imageUrl: sp.image_url ?? baseDef.imageUrl };
            return (
              <Link
                to="/pieces/$slug"
                params={{ slug: sp.slug }}
                className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-3 flex items-center gap-3 hover:bg-primary/10 transition"
              >
                <div className="w-12 h-12 rounded bg-stone-200 dark:bg-stone-700 flex items-center justify-center shrink-0">
                  <PieceById id={def.id} color="w" def={def} className="text-3xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{sp.name}</div>
                  <div className="text-xs text-muted-foreground line-clamp-1">{sp.description || "View this custom piece"}</div>
                </div>
                <span className="text-xs text-primary font-medium">Open →</span>
              </Link>
            );
          })()}
          <div className="mt-4">
            <button
              onClick={() => onLike("topic", topic.id)}
              className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded ${topic.liked_by_me ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Heart className={`h-3.5 w-3.5 ${topic.liked_by_me ? "fill-current" : ""}`} /> {topic.like_count}
            </button>
          </div>
        </article>

        <section>
          <h2 className="font-display text-lg font-semibold mb-3">{replies.length} {replies.length === 1 ? "reply" : "replies"}</h2>
          <ul className="space-y-2">
            {replies.map((r) => (
              <li key={r.id} className="rounded-lg border bg-card p-4">
                <p className="text-xs text-muted-foreground mb-1">
                  {r.author?.display_name ?? r.author?.username ?? "unknown"} · {new Date(r.created_at).toLocaleString()}
                </p>
                <p className="text-sm whitespace-pre-wrap">{r.body}</p>
                <div className="mt-2 flex items-center justify-between">
                  <button
                    onClick={() => onLike("reply", r.id)}
                    className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${r.liked_by_me ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <Heart className={`h-3 w-3 ${r.liked_by_me ? "fill-current" : ""}`} /> {r.like_count}
                  </button>
                  <span className="inline-flex items-center gap-1">
                  <ReportDialog targetType="forum_reply" targetId={r.id} />
                  <AdminMenu
                    show={isModOrAdmin}
                    actions={[
                      { label: "Delete reply", destructive: true, confirm: "Delete this reply?", onClick: async () => { await delReply({ data: { replyId: r.id } }); load(); } },
                    ]}
                  />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <form onSubmit={submit} className="space-y-2">
          <Textarea required minLength={1} maxLength={8000} rows={4} placeholder="Write a reply…" value={body} onChange={(e) => setBody(e.target.value)} />
          <Button type="submit" disabled={busy || !body.trim()}>Post reply</Button>
        </form>
      </main>
    </div>
  );
}
