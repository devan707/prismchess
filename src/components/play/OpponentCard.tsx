import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { PracticePanel } from "@/components/designer/PracticePanel";
import { OpponentFace } from "./OpponentFace";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { keepOfficial, officialFor } from "@/game/ai/official";
import { stopPractice } from "@/game/ai/practice-run";
import { boardCode, loadTraining, opponentFace, opponentInWords, opponentName } from "@/game/ai/training";
import { useMyOpponent } from "@/hooks/useMyOpponent";
import { getAccountUser } from "@/lib/guest";
import { getGameOpponent } from "@/lib/opponent.functions";
import type { PlayableGame } from "@/lib/playable";

/** The computer opponent for this game: who it is, and a way to make it your own. */
export function OpponentCard({ game }: { game: PlayableGame }) {
  const fetchOpponent = useServerFn(getGameOpponent);
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState(false);
  const [words, setWords] = useState("");
  const [name, setName] = useState<string>();
  const [face, setFace] = useState<string>();
  const { turn } = useMyOpponent(game.id, game.design);
  const gameId = game.id.startsWith("published:") ? game.id.slice("published:".length) : null;

  // Read after the page is up, because the server doesn't know what's on this device.
  useEffect(() => {
    const say = () => {
      const came = officialFor(game.id);
      const fits = came?.board === boardCode(game.design) ? came : null;
      setName(opponentName(game.id));
      setFace(opponentFace(game.id));
      setWords(opponentInWords(loadTraining(game.id, game.design), fits));
    };
    say();
    if (!gameId) return;
    let here = true;
    fetchOpponent({ data: { gameId } })
      .then((o) => {
        keepOfficial(game.id, o);
        if (here) say();
      })
      .catch(() => {
        /* offline: the last one this device saw still plays */
      });
    getAccountUser()
      .then((u) => here && setMine(!!u && u.id === game.makerId))
      .catch(() => {});
    return () => {
      here = false;
    };
    // `open` reads it again after practicing.
  }, [game, gameId, fetchOpponent, open, turn]);
  useEffect(() => stopPractice, []);

  return (
    <section className="space-y-2">
      <h2 className="title-section">Your opponent</h2>
      <Card className="flex items-center justify-between gap-3 p-3">
        <span className="h-12 w-12 shrink-0"><OpponentFace face={face} /></span>
        <div className="min-w-0 flex-1 space-y-0.5 text-sm [overflow-wrap:anywhere]">
          {name && <p className="title-card">{name}</p>}
          <p className="text-muted-foreground">{words}</p>
        </div>
        <Button variant="outline" className="shrink-0" onClick={() => setOpen(true)}>
          Make it yours
        </Button>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Make it yours</DialogTitle>
            <DialogDescription>
              {mine ? `Your opponent for ${game.name}. Only you get what you change here, until you put it in the game.` : `Your own opponent for ${game.name}. What you change here is only for you.`}
            </DialogDescription>
          </DialogHeader>
          <PracticePanel
            id={game.id}
            design={game.design}
            shipTo={mine && gameId ? { gameId, name: game.name } : null}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
