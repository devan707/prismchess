import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { open3D } from "@/board3d/prefs";
import type { CreatedGame } from "@/components/multiplayer/InviteReady";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { STANDARD_ID, STANDARD_NAME, standardDesign } from "@/game/standard";
import { findOpenChess } from "@/lib/chess-pairing.functions";
import { drawColor, timeControlOf, type ChessSetup } from "@/lib/chess-setup";
import { ensurePlayer, getAccountUser, GuestsOffError, isGuestUser } from "@/lib/guest";
import { createChallenge, joinMatch } from "@/lib/multiplayer.functions";

/** The server's own sentence, or a plain one when it answered with a list of field problems. */
const plainError = (e: unknown) =>
  e instanceof Error && e.message && !/^\s*[[{]/.test(e.message) ? e.message : "Couldn't start the game. Try again.";

/** Starts normal chess from the choices on the Chess screen. deep: from 3D chess, so the game
 *  opens on the 3D board and leaves the player's usual board alone. */
export function useStartChess(deep = false) {
  const navigate = useNavigate();
  const create = useServerFn(createChallenge);
  const find = useServerFn(findOpenChess);
  const join = useServerFn(joinMatch);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<CreatedGame | null>(null);

  const signIn = () => navigate({ to: "/auth", search: { redirect: deep ? "/3d-chess" : "/chess" } as never });
  const board = (matchId: string) => {
    if (deep) open3D(matchId);
    return navigate({ to: "/multiplayer/$matchId", params: { matchId } });
  };
  const post = (s: ChessSetup, visibility: "link" | "public") =>
    create({
      data: {
        design: standardDesign() as unknown as Record<string, unknown>,
        designName: STANDARD_NAME,
        timeControl: timeControlOf(s),
        hostColor: drawColor(s.color),
        visibility,
      },
    });

  const withComputer = (s: ChessSetup) => {
    saveDesign(standardDesign());
    const game = deep ? `computer:${Date.now()}` : undefined;
    if (game) open3D(game);
    saveCurrentMeta({ id: `builtin:${STANDARD_ID}`, name: STANDARD_NAME, setup: s, board: game });
    navigate({ to: "/play" });
  };

  const withFriend = async (s: ChessSetup) => {
    const player = await ensurePlayer();
    const res = await post(s, "link");
    if (deep) open3D(res.id);
    setInvite({
      id: res.id,
      url: `${window.location.origin}/multiplayer/join/${encodeURIComponent(res.shareToken)}`,
      name: STANDARD_NAME,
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
    const { mine, open } = await find({ data: { timeControl: timeControlOf(s), color: s.color } });
    for (const matchId of open) {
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
    if (s.opponent === "computer") return withComputer(s);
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

  return { start, busy, invite, closeInvite: () => setInvite(null) };
}
