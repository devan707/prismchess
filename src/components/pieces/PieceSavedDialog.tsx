import { useNavigate } from "@tanstack/react-router";
import { EmailAsk } from "@/components/EmailAsk";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export type PieceSavedPrompt = { pieceName: string; ask: "email" | "setup" };

/** After a new piece is saved: ask about email, or point to the unfinished setup. */
export function PieceSavedDialog({ prompt, onDone }: { prompt: PieceSavedPrompt | null; onDone: () => void }) {
  const navigate = useNavigate();
  if (!prompt) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onDone(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">"{prompt.pieceName}" is saved</DialogTitle>
          <DialogDescription>
            {prompt.ask === "email" ? "It's in your library." : "Pick a player name and finish your account. It takes a minute."}
          </DialogDescription>
        </DialogHeader>
        {prompt.ask === "email" ? (
          <EmailAsk audience="player" onClose={onDone} />
        ) : (
          <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row">
            <Button variant="outline" onClick={onDone}>Later</Button>
            <Button onClick={() => navigate({ to: "/onboarding", search: { redirect: "/sandbox" } as never })}>
              Finish my account
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
