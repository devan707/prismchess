import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";

const PICTURES = import.meta.glob<string>(["@/assets/menu/*.webp", "!**/page-*"], {
  eager: true,
  query: "?url",
  import: "default",
});

/** The menu picture for a built-in game, or a quest's or realm's cover. "menagerie-8" uses src/assets/menu/menagerie.webp. */
export function menuPicture(gameId: string): string | undefined {
  const quest = questOf(gameId) ?? realmOf(gameId);
  if (quest) return quest.cover;
  const name = gameId.replace(/-\d+$/, "");
  return Object.entries(PICTURES).find(([path]) => path.endsWith(`/menu/${name}.webp`))?.[1];
}

/** The picture of an online game: a shared game's own cover, or ours. */
export const pictureOf = (p: { builtin: string | null; cover: string | null }) => p.cover ?? (p.builtin ? menuPicture(p.builtin) : undefined);
