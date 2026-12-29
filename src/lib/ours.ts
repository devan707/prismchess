import { BUILTIN_GAMES } from "@/game/library";
import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";

/** One of our own, by the id players like it and talk about it under: a built-in game, a quest or a realm. */
export function oursOf(id: string | null | undefined): { id: string; name: string; description: string } | null {
  const game = BUILTIN_GAMES.find((g) => g.id === id);
  if (game) return { id: game.id, name: game.name, description: game.description };
  const story = questOf(id ?? "") ?? realmOf(id ?? "");
  return story ? { id: story.id, name: story.name, description: story.line } : null;
}
