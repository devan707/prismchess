import { GameCover } from "@/components/GameCover";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, X } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ArtPickButton, type EditedArt } from "@/components/art/ArtEditor";
import { DrawnCover } from "@/components/art/DrawnCover";
import { ArtStatusNote } from "@/components/art/ArtStatusNote";
import { getMyArt, removeArt, uploadArt, type ArtStatus } from "@/lib/art.functions";
import { coverOffer, publishCoveredGame } from "@/lib/cover-offer.functions";
import { COVER_OFFER_LINE } from "@/lib/cover-offer";
import { useQueryClient } from "@tanstack/react-query";

/** Where on the game's page the cover is made. */
export const COVER_SPOT = "cover";

/** Lets the maker of a game give it a cover. */
export function CoverEditor({ gameId, gameName, bare, onCover, onPublished }: { gameId: string; gameName: string; /** Inside a window that has a heading already. */ bare?: boolean; onCover?: (has: boolean) => void; onPublished?: () => void }) {
  const load = useServerFn(getMyArt);
  const upload = useServerFn(uploadArt);
  const remove = useServerFn(removeArt);
  const offer = useServerFn(coverOffer);
  const publish = useServerFn(publishCoveredGame);
  const queryClient = useQueryClient();
  const [deal, setDeal] = useState({ freeUpload: false, freeDrawing: false, draft: false });
  const refresh = () => { void offer({ data: { gameId } }).then(setDeal).catch(() => {}); };
  const [cover, setCover] = useState<{ url: string; status: ArtStatus; why: string | null; again: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawing, setDrawing] = useState(false);
  /** It stays on the page once it was opened, so closing it while he draws can't lose anything or pay twice. */
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (drawing) setOpened(true); }, [drawing]);
  const here = useRef<HTMLElement>(null);
  // Right after sharing the game, "Add a cover" brings them here.
  useEffect(() => {
    if (bare || window.location.hash !== `#${COVER_SPOT}`) return;
    setDrawing(true);
    here.current?.scrollIntoView({ block: "start" });
  }, [bare]);

  useEffect(() => {
    load({ data: { kind: "cover", targetId: gameId } }).then(setCover).catch(() => {});
    void offer({ data: { gameId } }).then(setDeal).catch(() => {});
  }, [load, offer, gameId]);

  const has = cover?.status === "approved";
  useEffect(() => { onCover?.(has); }, [has, onCover]);

  const save = async ({ blob }: EditedArt, drawn = false) => {
    setBusy(true);
    try {
      const form = new FormData();
      form.set("kind", "cover");
      form.set("targetId", gameId);
      form.set("own", "yes"); // ticked in the editor, or drawn by the game
      if (drawn) form.set("drawn", "1");
      form.set("file", blob, "cover.jpg");
      const res = await upload({ data: form });
      setCover(res);
      refresh();
      if (drawn) setDrawing(false);
      if (res.status === "rejected") toast.error("Your cover isn't up. The reason is under it.");
      else toast.success(res.status === "approved" ? "Your cover is up." : "Saved. Others see it once we've looked at it.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The picture didn't upload.");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    try {
      await remove({ data: { kind: "cover", targetId: gameId } });
      setCover(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove it.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id={bare ? undefined : COVER_SPOT} ref={here} className={bare ? "space-y-3" : "prism-panel scroll-mt-20 rounded-xl border p-4 space-y-3"}>
      {!bare && <h2 className="title-section">Your cover</h2>}
      {deal.freeUpload && <p className="rounded-md border bg-muted/40 p-3 text-sm">{COVER_OFFER_LINE}{!deal.freeDrawing && " Your free drawing has been used; you can still save it or upload your own first cover for free."}</p>}
      {deal.draft && <p className="text-sm">This game is private. Add an approved cover, then publish it for everyone.</p>}
      {cover ? (
<GameCover name={gameName} id={`pub:${gameId}`} src={cover.url} className="aspect-[1200/630] w-full max-w-md rounded-md border" />
      ) : (
        <>
        {bare && <GameCover name={gameName} id={`pub:${gameId}`} className="aspect-[1200/630] w-full rounded-md border" />}
        <p className="text-sm text-muted-foreground">Add a picture for the card and for when people share your game. The name goes on it by itself.</p>
        </>
      )}
      <p className="text-sm text-muted-foreground">Best size: a wide picture, 1200 × 630. Any other shape works too: you choose which part shows. Leave your game's name out of the picture.</p>
      <ArtStatusNote status={cover?.status} why={cover?.why} again={cover?.again} wizard />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" aria-expanded={drawing} onClick={() => setDrawing(!drawing)}><Sparkles /> Have the Wizard draw it</Button>
        <ArtPickButton kind="cover" name={gameName} label="Use my own picture" free={deal.freeUpload} busy={busy} onDone={(art) => save(art)} />
        {cover && (
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={clear}><X className="h-4 w-4 mr-1" /> Remove</Button>
        )}
      </div>
      {opened && <div hidden={!drawing}><DrawnCover gameId={gameId} gameName={gameName} saving={busy} freeFirst={deal.freeDrawing} onDrawn={refresh} onDone={(art) => void save(art, true)} /></div>}
      {!bare && deal.draft && <Button disabled={busy || !has} className="min-h-11" onClick={async () => {
        setBusy(true);
        try { await publish({ data: { gameId } }); setDeal((d) => ({ ...d, draft: false })); await queryClient.invalidateQueries(); onPublished?.(); toast.success("Your game is public. Players can find it and play."); }
        catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't publish it."); }
        finally { setBusy(false); }
      }}>Publish with this cover</Button>}
    </section>
  );
}
