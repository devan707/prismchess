import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { boardCode, forAccount, loadTraining, mergeTraining, saveTraining } from "@/game/ai/training";
import type { Design } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { getMyOpponent, keepMyOpponent } from "@/lib/opponent.functions";

/** Keeps a player's trained opponent the same on all their devices. A game in the builder that isn't saved stays here.
 *  `turn` goes up when something newer came from their account. */
export function useMyOpponent(id: string, design: Design) {
  const get = useServerFn(getMyOpponent), keep = useServerFn(keepMyOpponent);
  const [turn, setTurn] = useState(0), [paid, setPaid] = useState(false);
  const board = boardCode(design), kept = /^(builtin|published|saved):/.test(id);

  const save = useCallback(async () => {
    if (!kept || !(await getAccountUser())) return;
    await keep({ data: { game: id, training: { ...forAccount(loadTraining(id, design)) } } });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `board` stands for the design
  }, [id, board, kept, keep]);

  useEffect(() => {
    let here = true;
    void (async () => {
      if (!(await getAccountUser())) return;
      const got = await get({ data: { game: kept ? id : null } });
      if (!here) return;
      setPaid(got.paid);
      if (!kept) return;
      const own = loadTraining(id, design), all = got.training ? mergeTraining(own, got.training) : own;
      if (got.training && all.at !== own.at) { saveTraining(id, all, all.at); setTurn((n) => n + 1); }
      if (all.at > (got.training?.at ?? 0)) await keep({ data: { game: id, training: { ...forAccount(all) } } });
    })().catch(() => { /* offline: what's on this device counts */ });
    return () => { here = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `board` stands for the design
  }, [id, board, kept, get, keep]);

  return { turn, paid, setPaid, save };
}
