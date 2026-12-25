import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { PickSymbol } from "@/components/prompts/PickSymbol";
import { Reminder } from "@/components/prompts/Reminder";
import { Button } from "@/components/ui/button";
import type { Progress } from "@/lib/get-started";
import { toTryNext } from "@/lib/home";
import { isPieceAvatar } from "@/looks/avatar";
import { recentGames } from "@/lib/recent-games";

/** After someone's first game: a symbol to be known by, or the next game to try. */
export function FirstGame({ progress, onClose }: { progress: Progress; onClose: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  if (isPieceAvatar(picked)) {
    return (
      <Reminder title="That's you from now on" line="You can change it on your profile." onClose={onClose}>
        <span aria-hidden className="block h-14 w-14"><AvatarFace avatar={picked} /></span>
      </Reminder>
    );
  }
  if (picked) return <Reminder title={`${picked} That's you from now on`} line="You can change it on your profile." onClose={onClose} />;
  if (!progress.picture) {
    return (
      <Reminder title="That was your first game" line="Pick a symbol or a piece, so other players know you." onClose={onClose}>
        <PickSymbol onPicked={setPicked} onLeave={onClose} />
      </Reminder>
    );
  }
  const { game } = toTryNext(recentGames().map((g) => g.id), []);
  return (
    <Reminder title="That was your first game" line={`Want something different next? Try ${game.name}.`} onClose={onClose}>
      <Button asChild size="sm" variant="secondary" className="min-h-11" onClick={onClose}>
        <Link to="/v/$id" params={{ id: game.id }}>See {game.name}</Link>
      </Button>
    </Reminder>
  );
}
