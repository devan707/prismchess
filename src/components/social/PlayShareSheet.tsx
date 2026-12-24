import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MessagesSquare, Pencil, Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { loadCurrentMeta } from "@/game/design";
import type { Design } from "@/game/types";

/** The page a game in play can be shared from, or null for an unpublished draft. */
function pathFor(metaId: string | undefined): string | null {
  const [kind, id] = (metaId ?? "").split(/:(.+)/);
  if (kind === "builtin" && id) return `/v/${id}`;
  if (kind === "published" && id) return `/g/${id}`;
  return null;
}

/** Share menu on the play page. */
export function PlayShareSheet({ design }: { design: Design }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const meta = useMemo(() => (typeof window === "undefined" ? null : loadCurrentMeta()), []);
  const name = meta?.name ?? `${design.rows}×${design.cols} custom game`;
  const path = pathFor(meta?.id);

  const postToForum = () => {
    try { localStorage.setItem("forum:pendingShare", JSON.stringify({ design, name })); } catch { /* storage full */ }
    setOpen(false);
    navigate({ to: "/forum/suggest" });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Invite or share"><Share2 className="h-4 w-4" /></Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80">
        <SheetHeader><SheetTitle>{name}</SheetTitle></SheetHeader>
        <div className="mt-4 flex flex-col gap-2 text-sm">
          <InviteButton name={name} design={design} size="default" variant="default" className="w-full h-11" />
          {path ? (
            <ShareGameButton path={path} name={name} size="default" className="w-full h-11" />
          ) : (
            <>
              <Button variant="outline" className="w-full h-11" onClick={() => navigate({ to: "/sandbox" })}>
                <Pencil className="h-4 w-4 mr-2" /> Publish it to share
              </Button>
              <p className="text-xs text-muted-foreground">
                This game is only on your device. Publish it from the sandbox and it gets a page anyone can open.
              </p>
            </>
          )}
          <Button variant="outline" className="w-full h-11" onClick={postToForum}>
            <MessagesSquare className="h-4 w-4 mr-2" /> Post to the forum
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
