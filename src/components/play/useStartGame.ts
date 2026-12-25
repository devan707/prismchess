import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { CreatedGame } from "@/components/multiplayer/InviteReady";
import { findOpenGames } from "@/lib/chess-pairing.functions";
import { drawColor, isElsewhere, timeControlOf, type ChessSetup } from "@/lib/chess-setup";
import { ensurePlayer, getAccountUser, GuestsOffError, isGuestUser } from "@/lib/guest";
import { createChallenge, joinMatch } from "@/lib/multiplayer.functions";
import { useSendPictures } from "@/lib/own-pictures";
import { useShareToo } from "@/components/designer/ShareAsk";
import { mineOf, noteHosted } from "@/lib/share-ask";
import { putOnBoard, type PlayableGame } from "@/lib/playable";

/** The server's own sentence, or a plain one when it answered with a list of field problems. */
const plainError = (e: unknown) =>
  e instanceof Error && e.message && !/^\s*[[{]/.test(e.message) ? e.message : "Couldn't start the game. Try again.";

/** Starts a game from the choices on its setup screen. */
export function useStartGame(game: PlayableGame, opponent: ChessSetup["opponent"]) {
  const navigate = useNavigate();
  const create = useServerFn(createChallenge);
  const find = useServerFn(findOpenGames);
  const join = useServerFn(joinMatch);
  const sendPictures = useSendPictures();
  const [busy, setBusy] = useState(false);
  const mine = useMemo(() => mineOf(game), [game]);
  // Anyone can see a game in the lobby, so a game they made can go to everyone with it.
  const shareToo = useShareToo(mine, opponent === "online");
  const [invite, setInvite] = useState<CreatedGame | null>(null);

  const name = game.name.trim().slice(0, 80) || "Custom game";

  const signIn = () => navigate({ to: "/auth", search: { redirect: window.location.pathname + window.location.search } as never });
  const board = (matchId: string) => navigate({ to: "/multiplayer/$matchId", params: { matchId } });
  const post = async (s: ChessSetup, visibility: "link" | "public") => {
    const made = await create({
      data: {
        design: (await sendPictures(game.design)) as unknown as Record<string, unknown>,
        designName: name,
        timeControl: timeControlOf(s),
        hostColor: drawColor(s.color),
        visibility,
      },
    });
    if (mine) noteHosted(made.id, mine);
    if (visibility === "public") shareToo.posted();
    return made;
  };

  const here = (s: ChessSetup) => {
    putOnBoard(game, s);
    navigate({ to: "/play" });
  };

  const withFriend = async (s: ChessSetup) => {
    const player = await ensurePlayer();
    const res = await post(s, "link");
    setInvite({
      id: res.id,
      url: `${window.location.origin}/multiplayer/join/${encodeURIComponent(res.shareToken)}`,
      name,
      public: false,
      guest: isGuestUser(player),
    });
  };

  const online = async (s: ChessSetup) => {
    if (!(await getAccountUser())) {
      toast.message("Playing people online needs a free account.");
      signIn();
      return;
    }
    const { mine, open } = await find({ data: { design: game.design, timeControl: timeControlOf(s), color: s.color } });
    for (const { id: matchId } of open) {
      try {
        await join({ data: { matchId } });
        return board(matchId);
      } catch {
        // Someone else sat down first, or one of the two blocked the other. Try the next one.
      }
    }
    board(mine ?? (await post(s, "public")).id);
  };

  const start = async (s: ChessSetup) => {
    if (busy) return;
    if (!isElsewhere(s.opponent)) return here(s);
    setBusy(true);
    try {
      await (s.opponent === "friend" ? withFriend(s) : online(s));
    } catch (e) {
      if (e instanceof GuestsOffError) {
        toast.message("Make a free account to invite a friend.");
        signIn();
      } else toast.error(plainError(e));
    } finally {
      setBusy(false);
    }
  };

  return { start, busy, shareBox: shareToo.box, invite, closeInvite: () => setInvite(null) };
}
