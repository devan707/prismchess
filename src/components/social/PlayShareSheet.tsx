import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MessagesSquare, Pencil, Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { InviteButton } from "@/components/multiplayer/InviteButton";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { loadCurrentMeta } from "@/game/design";
import { pageOf, postOfGame } from "@/lib/post";
import type { Design } from "@/game/types";

/** Share menu on the play page. */
export function PlayShareSheet({ design }: { design: Design }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const meta = useMemo(() => (typeof window === "undefined" ? null : loadCurrentMeta()), []);
  const name = meta?.name ?? `${design.rows}×${design.cols} custom game`;
  // Null for a draft: it has no page to share yet.
  const post = postOfGame(meta);

  const postToForum = () => {
    try { localStorage.setItem("forum:pendingShare", JSON.stringify({ design, name })); } catch { /* storage full */ }
    setOpen(false);
    navigate({ to: "/forum/new" });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Invite or share"><Share2 /></Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader><SheetTitle>{name}</SheetTitle></SheetHeader>
        <div className="mt-4 flex flex-col gap-2 text-sm">
          <InviteButton name={name} design={design} size="default" variant="default" className="w-full" />
          {post ? (
            <ShareGameButton post={post} path={pageOf(post)} name={name} size="default" className="w-full" />
          ) : (
            <>
              <Button variant="outline" className="w-full" onClick={() => navigate({ to: "/sandbox" })}>
                <Pencil /> Open it to share
              </Button>
              <p className="text-xs text-muted-foreground">
                This game is only on your device. Under Save, share it with everyone, and it gets its own page.
              </p>
            </>
          )}
          {!post && (
            <Button variant="outline" className="w-full" onClick={postToForum}>
              <MessagesSquare /> Post to the forum
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
