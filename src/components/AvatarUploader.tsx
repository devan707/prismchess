import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { User as UserIcon, X } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ArtPickButton, type EditedArt } from "@/components/art/ArtEditor";
import { ArtStatusNote } from "@/components/art/ArtStatusNote";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { getMyArt, removeArt } from "@/lib/art.functions";
import { uploadAvatar, type UploadedAvatar } from "@/lib/avatar";
import { getAccountUser } from "@/lib/guest";

interface Props {
  /** Picture to show now, if any. */
  value?: string | null;
  /** The symbol or piece they picked, shown when there is no picture. */
  picked?: string | null;
  /** No longer needed: the server deletes the one before. Kept for callers. */
  previousPath?: string | null;
  onUploaded: (uploaded: UploadedAvatar) => void;
  /** Shown only when there is a picture. */
  onClear?: () => void;
  size?: number;
}

export function AvatarUploader({ value, picked, onUploaded, onClear, size = 96 }: Props) {
  const status = useServerFn(getMyArt);
  const remove = useServerFn(removeArt);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const [mine, setMine] = useState<Awaited<ReturnType<typeof getMyArt>>>(null);
  const state = mine?.status;

  useEffect(() => {
    if (!value) { setShown(null); setMine(null); return; }
    let alive = true;
    (async () => {
      const me = await getAccountUser();
      // Also lets this browser see the player's own picture while it waits.
      const found = me ? await status({ data: { kind: "avatar", targetId: me.id } }).catch(() => null) : null;
      if (!alive) return;
      setMine(found);
      setShown(value);
    })();
    return () => { alive = false; };
  }, [value, status]);

  const save = async ({ blob }: EditedArt) => {
    setBusy(true);
    try {
      onUploaded(await uploadAvatar(blob));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The picture didn't upload.");
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setShown(null);
    onClear?.();
    const me = await getAccountUser();
    if (me) await remove({ data: { kind: "avatar", targetId: me.id } }).catch(() => {});
  };

  return (
    <div className="flex items-center gap-4">
      <div
        className="rounded-full overflow-hidden border bg-muted flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        {shown && state !== "rejected"
          ? <img src={shown} alt="Your profile picture" className="w-full h-full object-cover" />
          : picked && !value
            ? <span aria-hidden className="flex h-full w-full items-center justify-center text-4xl"><AvatarFace avatar={picked} /></span>
            : <UserIcon className="h-8 w-8 text-muted-foreground" aria-hidden />}
      </div>
      <div className="flex flex-col items-start gap-2">
        <ArtPickButton kind="avatar" label={shown ? "Change picture" : "Add a picture"} busy={busy} onDone={save} />
        {shown && onClear && (
          <Button type="button" variant="ghost" className="min-h-11" disabled={busy} onClick={clear}>
            <X className="h-4 w-4 mr-1" /> Remove
          </Button>
        )}
        <ArtStatusNote status={state} why={mine?.why} again={mine?.again} />
      </div>
    </div>
  );
}
