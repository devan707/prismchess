import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEditShared } from "@/components/designer/openWhereMade";
import { signInTo } from "@/lib/redirect-after-auth";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AppShell } from "@/components/shell/AppShell";
import { ask } from "@/components/ui/ask";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Heart, Play, Trash2, Pencil, Wand2 } from "@/components/icons";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { shareImagePath, shareMeta } from "@/lib/share";
import { getAccountUser } from "@/lib/guest";
import {
  getPublishedGame, listComments, addComment, deleteComment, toggleLike, getMyLikeState,
} from "@/lib/social.functions";
import { CoverEditor } from "@/components/art/CoverEditor";
import { ReportDialog } from "@/components/social/ReportDialog";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminDeleteGameComment, adminSetPublishedGameFlags, adminDeletePublishedGame } from "@/lib/admin.functions";
import { AdminMenu, type AdminAction } from "@/components/admin/AdminMenu";
import { PromoteAnnouncementDialog, type PromotionTarget } from "@/components/admin/PromoteAnnouncementDialog";
import { markLinkRead } from "@/lib/notifications.functions";
import { startOf } from "@/lib/playable";
import type { Design } from "@/game/types";
import { GameCover } from "@/components/GameCover";
import { HiddenNote } from "@/components/HiddenNote";
import { GamePreview } from "@/components/chess/GamePreview";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { toast } from "sonner";

export const Route = createFileRoute("/g/$slug")({
  loader: ({ params }) => getPublishedGame({ data: { slug: params.slug } }),
  head: ({ loaderData }) => {
    const g = loaderData?.game;
    if (!g || g.is_hidden) return { meta: [{ title: "Shared game | Prism Chess" }] };
    const by = loaderData.author ? ` by ${loaderData.author.display_name ?? loaderData.author.username}` : "";
    return {
      meta: shareMeta({
        title: `${g.name}${by} | Prism Chess`,
        description: g.description || `A chess variant${by}. Play it free in your browser.`,
        path: `/g/${g.slug}`,
        image: g.cover_url ?? shareImagePath("g", g.slug),
        imageAlt: g.cover_url ? `The cover of ${g.name}` : `The starting board of ${g.name}`,
      }),
    };
  },
  component: SharedGamePage,
});

