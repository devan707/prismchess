import { GameDetails } from "@/components/play/GameDetails";
import { Button } from "@/components/ui/button";
import { challengeGame } from "@/lib/challenge-game";
import { shortTimeControl } from "@/lib/time-control";
import type { Challenge, useOpenChallenges } from "./useOpenChallenges";

/** The game someone is waiting to play, to look at before joining. */
export function ChallengeDetails({ challenge: c, lobby, onClose }: {
  challenge: Challenge;
  lobby: Pick<ReturnType<typeof useOpenChallenges>, "join" | "busy">;
  onClose: () => void;
}) {
  const side = c.mine === (c.color === "b") ? "White" : "Black";
  return (
    <GameDetails
      name={c.game}
      find={() => challengeGame(c.id)}
      gone="Someone else may have joined it."
      onClose={onClose}
      note={<p>{c.mine ? "Your challenge" : `${c.who ?? "A player"} is waiting`}. {shortTimeControl(c.time)}, and you play {side}.</p>}
      footer={!c.mine && (
        <Button
          className="h-12 w-full text-base"
          disabled={lobby.busy !== null}
          onClick={async () => { if (!(await lobby.join(c))) onClose(); }}
        >
          Join
        </Button>
      )}
    />
  );
}
