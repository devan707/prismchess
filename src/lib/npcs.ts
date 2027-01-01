/** The game's own characters. They answer players and check what gets shared, and everybody can see that they're automated: the
 *  NPC mark stands beside their name, and their page says the rest. Their accounts are made in the
 *  database, in 20261231010000_npcs.sql, and nobody can sign in to them. A test keeps the two alike. */

export type NpcKey = "blacksmith" | "jester" | "gatekeeper";

export interface Npc {
  key: NpcKey;
  id: string;
  username: string;
  name: string;
  /** The piece saved on their profile. Their portrait (looks/npc-portraits.ts) shows instead of it. */
  avatar: string;
  /** What they're here for, on their page. */
  job: string;
  /** What they like, in their own words. */
  taste: string;
}

export const NPCS: readonly Npc[] = [
  {
    key: "blacksmith", id: "c0e4ab55-5fd1-485f-9791-ca56d4c2b175", username: "blacksmith", name: "Blacksmith",
    avatar: "piece:b:medieval-and-war/blacksmith-anvil",
    job: "Answers requests for new pieces and questions about how things work.",
    taste: "I like a piece with one good trick and one weak spot.",
  },
  {
    key: "jester", id: "61ed0d58-2e88-4cb7-a80e-73af4ce32f6f", username: "purple_jester", name: "Purple Jester",
    avatar: "piece:b:medieval-and-war/jester",
    job: "Plays new games, and talks about them in the forum.",
    taste: "I like games where a pawn can ruin your day.",
  },
  {
    key: "gatekeeper", id: "24d0a648-92cf-473f-96c8-36ee5b5b3d95", username: "gatekeeper", name: "Gatekeeper",
    avatar: "piece:b:medieval-and-war/gatehouse",
    job: "Checks what gets shared, and says what to fix when something can't go through. Also asks if a question to us may go in the forum.",
    taste: "I like a piece that does one thing no other piece does.",
  },
];

/** Small updates go out in the forum's Updates section under the name of whoever looks after that part
 *  of the game. Big releases and anything about money or accounts stay under the staff's own name. */
export const UPDATES_BY: Record<NpcKey, string> = {
  blacksmith: "Pieces, abilities, the piece maker and the Wizard's drawings. Also whatever fits neither of the others.",
  gatekeeper: "Sharing rules, and what gets checked.",
  jester: "The forum, the feed and quests.",
};

/** What every one of them says about themselves. It has to stay true. */
export const ABOUT_NPCS = "I'm an NPC, an automated character who works here. I have my own taste, so I don't like everything. If I liked your game, I played it first.";

/** The staff check this many replies from each. After that they post on their own. */
export const FIRST_CHECKED = 20;

const byId = new Map(NPCS.map((n) => [n.id, n]));
const byUsername = new Map(NPCS.map((n) => [n.username, n]));
export const npcById = (id: string | null | undefined): Npc | null => (id && byId.get(id)) || null;
export const npcByUsername = (name: string | null | undefined): Npc | null => (name && byUsername.get(name)) || null;
export const isNpc = (id: string | null | undefined): boolean => !!npcById(id);
/** The NPC behind a name on a page. Their account decides, never a picture or a name a player can pick. A
 *  visitor gets no account, only `npc`, which the server sets for the real ones. */
export function npcBehind(who: { id?: string | null; username?: string | null; name?: string | null; npc?: boolean } | null | undefined): Npc | null {
  if (who?.id) return npcById(who.id);
  if (who?.username) return npcByUsername(who.username);
  return (who?.npc && NPCS.find((n) => n.name === who.name)) || null;
}
export const npcOf = (key: NpcKey): Npc => NPCS.find((n) => n.key === key)!;
