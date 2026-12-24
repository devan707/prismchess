import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { updateNotificationPrefs } from "@/lib/profile.functions";

export type PieceSavedPrompt = { pieceName: string; ask: "email" | "setup" };

/** After a new piece is saved: ask once about email, or point to the unfinished setup. */
export function PieceSavedDialog({ prompt, onDone }: { prompt: PieceSavedPrompt | null; onDone: () => void }) {
  const navigate = useNavigate();
  const updatePrefs = useServerFn(updateNotificationPrefs);
  const [busy, setBusy] = useState(false);
  if (!prompt) return null;

  const accept = async () => {
    if (prompt.ask === "setup") {
      navigate({ to: "/onboarding", search: { redirect: "/sandbox" } as never });
      return;
    }
    setBusy(true);
    try {
      await updatePrefs({ data: { marketing_opt_in: true, community_updates_opt_in: true } });
      toast.success("You're on the list.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save that.");
    } finally {
      setBusy(false);
      onDone();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onDone(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">"{prompt.pieceName}" is saved</DialogTitle>
          <DialogDescription>
            {prompt.ask === "email"
              ? "Want an email when Prism Chess gets new pieces, games and features? You can stop anytime."
              : "Pick a player name and finish your account. It takes a minute."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-2 flex-col-reverse sm:flex-row">
          <Button variant="outline" onClick={onDone} disabled={busy}>
            {prompt.ask === "email" ? "No thanks" : "Later"}
          </Button>
          <Button onClick={accept} disabled={busy}>
            {prompt.ask === "email" ? "Yes, email me" : "Finish my account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
