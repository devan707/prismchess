import { questOf } from "@/quests/quests";
import { realmOf } from "@/quests/realms";

const PICTURES = import.meta.glob<string>(["@/assets/menu/*.webp", "!**/page-*"], {
  eager: true,
  query: "?url",
  import: "default",
});

/** The same pictures on a light stage, for the light theme. */
const LIGHT = import.meta.glob<string>("@/assets/menu/light/*.webp", { eager: true, query: "?url", import: "default" });
const lightOnes = new Map(Object.entries(PICTURES).map(([path, url]) => [url, LIGHT[path.replace("/menu/", "/menu/light/")]]));

/** The light version of a picture `menuPicture` gave. A player's or a quest's picture has none. */
export const lightOf = (picture: string): string | undefined => lightOnes.get(picture);

/** The menu picture for a built-in game, or a quest's or realm's cover. "menagerie-8" uses src/assets/menu/menagerie.webp. */
export function menuPicture(gameId: string): string | undefined {
  const quest = questOf(gameId) ?? realmOf(gameId);
  if (quest) return quest.cover;
  const name = gameId.replace(/-\d+$/, "");
  return Object.entries(PICTURES).find(([path]) => path.endsWith(`/menu/${name}.webp`))?.[1];
}

/** The picture of an online game: a shared game's own cover, or ours. */
export const pictureOf = (p: { builtin: string | null; cover: string | null }) => p.cover ?? (p.builtin ? menuPicture(p.builtin) : undefined);
