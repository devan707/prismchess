import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ask } from "@/components/ui/ask";
import { loadUserPresets } from "@/game/design";
import { findTemplate } from "@/game/templates";
import type { GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { loadDraft, madeFrom, saveDraft, type MakeDraft } from "@/lib/make-draft";
import { getMyPublishedGame } from "@/lib/social.functions";

/** For Edit: puts a game that was made from a template back on that page.
 *  Gives the template to open, "stay" when the player would rather keep what's there,
 *  or null for a game that belongs in the full editor. */
export async function openWhereMade(gameId: string, load: () => Promise<MakeDraft | null>): Promise<{ template: string } | "stay" | null> {
  const id = madeFrom(gameId);
  const template = id && findTemplate(id, loadUserPresets());
  if (!template) return null;
  const there = loadDraft(template.id);
  if (there && !there.kept) {
    // Changes to this very game that weren't saved yet are what they want back.
    if (there.savedId === gameId || there.sharedId === gameId) return { template: template.id };
    const go = await ask({
      title: `Replace ${there.name.trim() || "the game you started"}?`,
      line: `It was started from ${template.name} too, and has changes you haven't saved. Opening this one takes its place.`,
      yes: "Replace it",
      no: "Keep it",
      danger: true,
    });
    if (!go) return "stay";
  }
  const game = await load();
  return game && saveDraft(template.id, { ...game, kept: true }) ? { template: template.id } : null;
}

/** Edit for a game that was shared with everyone, from Create and from its own page. */
export function useEditShared() {
  const navigate = useNavigate();
  const fetchMine = useServerFn(getMyPublishedGame);
  return async (gameId: string) => {
    const made = await openWhereMade(gameId, async () => {
      const row = await fetchMine({ data: { gameId } });
      return row && {
        name: row.name,
        about: row.description || undefined,
        design: row.design as unknown as Design,
        guide: (row.tutorial as unknown as GameTutorial | null) ?? undefined,
        sharedId: gameId,
      };
    }).catch(() => null); // The full editor says what went wrong.
    if (made === "stay") return;
    if (made) void navigate({ to: "/make", search: made });
    else void navigate({ to: "/sandbox", search: { edit: gameId } as never });
  };
}
