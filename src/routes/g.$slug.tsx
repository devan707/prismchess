import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LitMaker } from "@/components/give/Lit";
import { useEditShared } from "@/components/designer/openWhereMade";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Play, Pencil, Wand2 } from "@/components/icons";
import { ChallengeButton } from "@/components/multiplayer/ChallengeButton";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { shareImagePath, canonical, shareMeta } from "@/lib/share";
import { getAccountUser } from "@/lib/guest";
import { getPublishedGame } from "@/lib/social.functions";
import { CommentsSection } from "@/components/social/CommentsSection";
import { countsOf, SocialRow } from "@/components/social/SocialRow";
import { gamePost } from "@/lib/post";
import { AskedHim } from "@/components/pieces/maker/AskedHim";
import { CoverEditor } from "@/components/art/CoverEditor";
import { CoverNudge } from "@/components/art/CoverNudge";
import { OriginalLink } from "@/components/designer/OriginalLink";
import { outsideLink } from "@/lib/outside-link";
import { ReportDialog } from "@/components/social/ReportDialog";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminGameOfTheWeek, adminSetPublishedGameFlags, adminDeletePublishedGame } from "@/lib/admin.functions";
import { AdminMenu, type AdminAction } from "@/components/admin/AdminMenu";
import { PromoteAnnouncementDialog, type PromotionTarget } from "@/components/admin/PromoteAnnouncementDialog";
import { startOf } from "@/lib/playable";
import { canAsk } from "@/lib/maker-challenge";
import type { Design } from "@/game/types";
import { GameCover } from "@/components/GameCover";
import { GateNote, HiddenNote } from "@/components/HiddenNote";
import { GamePreview } from "@/components/chess/GamePreview";
import { toast } from "sonner";

