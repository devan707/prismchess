import { useNavigate } from "@tanstack/react-router";
import { EmailAsk } from "@/components/EmailAsk";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type PieceSavedPrompt =
  | { pieceName: string; ask: "email" | "setup" }
  /** `slug` is its page, when anyone can see it. */
  | { pieceName: string; ask: "next"; slug?: string };

/** After a new piece is saved: what to do with the first one, the email question,
 *  or the unfinished setup. */
export function PieceSavedDialog({ prompt, onDone }: { prompt: PieceSavedPrompt | null; onDone: () => void }) {
  const navigate = useNavigate();
  if (!prompt) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onDone(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">"{prompt.pieceName}" is saved</DialogTitle>
          <DialogDescription>
            {prompt.ask === "email" ? "It's in your library."
              : prompt.ask === "next" ? "Now put it in a game and play with it. Then share the game, so others can too."
              : "Pick a player name and finish your account. It takes a minute."}
          </DialogDescription>
        </DialogHeader>
        {prompt.ask === "email" ? (
          <EmailAsk audience="player" onClose={onDone} />
        ) : prompt.ask === "next" ? (
          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row">
            {prompt.slug
              ? <Button variant="outline" onClick={() => navigate({ to: "/pieces/$slug", params: { slug: prompt.slug! } })}>Share the piece</Button>
              : <Button variant="outline" onClick={() => navigate({ to: "/create" })}>Later</Button>}
            <Button onClick={onDone}>Put it in a game</Button>
          </DialogFooter>
        ) : (
          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row">
            <Button variant="outline" onClick={onDone}>Later</Button>
            <Button onClick={() => navigate({ to: "/onboarding", search: { redirect: "/sandbox?open=work" } as never })}>
              Finish my account
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
