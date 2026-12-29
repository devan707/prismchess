import { useServerFn } from "@tanstack/react-start";
import { loadSavedGames, saveSavedGame } from "@/game/library";
import { movesInWords, rulesInWords } from "@/game/explain";
import { PIECE_LIBRARY } from "@/game/pieces";
import { buildBaseTutorial, fitGuide, specialPieces, type GameTutorial } from "@/game/tutorials";
import type { Design, PieceDef } from "@/game/types";
import { did } from "@/lib/levels";
import { useSendPictures } from "@/lib/own-pictures";
import type { Chest } from "@/lib/shards";
import { publishGame } from "@/lib/social.functions";
import { generateGameTutorial } from "@/lib/tutorial.functions";

const defOf = (d: Design, id: string): PieceDef | undefined => d.customPieces.find((p) => p.id === id) ?? PIECE_LIBRARY[id];
const kinds = (d: Design) => [...new Set(d.placements.map((p) => p.pieceId))];

/** Said when the shared copy was deleted since, or belongs to another account that
 *  used this device. The next share puts up a new one. */
export const SHARED_COPY_GONE = /not found|you published/i;
export const GONE_LINE = "The shared copy is gone. Share again to put up a new one.";

/** The pieces in the game, for the writer of descriptions and tutorials: "P=Pawn, K=King, …" */
export const pieceLegend = (d: Design) => kinds(d).map((id) => `${id}=${defOf(d, id)?.name ?? id}`).join(", ");

interface Words { name: string; description: string }

/** Saving a game on this device and sharing it with everyone, the same from the
 *  simple page and the full editor. */
export function useKeepGame() {
  const write = useServerFn(generateGameTutorial);
  const publish = useServerFn(publishGame);
  const sendPictures = useSendPictures();

  /** A guide written for this game. The first one comes with sharing it, another one takes shards. */
  const tutorialFor = async ({ name, description }: Words, design: Design, first = false): Promise<{ guide?: GameTutorial; error?: string; chest?: Chest }> => {
    try {
      const res = await write({
        data: {
          name,
          description,
          first,
          pieceLegend: pieceLegend(design),
          rows: design.rows,
          cols: design.cols,
          customPieces: specialPieces(design).slice(0, 20).map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description?.slice(0, 2000),
            moves: movesInWords(p)?.join(" ") ?? p.movementSummary?.slice(0, 2000),
          })),
          rules: rulesInWords(design),
        },
      });
      return res.ok ? { guide: fitGuide({ slides: res.slides, generatedBy: "ai" }, design), chest: res.chest } : res;
    } catch {
      return { error: "Couldn't write the guide right now. Try again." };
    }
  };

  /** `id` is the saved game to write over. Without one it's a new game. */
  const keepHere = (words: Words, design: Design, opts: { id?: string; tutorial?: GameTutorial; sharedId?: string; remixedFromId?: string | null } = {}) => {
    const tutorial = opts.tutorial ?? buildBaseTutorial({ ...words, design });
    const game = saveSavedGame(words.name, design, { ...opts, description: words.description, tutorial });
    if (!loadSavedGames().some((g) => g.id === game.id && g.createdAt === game.createdAt)) {
      throw new Error("There's no room left on this device. Delete a game you saved, or use fewer pictures of your own.");
    }
    return game;
  };

  const share = async (words: Words, design: Design, guide: GameTutorial, ids: { gameId?: string | null; remixedFromId?: string | null; wizard?: boolean; wish?: string | null } = {}) => {
    const tutorial = fitGuide(guide, design);
    const sent = await sendPictures(design);
    const shared = await publish({
      data: {
        ...words,
        gameId: ids.gameId ?? null,
        design: sent as unknown as Record<string, unknown>,
        tutorial: tutorial as unknown as Record<string, unknown>,
        // Only a brand-new listing keeps the link to the game it came from.
        remixedFromId: ids.gameId ? null : (ids.remixedFromId ?? null),
        wizard: ids.wizard,
        wish: ids.wish?.slice(0, 400),
      },
    });
    did("You shared a game");
    return shared;
  };

  return { tutorialFor, keepHere, share };
}