export const Route = createFileRoute("/g/$slug")({
  loader: ({ params }) => getPublishedGame({ data: { slug: params.slug } }),
  head: ({ loaderData }) => {
    const g = loaderData?.game;
    if (!g || g.is_hidden) return { meta: [{ title: "Shared game | Prism Chess" }] };
    const by = loaderData.author ? ` by ${loaderData.author.display_name ?? loaderData.author.username}` : "";
    return {
      links: canonical(`/g/${g.slug}`),
      meta: shareMeta({
        title: `${g.name}, a chess variant${by} | Prism Chess`,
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
  const { isModOrAdmin } = useIsAdmin();
  const adminFlags = useServerFn(adminSetPublishedGameFlags);
  const adminWeek = useServerFn(adminGameOfTheWeek);
  const adminDelGame = useServerFn(adminDeletePublishedGame);

  type GameRes = Awaited<ReturnType<typeof getPublishedGame>>;
  const [data, setData] = useState<GameRes>(loaded);
  const [meId, setMeId] = useState<string | null>(null);
  const [promoTarget, setPromoTarget] = useState<PromotionTarget | null>(null);

  useEffect(() => {
    (async () => {
      const user = await getAccountUser();
      setMeId(user?.id ?? null);
      // On a fresh page load the server doesn't know who is asking yet, so a
      // maker or staff opening a hidden game asks once more.
      const g = loaded ?? (user ? await fetchGame({ data: { slug } }) : null);
      setData(g);
    })();
  }, [loaded, slug, fetchGame]);

  if (!data) {
    return (
      <AppShell title="Not found" back="/discover">
        <EmptyState art="lost" title="This game isn't here" line="Its maker may have taken it down.">
          <Button asChild><Link to="/discover" search={{ show: "games" }}>Find games</Link></Button>
        </EmptyState>
      </AppShell>
    );
  }

  const { game, author, remixedFrom } = data;

  const editShared = useEditShared();
  const post = gamePost(game);

  /** Someone else made it, and can be asked to play. */
  const askable = !!author && meId !== game.author_id && canAsk(game.author_id);
  return (
    <AppShell title={game.name} back="/discover" width="cards">
      {meId === game.author_id && !game.cover_url && <div className="mb-4"><CoverNudge gameId={game.id} firstCoverAt={game.first_cover_at ?? null} /></div>}
      <div className="space-y-6 beside-board">
        <Card className="contents-of p-4 lg:contents">
          {game.is_hidden && (
            <div className="mb-3">
              {game.cover_draft ? <p className="rounded-md border bg-muted/40 p-3 text-sm">Only you and staff can see this game. Add a cover below, then publish it for everyone.</p> : data.gate
                ? <GateNote gate={data.gate} kind="game" id={game.id} mine={meId === game.author_id} onShown={() => void fetchGame({ data: { slug } }).then(setData)} />
                : <HiddenNote hidden />}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="text-xs text-muted-foreground space-y-0.5">
              <div>
                by{" "}
                {author && <LitMaker author={author} />}
                {author ? (
                  <Link to="/u/$username" params={{ username: author.username }} className="underline">
                    {author.display_name ?? author.username}
                  </Link>
                ) : "a former player"}
              </div>
              {data.credits.length > 0 && (
                <div>
                  With pieces by{" "}
                  {data.credits.map((c, i) => (
                    <span key={c.maker.username}>
                      {i > 0 && (i === data.credits.length - 1 ? " and " : ", ")}
                      <Link to="/u/$username" params={{ username: c.maker.username }} className="underline font-medium" title={c.pieces.join(", ")}>
                        {c.maker.display_name ?? c.maker.username}
                      </Link>
                    </span>
                  ))}
                </div>
              )}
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
          {outsideLink(game.original_url) && (
            <p className="mt-2 text-sm text-muted-foreground">First made on <a href={outsideLink(game.original_url)!.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex min-h-11 items-center underline underline-offset-2">{outsideLink(game.original_url)!.site}</a></p>
          )}
          <AskedHim wish={(game as { wish?: string | null }).wish} makes="game" className="mt-3" />

          {game.design ? (
            <div className="the-board mt-4 lg:prism-panel lg:rounded-xl lg:border lg:p-4">
              <GamePreview design={game.design as unknown as Design} large />
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild className={askable ? "" : "col-span-2"}><Link {...startOf(`published:${game.slug}`)}><Play /> Play</Link></Button>
            {askable && <ChallengeButton game={{ kind: "game", id: game.id }} name={game.name} maker={{ name: author!.display_name ?? author!.username }} from={`/g/${game.slug}`} variant="secondary" className="min-w-0 px-2" />}
            <InviteButton name={game.name} design={game.design as unknown as Design} size="default" className="min-w-0 px-2" />
            <InviteButton name={game.name} design={game.design as unknown as Design} lobby size="default" className="min-w-0 px-2" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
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
                  ...(isHidden ? [] : [{
                    label: "Make it game of the week",
                    onClick: async () => { await adminWeek({ data: { gameId: game.id } }); toast.success("It's on Home until Monday"); },
                  }]),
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
          <SocialRow post={post} given={countsOf(game)} off={game.comments_off} image={game.cover_url ?? undefined}
            onComments={() => document.getElementById("comments")?.scrollIntoView({ block: "start", behavior: "smooth" })}
            className="-mx-2.5 -mb-3 mt-3 border-t pt-1 lg:mx-0 lg:mb-6 lg:border-b lg:pb-1" />
        </Card>

        {meId === game.author_id && <CoverEditor gameId={game.id} gameName={game.name} onPublished={() => void fetchGame({ data: { slug } }).then(setData)} />}
        {meId === game.author_id && <OriginalLink gameId={game.id} url={game.original_url} onSaved={() => void fetchGame({ data: { slug } }).then(setData)} />}

        <CommentsSection post={post} />
      </div>
      <PromoteAnnouncementDialog target={promoTarget} onClose={() => setPromoTarget(null)} />
    </AppShell>
  );
}
