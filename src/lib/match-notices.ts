import type { SoundName } from "@/audio/sounds";

/** Said in the page when a notice came in or was read, so the bell looks again. */
export const NOTICES_CHANGED = "pc:notices";

/** The game a page or link is about, if it is one. */
export const gameOnPage = (path: string) => /^\/multiplayer\/([0-9a-f-]{36})\/?$/.exec(path)?.[1] ?? null;

/** What is heard with a notice. The rest come quietly. */
export const SOUND_OF: Record<string, SoundName | undefined> = {
  match_joined: "joined",
  match_challenge: "joined",
  match_ready: "ready",
  match_started: "ready",
};

/** Older news stays in the bell. */
const FRESH_MS = 10 * 60 * 1000;
export const isFreshNotice = (n: { kind: string; read_at: string | null; created_at: string }, now = Date.now()) =>
  n.kind.startsWith("match_") && !n.read_at && now - Date.parse(n.created_at) < FRESH_MS;

export interface GameRow {
  id: string;
  design_name: string;
  host_id: string;
  guest_id: string | null;
  host_color: string;
  status: string;
  turn: string;
}

/** Whether a change to a game means it's this player's turn: it started, or the other one moved. */
export function isYourTurnNow(g: GameRow, me: string): boolean {
  if (g.status !== "active") return false;
  const mine = me === g.host_id ? g.host_color : me === g.guest_id ? (g.host_color === "w" ? "b" : "w") : null;
  return mine === g.turn;
}