function SharedGamePage() {
  const { slug } = Route.useParams();
  const loaded = Route.useLoaderData();
  const navigate = useNavigate();
  const fetchGame = useServerFn(getPublishedGame);
  const fetchComments = useServerFn(listComments);
  const addCmt = useServerFn(addComment);
  const delCmt = useServerFn(deleteComment);
  const like = useServerFn(toggleLike);
  const fetchLike = useServerFn(getMyLikeState);
  const { isModOrAdmin } = useIsAdmin();
  const adminDelCmt = useServerFn(adminDeleteGameComment);
  const adminFlags = useServerFn(adminSetPublishedGameFlags);
  const adminDelGame = useServerFn(adminDeletePublishedGame);

  type GameRes = Awaited<ReturnType<typeof getPublishedGame>>;
  type Comment = Awaited<ReturnType<typeof listComments>>[number];
  const [data, setData] = useState<GameRes>(loaded);
  const [comments, setComments] = useState<Comment[]>([]);
  const [meId, setMeId] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(loaded?.game.like_count ?? 0);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [promoTarget, setPromoTarget] = useState<PromotionTarget | null>(null);

  useEffect(() => {
    (async () => {
      const user = await getAccountUser();
      setMeId(user?.id ?? null);
      // On a fresh page load the server doesn't know who is asking yet, so a
      // maker or staff opening a hidden game asks once more.
      const g = loaded ?? (user ? await fetchGame({ data: { slug } }) : null);
      setData(g);
      if (g) {
        setLikeCount(g.game.like_count);
        const c = await fetchComments({ data: { gameId: g.game.id } });
        setComments(c);
        // Someone sent here to answer lands on the comments, once the page has its full height.
        if (window.location.hash === "#comments") {
          requestAnimationFrame(() => document.getElementById("comments")?.scrollIntoView({ block: "start" }));
        }
        if (user) {
          const ls = await fetchLike({ data: { gameId: g.game.id } });
          setLiked(ls.liked);
          // Seeing the page answers its notices in the bell.
          markLinkRead({ data: { link: `/g/${g.game.slug}` } }).catch(() => {});
        }
      }
    })();
  }, [loaded, slug, fetchGame, fetchComments, fetchLike]);

  if (!data) {
    return (
      <AppShell title="Not found" back="/discover">
        <EmptyState art="lost" title="This game isn't here" line="Its maker may have taken it down.">
          <Button asChild><Link to="/discover">Find games</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }

  const { game, author, remixedFrom } = data;

  const handleLike = async () => {
    if (!meId) { navigate(signInTo()); return; }
    try {
      const r = await like({ data: { gameId: game.id } });
      setLiked(r.liked);
      setLikeCount((c: number) => c + (r.liked ? 1 : -1));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const editShared = useEditShared();
  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meId) { navigate(signInTo()); return; }
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      await addCmt({ data: { gameId: game.id, body: text } });
      setBody("");
      setComments(await fetchComments({ data: { gameId: game.id } }));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(false); }
  };

  const handleDelete = async (id: string) => {
    if (!(await ask({ title: "Delete your comment?", line: "This can't be undone.", yes: "Delete", danger: true }))) return;
    try {
      await delCmt({ data: { commentId: id } });
      setComments((c) => c.filter((x) => x.id !== id));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  return (
    <AppShell title={game.name} back="/discover">
      <div className="space-y-6">
        <Card className="p-4">
          {game.is_hidden && <div className="mb-3"><HiddenNote hidden /></div>}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-xs text-muted-foreground space-y-0.5">
              <div>
                by{" "}
                {author ? (
                  <Link to="/u/$username" params={{ username: author.username }} className="underline">
                    {author.display_name ?? author.username}
                  </Link>
                ) : "a former player"}
              </div>
              {remixedFrom && (
                <div>
                  Remixed from{" "}
                  <Link to="/g/$slug" params={{ slug: remixedFrom.slug }} className="underline font-medium">
                    "{remixedFrom.name}"
                  </Link>
                  {remixedFrom.author && (
                    <>
                      {" "}by{" "}
                      <Link to="/u/$username" params={{ username: remixedFrom.author.username }} className="underline font-medium">
                        @{remixedFrom.author.username}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
            <ReportDialog targetType={game.cover_url ? "cover" : "game"} targetId={game.id} size="icon" label="" />
          </div>
          {game.cover_url && (
            <GameCover name={game.name} id={`pub:${game.id}`} src={game.cover_url} as="h2" className="mb-3 aspect-[1200/630] w-full rounded-md" />
          )}
          {(!game.cover_url || game.name.length > 40) && <h2 className="mb-1 title-card [overflow-wrap:anywhere]">{game.name}</h2>}
          <p className="text-sm whitespace-pre-wrap break-words">{game.description}</p>

          {game.design ? (
            <div className="mt-4">
              <GamePreview design={game.design as unknown as Design} />
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild className="flex-1"><Link {...startOf(`published:${game.slug}`)}><Play /> Play</Link></Button>
            <InviteButton name={game.name} design={game.design as unknown as Design} size="default" className="flex-1" />
            <InviteButton name={game.name} design={game.design as unknown as Design} lobby size="default" className="flex-1" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button variant="outline" aria-pressed={liked} aria-label={`Like, ${likeCount} so far`} onClick={handleLike}>
              <Heart className={liked ? "fill-current" : ""} /> {likeCount}
            </Button>
            <ShareGameButton slug={game.slug} name={game.name} image={game.cover_url ?? undefined} size="default" />
            {(meId === game.author_id || isModOrAdmin) ? (
              <Button variant="outline" onClick={() => void editShared(game.id)}><Pencil /> Edit</Button>
            ) : (
              <Button variant="outline" title="Start your own game from this one" onClick={() => navigate({ to: "/sandbox", search: { remix: game.slug } as never })}><Wand2 /> Remix</Button>
            )}
            <AdminMenu
              show={isModOrAdmin}
              actions={(() => {
                const g = game as typeof game & { is_featured?: boolean; is_hidden?: boolean };
                const isFeat = !!g.is_featured;
                const isHidden = !!g.is_hidden;
                const acts: AdminAction[] = [
                  {
                    label: isFeat ? "Demote from signature" : "Promote to signature",
                    onClick: async () => {
                      const res = await adminFlags({ data: { gameId: game.id, isFeatured: !isFeat } });
                      toast.success(isFeat ? "Demoted" : "Promoted to signature variant");
                      if (res.promoted && res.target) setPromoTarget(res.target);
                      const fresh = await fetchGame({ data: { slug } });
                      setData(fresh);
                    },
                  },
                  {
                    label: isHidden ? "Unarchive" : "Archive (hide)",
                    confirm: isHidden ? undefined : "Archive this variant? It will be hidden from discovery and play.",
                    onClick: async () => {
                      await adminFlags({ data: { gameId: game.id, isHidden: !isHidden } });
                      toast.success(isHidden ? "Unarchived" : "Archived");
                      const fresh = await fetchGame({ data: { slug } });
                      setData(fresh);
                    },
                  },
                  {
                    label: "Delete permanently",
                    destructive: true,
                    confirm: `Permanently delete "${game.name}"? This cannot be undone.`,
                    onClick: async () => {
                      await adminDelGame({ data: { gameId: game.id } });
                      toast.success("Deleted");
                      navigate({ to: "/" });
                    },
                  },
                ];
                return acts;
              })()}
            />

          </div>
        </Card>

        {meId === game.author_id && <CoverEditor gameId={game.id} gameName={game.name} />}

        <section id="comments" className="scroll-mt-20">
          <h2 className="title-section mb-2">{comments.length ? `Comments (${comments.length})` : "Comments"}</h2>
          {meId ? (
            <form onSubmit={handleComment} className="mb-4 space-y-2">
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share your thoughts…" maxLength={1000} rows={3} />
              <Button type="submit" disabled={busy || !body.trim()}>Post comment</Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground mb-4"><Link to="/auth" search={{ redirect: `/g/${slug}#comments` } as never} className="underline">Sign in</Link> to like and comment.</p>
          )}
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No comments yet. Be the first.</p>
          ) : (
            <ul className="space-y-3">
              {comments.map((c) => (
                <li key={c.id} className="prism-panel rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="text-xs">
                      {c.author ? (
                        <Link to="/u/$username" params={{ username: c.author.username }} className="font-medium hover:underline">
                          {c.author.display_name ?? c.author.username}
                        </Link>
                      ) : "A former player"}
                      <span className="text-muted-foreground"> · {new Date(c.created_at).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <ReportDialog targetType="comment" targetId={c.id} size="icon" label="" />
                      {c.author_id === meId && (
                        <Button size="icon" variant="ghost" aria-label="Delete your comment" onClick={() => handleDelete(c.id)}><Trash2 /></Button>
                      )}
                      {isModOrAdmin && c.author_id !== meId && (
                        <Button
                          size="icon" variant="ghost"
                          aria-label="Delete this comment (staff)"
                          onClick={async () => {
                            if (!(await ask({ title: "Delete this comment?", line: "This can't be undone.", yes: "Delete", danger: true }))) return;
                            try { await adminDelCmt({ data: { commentId: c.id } }); setComments((p) => p.filter((x) => x.id !== c.id)); }
                            catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                          }}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm whitespace-pre-wrap break-words">{c.body}</p>
                  <HiddenNote hidden={c.is_hidden} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <PromoteAnnouncementDialog target={promoTarget} onClose={() => setPromoTarget(null)} />
    </AppShell>
  );
}
