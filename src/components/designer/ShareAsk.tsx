import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useShareNow } from "@/components/designer/useShareNow";
import { Share2 } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { getAccountUser } from "@/lib/guest";
import { answerFor, mayShare, namesOf, noteAnswer, type MyGame } from "@/lib/share-ask";
import { openShareMine } from "@/lib/social-store";
import { cn } from "@/lib/utils";

/** Right after saving. True when they want to share it now. */
export async function askAfterSaving(game: MyGame): Promise<boolean> {
  if (answerFor(game) || !(await mayShare(game).catch(() => false))) return false;
  noteAnswer(game, "done");
  return ask({ title: "Only you can see this", line: `${game.name} is saved on this device. Share it with everyone, so other people can find it and play it?`, yes: "Share it", no: "Not now" });
}

/** Up now, so a look at the moves and back doesn't lose it. */
const up = new Set<string>();

/** One quiet line after a game on a board they made. In the place of the heart and the comment,
 *  which a game nobody else has doesn't have yet. */
export function ShareMineLine({ game, className }: { game: MyGame | null; className?: string }) {
  const [show, setShow] = useState(false);
  const key = game ? namesOf(game).join() : "";
  useEffect(() => {
    setShow(up.has(key));
    if (!game || up.has(key) || answerFor(game) === "done") return;
    let alive = true;
    mayShare(game).then((may) => {
      if (!alive || !may) return;
      noteAnswer(game, "done"); // once, whether they answer or not
      up.add(key);
      setShow(true);
    }).catch(() => { /* the game is over either way */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!game || !show) return null;
  const close = () => { up.delete(key); setShow(false); };
  return (
    <div className={cn("space-y-1.5 border-t pt-3 text-center animate-in fade-in duration-300 motion-reduce:animate-none", className)}>
      <p className="text-sm text-muted-foreground">You made this one, and only you have it. Want other people to play it too?</p>
      <div className="flex justify-center gap-1">
        <Button variant="secondary" size="sm" className="min-h-11" onClick={() => { close(); openShareMine(game); }}><Share2 /> Share it</Button>
        <Button variant="ghost" size="sm" className="min-h-11 text-muted-foreground" onClick={close}>Not now</Button>
      </div>
    </div>
  );
}

/** "Share this game too", for an open challenge with a game they made. Anyone in the lobby can
 *  see that game already, so it comes ticked. Not for a guest, who couldn't share. */
export function useShareToo(game: MyGame | null, open: boolean) {
  const { shareNow } = useShareNow();
  const [can, setCan] = useState(false);
  const [ticked, setTicked] = useState(true);
  const before = useRef<ReturnType<typeof answerFor>>(undefined);
  const key = game ? namesOf(game).join() : "";
  useEffect(() => {
    setCan(false);
    if (!open || !game) return;
    let alive = true;
    void (async () => {
      if (!(await getAccountUser()) || !(await mayShare(game)) || !alive) return;
      // Someone who said no to this one before turns it on themselves.
      before.current = answerFor(game);
      setTicked(!before.current);
      setCan(true);
    })().catch(() => { /* the challenge doesn't need it */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, open]);

  /** Call once the challenge is up. It stays up whatever happens here. */
  const posted = () => {
    if (!can || !game) return;
    if (!ticked) { if (!before.current) noteAnswer(game, "later"); return; }
    setCan(false);
    shareNow(game).then(
      () => toast.success(`${game.name} is shared too`, { description: "Change its guide or its words under Create." }),
      (e) => toast.error(`Your challenge is up, but ${game.name} wasn't shared`, { description: e instanceof Error ? e.message : "You can share it under Create." }),
    );
  };

  const box = can ? (
    <label className="prism-panel flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm">
      <Checkbox checked={ticked} onCheckedChange={(v) => setTicked(v === true)} className="mt-0.5" />
      <span>
        <span className="font-medium">Share this game too, so anyone can play it</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">It goes in the feed on Home, with a guide we write for you. Your challenge goes up either way.</span>
      </span>
    </label>
  ) : null;
  return { box, posted };
}
