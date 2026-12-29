import { useState } from "react";
import { useKeepGame } from "@/components/designer/useKeepGame";
import { noteShared } from "@/game/library";
import { buildBaseTutorial } from "@/game/tutorials";
import { madeFrom, rememberMade, wishOf } from "@/lib/make-draft";
import { aboutOf, noteAnswer, type MyGame } from "@/lib/share-ask";

/** Whether the Wizard made it, and what they asked him for unless they'd rather not say. */
export const hisWish = (savedId: string | undefined, show: boolean) => {
  const wish = wishOf(savedId);
  return wish === null ? {} : { wizard: true, wish: show && wish ? wish : null };
};

/** Shares a game someone made as it is, with the guide it has or the one the game writes itself. */
export function useShareNow() {
  const keep = useKeepGame();
  const [busy, setBusy] = useState(false);
  const shareNow = async (g: MyGame, showWish = true) => {
    setBusy(true);
    try {
      const words = { name: g.name.trim().slice(0, 80) || "Custom game", description: aboutOf(g) };
      const res = await keep.share(words, g.design, g.tutorial ?? buildBaseTutorial({ ...words, design: g.design }), { remixedFromId: g.remixedFromId, ...hisWish(g.savedId, showWish) });
      noteAnswer(g, "done");
      if (g.savedId) {
        noteShared(g.savedId, res.id);
        const template = madeFrom(g.savedId);
        if (template) rememberMade(res.id, template);
      }
      return res;
    } finally {
      setBusy(false);
    }
  };
  return { keep, shareNow, busy };
}
