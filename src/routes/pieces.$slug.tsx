import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { did } from "@/lib/levels";
import { signInTo } from "@/lib/redirect-after-auth";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LitMaker } from "@/components/give/Lit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PieceById } from "@/components/chess/PieceGlyph";
import type { PieceDef } from "@/game/types";
import { AskedHim } from "@/components/pieces/maker/AskedHim";
import { PieceWorthBadge } from "@/components/pieces/PieceWorthBadge";
import { PieceInfoView } from "@/components/pieces/PieceInfoView";
import {
  getPieceBySlug,
  listPieceShowcases,
  createPieceShowcase,
} from "@/lib/piece-builder.functions";
import { CommentsSection } from "@/components/social/CommentsSection";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { piecePost } from "@/lib/post";
import { getAccountUser } from "@/lib/guest";
import { shareImagePath, canonical, shareMeta } from "@/lib/share";
import { ReportDialog } from "@/components/social/ReportDialog";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { GateNote, HiddenNote } from "@/components/HiddenNote";
import { EmptyState } from "@/components/ui/empty-state";
import { MessageSquarePlus, Wand2, Pencil } from "@/components/icons";
import { toast } from "sonner";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { AdminMenu, type AdminAction } from "@/components/admin/AdminMenu";
import { adminSetCustomPieceFlags, adminDeleteCustomPiece } from "@/lib/admin.functions";
import { useRouter } from "@tanstack/react-router";
import { PromoteAnnouncementDialog, type PromotionTarget } from "@/components/admin/PromoteAnnouncementDialog";

export const Route = createFileRoute("/pieces/$slug")({
  loader: async ({ params }) => {
    const piece = await getPieceBySlug({ data: { slug: params.slug } });
    if (!piece) throw notFound();
    return { piece };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.piece;
    if (!p) return { meta: [{ title: "Custom piece · Prism Chess" }] };
    const by = p.author ? ` by @${p.author.username}` : "";
    return {
      links: canonical(`/pieces/${p.slug}`),
      meta: shareMeta({
        title: `${p.name}, a chess piece${by} | Prism Chess`,
        description: p.description || `A chess piece made${by || " by a player"}. Drop it into your own games on Prism Chess.`,
        path: `/pieces/${p.slug}`,
        image: shareImagePath("p", p.slug),
        imageAlt: `${p.name}, a custom chess piece`,
      }),
    };
  },
  component: PieceDetail,
  notFoundComponent: PieceGone,
  errorComponent: () => (
    <AppShell title="Piece" back="/pieces">
      <EmptyState art="offline" title="Couldn't load this piece" line="Try again in a moment.">
        <Button asChild><Link to="/pieces">See all pieces</Link></Button>
      </EmptyState>
    </AppShell>
  ),
});

/** On a fresh page load the server doesn't know who is asking yet, so a maker or staff opening a
 *  hidden piece, from an email for one, asks once more. */
const askedAgain = new Set<string>();
function PieceGone() {
  const { slug } = Route.useParams();
  const router = useRouter();
  const [looking, setLooking] = useState(!askedAgain.has(slug));
  useEffect(() => {
    if (askedAgain.has(slug)) return;
    askedAgain.add(slug);
    void getAccountUser().then((u) => (u ? router.invalidate() : undefined)).finally(() => setLooking(false));
  }, [slug, router]);
  if (looking) return <AppShell title="Piece" back="/pieces"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;
  return (
    <AppShell title="Not found" back="/pieces">
      <EmptyState art="lost" title="This piece isn't here" line="It may be private, or its maker took it down.">
        <Button asChild><Link to="/pieces">See all pieces</Link></Button>
      </EmptyState>
    </AppShell>
  );
}

