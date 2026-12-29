/** What a player won and hasn't seen yet: badges, a new level, a gift that arrived. The database
 *  hands each thing out once, so it's kept on this device until its screen has been up. */
import type { Thanks } from "@/lib/gifts";
import { shardNews, THEY_STAY, type Chest } from "@/lib/shards";

export interface RewardNews {
  who: string;
  badges: string[];
  level: { from: number; to: number; points: number } | null;
  /** Shards that came with them, and the size of the chest they go into. */
  won: Chest["won"];
  size: number;
  gift: Pick<Thanks, "everybody" | "light"> | null;
}
export const noNews = (who: string): RewardNews => ({ who, badges: [], level: null, won: [], size: 0, gift: null });

const KEY = "pc:rewards";
/** For browsers that store nothing: lasts for this visit. */
let here: RewardNews | null = null;
function save(n: RewardNews | null) {
  here = n;
  try { if (n) localStorage.setItem(KEY, JSON.stringify(n)); else localStorage.removeItem(KEY); } catch { /* private mode */ }
}
/** What still waits for this player. */
export function waitingFor(who: string): RewardNews | null {
  let n = here;
  try { n = JSON.parse(localStorage.getItem(KEY) ?? "null") as RewardNews | null; } catch { /* private mode, or not ours */ }
  return n?.who === who && Array.isArray(n.badges) && Array.isArray(n.won) ? n : null;
}
export function join(a: RewardNews | null, b: RewardNews): RewardNews {
  if (a?.who !== b.who) return b;
  return {
    who: b.who,
    badges: [...new Set([...a.badges, ...b.badges])],
    level: a.level && b.level ? { ...b.level, from: Math.min(a.level.from, b.level.from) } : b.level ?? a.level,
    won: [...a.won, ...b.won],
    size: b.size || a.size,
    gift: b.gift ?? a.gift,
  };
}

const heard = new Set<() => void>();
export function onNews(f: () => void) { heard.add(f); return () => void heard.delete(f); }
export function addNews(n: RewardNews) { save(join(waitingFor(n.who), n)); heard.forEach((f) => f()); }
/** Its screen is up now. */
export const seen = () => save(null);

/** The thank you page is waiting for a gift to arrive, so everything else comes after it. */
let gifts = 0;
export function waitForGift() { gifts++; let on = true; return () => { if (on) { on = false; gifts--; } }; }
export const giftComing = () => gifts > 0;

/** The shards at the end of the screen, and what for, unless that's right above them. */
export function shardsLine(n: RewardNews): { got: number; why: string } | null {
  const got = n.won.reduce((sum, w) => sum + w.shards, 0);
  if (!got) return null;
  const said = (what: string) => n.badges.includes(what) || (!!n.level && what.startsWith("level:") && +what.slice(6) > n.level.from && +what.slice(6) <= n.level.to);
  return { got, why: n.won.every((w) => said(w.what)) && !(n.badges.length && n.level) ? THEY_STAY : shardNews(n.won)!.why };
}

/** Where nothing comes over the page: a game, a quest, or making an account. */
export const BUSY = /^\/(play|own|quests|sandbox|auth|onboarding|badge|reset-password|multiplayer\/.+)(\/|$)/;
