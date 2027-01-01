import type { NpcKey } from "@/lib/npcs";

/** The Jester and the Blacksmith are he, the Gatekeeper is it. */
export const HE_IS: Record<NpcKey, { he: string; He: string; him: string }> = {
  jester: { he: "he", He: "He", him: "him" },
  blacksmith: { he: "he", He: "He", him: "him" },
  gatekeeper: { he: "it", He: "It", him: "it" },
};
/** What went wrong, in the server's words. A failed check of what was typed comes as a list. */
export function whatWentWrong(e: unknown): string {
  const said = e instanceof Error ? e.message : "";
  if (!said.startsWith("[")) return said || "That didn't work. Try again.";
  try { return (JSON.parse(said) as { message: string }[])[0]?.message ?? ""; } catch { return "That didn't work. Try again."; }
}