function PieceDetail() {
  const { piece } = Route.useLoaderData();
  const navigate = useNavigate();
  const def: PieceDef = { ...(piece.def as unknown as PieceDef), imageUrl: piece.image_url ?? (piece.def as unknown as PieceDef).imageUrl };
  const [authed, setAuthed] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);
  const [showcases, setShowcases] = useState<{ id: string; title: string; reply_count: number; like_count: number }[]>([]);
  const [showShowcase, setShowShowcase] = useState(false);
  const [showcaseTitle, setShowcaseTitle] = useState(`Check out my piece: ${piece.name}`);
  const [showcaseBody, setShowcaseBody] = useState("");
  const [posting, setPosting] = useState(false);
  const listShowcases = useServerFn(listPieceShowcases);
  const createShowcase = useServerFn(createPieceShowcase);

  useEffect(() => {
    getAccountUser().then((u) => {
      setAuthed(!!u);
      setMeId(u?.id ?? null);
    });
    void listShowcases({ data: { pieceId: piece.id } }).then((r) => setShowcases(r as never));
  }, [piece.id, piece.slug, listShowcases]);

  const post = piecePost(piece);
  const submitShowcase = async () => {
    if (!authed) { navigate(signInTo()); return; }
    if (showcaseTitle.trim().length < 3) { toast.error("Title is too short."); return; }
    if (showcaseBody.trim().length < 1) { toast.error("Write something about it first."); return; }
    setPosting(true);
    try {
      const res = await createShowcase({ data: { pieceId: piece.id, title: showcaseTitle.trim(), body: showcaseBody.trim() } });
      toast.success("Posted to the forum");
      did("You started a thread");
      navigate({ to: "/forum/$topicId", params: { topicId: res.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't post that");
    } finally {
      setPosting(false);
    }
  };

  const { isModOrAdmin } = useIsAdmin();
  const adminFlagsPiece = useServerFn(adminSetCustomPieceFlags);
  const adminDelPiece = useServerFn(adminDeleteCustomPiece);
  const router = useRouter();
  const pieceWithFlags = piece as typeof piece & { is_featured?: boolean; is_hidden?: boolean };
  const [promoTarget, setPromoTarget] = useState<PromotionTarget | null>(null);



  return (
    <AppShell title={piece.name} back="/pieces">
      <div className="space-y-6">
        <Card className="space-y-4 p-4">
          {piece.is_hidden && piece.gate
            ? <GateNote gate={piece.gate} kind="piece" id={piece.id} mine={meId === piece.author_id} onShown={() => void router.invalidate()} />
            : <HiddenNote hidden={piece.is_hidden} />}
          <div className="flex items-center gap-4">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg bg-piece-tile">
              <PieceById id={def.id} color="w" def={def} className="text-7xl" />
            </div>
            <div className="min-w-0 flex-1 space-y-1 text-sm text-muted-foreground">
              {piece.author && (
                <p>
                  by{" "}
                  <LitMaker author={piece.author} />
                  <Link to="/u/$username" params={{ username: piece.author.username }} className="font-medium text-foreground hover:underline">
                    {piece.author.display_name ?? piece.author.username}
                  </Link>
                </p>
              )}
              {piece.remixedFrom && (
                <p>
                  Remixed from{" "}
                  <Link to="/pieces/$slug" params={{ slug: piece.remixedFrom.slug }} className="font-medium text-foreground hover:underline">
                    {piece.remixedFrom.name}
                  </Link>
                  {piece.remixedFrom.author && <> by {piece.remixedFrom.author.username}</>}
                </p>
              )}
              <p><PieceWorthBadge id={def.id} def={def} /></p>
            </div>
          </div>
          {piece.description && <p className="text-sm">{piece.description}</p>}
          <AskedHim wish={piece.wish} makes="piece" />
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className="flex-1" title="Start your own piece from this one. The original stays as it is.">
              <Link to="/pieces/new" search={{ from: piece.slug }}><Wand2 /> Remix</Link>
            </Button>
            {authed && <ReportDialog targetType="piece" targetId={piece.id} size="icon" label="" />}
          </div>
          {isModOrAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline"><Link to="/pieces/$slug/edit" params={{ slug: piece.slug }}><Pencil /> Edit</Link></Button>
              <AdminMenu
                show={isModOrAdmin}
                actions={(() => {
                  const isFeat = !!pieceWithFlags.is_featured;
                  const isHidden = !!pieceWithFlags.is_hidden;
                  const acts: AdminAction[] = [
                    {
                      label: isFeat ? "Demote from signature" : "Promote to signature",
                      onClick: async () => {
                        const res = await adminFlagsPiece({ data: { pieceId: piece.id, isFeatured: !isFeat } });
                        toast.success(isFeat ? "Demoted" : "Promoted to signature piece");
                        if (res.promoted && res.target) setPromoTarget(res.target);
                        router.invalidate();
                      },
                    },
                    {
                      label: isHidden ? "Unarchive" : "Archive (hide)",
                      confirm: isHidden ? undefined : "Archive this piece? It will be hidden from the library.",
                      onClick: async () => {
                        await adminFlagsPiece({ data: { pieceId: piece.id, isHidden: !isHidden } });
                        toast.success(isHidden ? "Unarchived" : "Archived");
                        router.invalidate();
                      },
                    },
                    {
                      label: "Delete permanently",
                      destructive: true,
                      confirm: `Permanently delete "${piece.name}"? This cannot be undone.`,
                      onClick: async () => {
                        await adminDelPiece({ data: { pieceId: piece.id } });
                        toast.success("Deleted");
                        navigate({ to: "/pieces" });
                      },
                    },
                  ];
                  return acts;
                })()}
              />
            </div>
          )}
          <SocialRow post={post} given={countsOf(piece)} off={piece.comments_off}
            onComments={() => document.getElementById("comments")?.scrollIntoView({ block: "start", behavior: "smooth" })}
            className="-mx-2.5 -mb-3 border-t pt-1" />
        </Card>

        {/* How it moves */}
        <section className="prism-panel rounded-xl border p-4">
          <PieceInfoView
            def={def}
            name={piece.name}
            movementSummary={piece.movement_summary}
            hideDescription
            hideHeader
          />
        </section>

        <CommentsSection post={post} />

        {/* Forum showcases */}
        <section className="prism-panel space-y-3 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="title-card">Talk about it</h2>
            <Button size="sm" variant="outline" onClick={() => setShowShowcase((v) => !v)}>
              <MessageSquarePlus /> {showShowcase ? "Cancel" : "Start a thread"}
            </Button>
          </div>

          {showShowcase && (
            <div className="space-y-2 rounded-md border bg-background p-3">
              <Input
                value={showcaseTitle}
                onChange={(e) => setShowcaseTitle(e.target.value)}
                placeholder="Title"
                maxLength={140}
              />
              <Textarea
                value={showcaseBody}
                onChange={(e) => setShowcaseBody(e.target.value)}
                placeholder={`What do you love about ${piece.name}? Any strategy tips? How does it pair with other pieces?`}
                rows={4}
                maxLength={8000}
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="ghost" onClick={() => setShowShowcase(false)}>Cancel</Button>
                <Button size="sm" onClick={submitShowcase} disabled={posting}>
                  {posting ? "Posting…" : "Post"}
                </Button>
              </div>
            </div>
          )}

          {showcases.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody has started a thread about this piece yet.</p>
          ) : (
            <ul className="divide-y">
              {showcases.map((t) => (
                <li key={t.id} className="py-2">
                  <Link to="/forum/$topicId" params={{ topicId: t.id }} className="text-sm font-medium hover:underline">
                    {t.title}
                  </Link>
                  <span className="text-xs text-muted-foreground ml-2">
                    {t.reply_count} replies · {t.like_count} likes
                  </span>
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
