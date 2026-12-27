import { loadCurrentMeta, loadDesign, saveCurrentMeta, saveDesign } from "@/game/design";
import { BUILTIN_GAMES, loadSavedGames, tutorialForBuiltin, tutorialForSaved } from "@/game/library";
import { designKey } from "@/game/design-key";
import { isStandardChess, STANDARD_ID } from "@/game/standard";
import type { GameTutorial } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { menuPicture } from "@/components/menuPicture";
import type { ChessSetup } from "@/lib/chess-setup";
import { getPublishedGame } from "@/lib/social.functions";
import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";

/** A game someone can start, wherever it came from. */
export interface PlayableGame {
  /** builtin:…, saved:… or published:…. Anything else is only on the board, not kept. */
  id: string;
  name: string;
  description?: string;
  design: Design;
  tutorial?: GameTutorial;
  cover?: string | null;
  /** For a game they made: its copy on this device, and the game it came from. */
  savedId?: string;
  remixedFromId?: string | null;
  /** Its own page, with the story and the comments. */
  page?: string;
  by?: string | null;
  /** The account that made it, for a shared game. */
  makerId?: string;
  /** The game it was made from, for a remix. */
  remixOf?: { name: string; by: string | null } | null;
}

export const STANDARD_GAME = `builtin:${STANDARD_ID}`;

/** Where to choose who to play, how fast and which color. A quest has its own start, and a realm its map.
 *  Spread it into a Link or navigate. */
export function startOf(id: string) {
  const ours = id.startsWith("builtin:") ? id.slice(8) : "";
  return (questOf(ours) ? { to: `/quests/${ours}` } : realmOf(ours) ? { to: `/realms/${ours}` } : id === STANDARD_GAME ? { to: "/chess" } : { to: "/start", search: { game: id } }) as { to: "/start"; search: { game: string } };
}

/** Finds a game by its id. A shared one answers to its link name too. Null when it's gone. */
export async function findPlayable(id: string): Promise<PlayableGame | null> {
  const at = id.indexOf(":");
  const [kind, rest] = [id.slice(0, at), id.slice(at + 1)];
  if (kind === "builtin") {
    const g = BUILTIN_GAMES.find((x) => x.id === rest);
    return g
      ? { id, name: g.name, description: g.description, design: g.build(), tutorial: tutorialForBuiltin(g), cover: menuPicture(g.id), page: `/v/${g.id}` }
      : null;
  }
  if (kind === "saved") {
    const g = loadSavedGames().find((x) => x.id === rest);
    return g ? { id, name: g.name, description: g.description, design: g.design, tutorial: tutorialForSaved(g), savedId: g.id, remixedFromId: g.remixedFromId } : null;
  }
  if (kind === "published") {
    const res = await getPublishedGame({ data: { slug: rest } });
    if (!res) return null;
    const { game, author, remixedFrom: from } = res;
    return {
      id: `published:${game.id}`,
      name: game.name,
      description: game.description,
      design: game.design as unknown as Design,
      tutorial: (game.tutorial as unknown as GameTutorial) ?? undefined,
      cover: game.cover_url,
      page: `/g/${game.slug}`,
      by: author ? (author.display_name ?? author.username) : null,
      makerId: game.author_id,
      remixOf: from && { name: from.name, by: from.author ? (from.author.display_name ?? from.author.username) : null },
    };
  }
  // A board from the sandbox or the forum, put there by whoever sent the player here.
  const meta = loadCurrentMeta();
  const design = loadDesign();
  return meta?.id === id && design
    ? { id, name: meta.name, description: meta.description, design, tutorial: meta.tutorial as GameTutorial | undefined, savedId: meta.savedId, remixedFromId: meta.remixedFromId }
    : null;
}

/** Puts a game on the board. `setup` is what the player chose; without it the
 *  board sends them to choose first. */
export function putOnBoard(g: Pick<PlayableGame, "id" | "name" | "description" | "design" | "tutorial" | "savedId" | "remixedFromId">, setup?: ChessSetup) {
  saveDesign(g.design);
  saveCurrentMeta({ id: g.id, name: g.name, description: g.description, tutorial: g.tutorial, setup, savedId: g.savedId, remixedFromId: g.remixedFromId });
}

/** The same game against the computer, from its setup screen. One of ours comes with its guide. */
export function playVersusComputer(g: { id: string; name: string; design: Design }) {
  if (isStandardChess(g.design)) return startOf(STANDARD_GAME);
  const key = designKey(g.design);
  const ours = BUILTIN_GAMES.find((x) => x.name === g.name && designKey(x.build()) === key);
  if (ours) return startOf(`builtin:${ours.id}`);
  putOnBoard(g);
  return startOf(g.id);
}
