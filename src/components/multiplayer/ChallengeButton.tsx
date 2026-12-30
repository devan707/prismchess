import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Swords } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { getAccountUser } from "@/lib/guest";
import { makerOf, playSomeone } from "@/lib/maker-challenge.functions";
import { joinMatch } from "@/lib/multiplayer.functions";

export interface ToPlay { kind: "game" | "builtin"; id: string }

/** Who to challenge at a shared game. Undefined while we look, null when there's nobody: it's one of
 *  ours, or their own. */
export function useMaker(game: ToPlay | null | undefined): { name: string } | null | undefined {
  const [maker, setMaker] = useState<{ name: string } | null | undefined>();
  const id = game?.kind === "game" ? game.id : null;
  useEffect(() => {
    setMaker(id ? undefined : null);
    if (!id) return;
    let alive = true;
    Promise.all([makerOf({ data: { game: id } }), getAccountUser().catch(() => null)])
      .then(([m, me]) => { if (alive) setMaker(m && m.id !== me?.id ? { name: m.name } : null); })
      .catch(() => { if (alive) setMaker(null); });
    return () => { alive = false; };
  }, [id]);
  return maker;
}

/** One tap to a game with a person, at 3 days a move: nobody has to be here at the same time. With
 *  `maker` it goes to whoever made the game first, and to everyone a day later. */
export function ChallengeButton({ game, maker, from, ...button }: {
  game: ToPlay;
  maker?: { name: string } | null;
  /** Where to come back to after making an account. */
  from: string;
} & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const navigate = useNavigate();
  const play = useServerFn(playSomeone), join = useServerFn(joinMatch);
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true);
    try {
      if (!(await getAccountUser())) {
        toast.message("Playing people needs a free account.");
        await navigate({ to: "/auth", search: { redirect: from } as never });
        return;
      }
      const skip: string[] = [];
      for (;;) {
        const { id, how } = await play({ data: { game, maker: !!maker, skip } });
        // Someone else can sit down a moment earlier. Then there may be another one, or we post it.
        if (how === "join" && !(await join({ data: { matchId: id } }).then(() => true, () => false)) && skip.length < 5) { skip.push(id); continue; }
        if (how === "join") toast.success("Someone was waiting to play this. Your game is on.");
        await navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
        return;
      }
    } catch (e) {
      toast.error(e instanceof Error && !/^\s*[[{]|Unauthorized/.test(e.message) ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" {...button} disabled={busy} onClick={() => void go()}>
      <Swords /> <span className="truncate">{busy ? "One moment…" : maker ? `Challenge ${maker.name}` : "Play a person"}</span>
    </Button>
  );
}
