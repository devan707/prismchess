import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { X } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ArtPickButton, type EditedArt } from "@/components/art/ArtEditor";
import { ArtStatusNote } from "@/components/art/ArtStatusNote";
import { getMyArt, removeArt, uploadArt, type ArtStatus } from "@/lib/art.functions";

/** Lets the maker of a game give it a cover. */
export function CoverEditor({ gameId, gameName }: { gameId: string; gameName: string }) {
  const load = useServerFn(getMyArt);
  const upload = useServerFn(uploadArt);
  const remove = useServerFn(removeArt);
  const [cover, setCover] = useState<{ url: string; status: ArtStatus } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load({ data: { kind: "cover", targetId: gameId } }).then(setCover).catch(() => {});
  }, [load, gameId]);

  const save = async ({ blob }: EditedArt) => {
    setBusy(true);
    try {
      const form = new FormData();
      form.set("kind", "cover");
      form.set("targetId", gameId);
      form.set("file", blob, "cover.jpg");
      const res = await upload({ data: form });
      setCover({ url: res.url, status: res.status });
      toast.success(res.status === "approved" ? "Your cover is up." : "Saved. Others see it once we approve it.");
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
    <section className="rounded-xl border bg-card p-4 space-y-3">
      <h2 className="font-display text-lg font-semibold">Your cover</h2>
      {cover ? (
        <img src={cover.url} alt={`Your cover for ${gameName}`} width={1200} height={630} className="w-full max-w-md h-auto rounded-md border" />
      ) : (
        <p className="text-sm text-muted-foreground">Add a picture for the card and for when people share your game.</p>
      )}
      <ArtStatusNote status={cover?.status} />
      <div className="flex flex-wrap gap-2">
        <ArtPickButton kind="cover" label={cover ? "Change cover" : "Add a cover"} busy={busy} onDone={save} />
        {cover && (
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={clear}><X className="h-4 w-4 mr-1" /> Remove</Button>
        )}
      </div>
    </section>
  );
}
