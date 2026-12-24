const PICTURES = import.meta.glob<string>(["@/assets/menu/*.webp", "!**/page-*"], {
  eager: true,
  query: "?url",
  import: "default",
});

/** The menu picture for a built-in game. "menagerie-8" uses src/assets/menu/menagerie.webp. */
export function menuPicture(gameId: string): string | undefined {
  const name = gameId.replace(/-\d+$/, "");
  return Object.entries(PICTURES).find(([path]) => path.endsWith(`/menu/${name}.webp`))?.[1];
}
