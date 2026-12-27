import { BUILTIN_GAMES } from "@/game/library";
import { questOf } from "@/quests/quests";

/** One of our own, by the id players like it and talk about it under: a built-in game or a quest. */
export function oursOf(id: string | null | undefined): { id: string; name: string; description: string } | null {
  const game = BUILTIN_GAMES.find((g) => g.id === id);
  if (game) return { id: game.id, name: game.name, description: game.description };
  const quest = questOf(id ?? "");
  return quest ? { id: quest.id, name: quest.name, description: quest.line } : null;
}
