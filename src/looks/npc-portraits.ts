/** The NPCs' own faces, cut from the drawings in src/assets/npcs/masters. Those are kept for later and
 *  never loaded. Nothing saved on a profile leads here, only who the account is, so no player can wear one. */
import blacksmith from "@/assets/npcs/blacksmith.webp";
import gatekeeper from "@/assets/npcs/gatekeeper.webp";
import jester from "@/assets/npcs/purple-jester.webp";
import type { NpcKey } from "@/lib/npcs";

export const NPC_PORTRAITS: Record<NpcKey, string> = { blacksmith, jester, gatekeeper };
