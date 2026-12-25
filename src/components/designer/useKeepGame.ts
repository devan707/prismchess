import { useServerFn } from "@tanstack/react-start";
import { loadSavedGames, saveSavedGame } from "@/game/library";
import { PIECE_LIBRARY, STANDARD_PIECE_IDS } from "@/game/pieces";
import { buildBaseTutorial, type GameTutorial } from "@/game/tutorials";
import type { Design, PieceDef } from "@/game/types";
import { useSendPictures } from "@/lib/own-pictures";
import { publishGame } from "@/lib/social.functions";
import { generateGameTutorial } from "@/lib/tutorial.functions";

const defOf = (d: Design, id: string): PieceDef | undefined => d.customPieces.find((p) => p.id === id) ?? PIECE_LIBRARY[id];
const kinds = (d: Design) => [...new Set(d.placements.map((p) => p.pieceId))];

/** The pieces in the game, for the writer of descriptions and tutorials: "P=Pawn, K=King, …" */
export const pieceLegend = (d: Design) => kinds(d).map((id) => `${id}=${defOf(d, id)?.name ?? id}`).join(", ");

interface Words { name: string; description: string }

/** Saving a game on this device and sharing it with everyone, the same from the
 *  simple page and the full editor. */
export function useKeepGame() {
  const write = useServerFn(generateGameTutorial);
  const publish = useServerFn(publishGame);
  const sendPictures = useSendPictures();

  /** A written tutorial if we can get one, or the plain one built from the pieces. */
  const tutorialFor = async ({ name, description }: Words, design: Design): Promise<GameTutorial> => {
    try {
      const res = await write({
        data: {
          name,
          description,
          pieceLegend: pieceLegend(design),
          rows: design.rows,
          cols: design.cols,
          customPieces: kinds(design)
            .filter((id) => !STANDARD_PIECE_IDS.includes(id))
            .map((id) => ({ id, name: defOf(design, id)?.name ?? id, description: defOf(design, id)?.description })),
        },
      });
      if (res.ok) return { slides: res.slides, generatedBy: "ai" };
    } catch {
      // The plain one below will do.
    }
    return { ...buildBaseTutorial({ name, description, design }), generatedBy: "fallback" };
  };

  /** `id` is the saved game to write over. Without one it's a new game. */
  const keepHere = (words: Words, design: Design, opts: { id?: string; tutorial?: GameTutorial } = {}) => {
    const tutorial = opts.tutorial ?? buildBaseTutorial({ ...words, design });
    const game = saveSavedGame(words.name, design, { description: words.description, tutorial, id: opts.id });
    if (!loadSavedGames().some((g) => g.id === game.id && g.createdAt === game.createdAt)) {
      throw new Error("There's no room left on this device. Delete a game you saved, or use fewer pictures of your own.");
    }
    return game;
  };

  const share = async (words: Words, design: Design, ids: { gameId?: string | null; remixedFromId?: string | null } = {}) => {
    const [tutorial, sent] = await Promise.all([tutorialFor(words, design), sendPictures(design)]);
    return publish({
      data: {
        ...words,
        gameId: ids.gameId ?? null,
        design: sent as unknown as Record<string, unknown>,
        tutorial: tutorial as unknown as Record<string, unknown>,
        // Only a brand-new listing keeps the link to the game it came from.
        remixedFromId: ids.gameId ? null : (ids.remixedFromId ?? null),
      },
    });
  };

  return { tutorialFor, keepHere, share };
}
