import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { ChestKind } from "@/components/rewards/chest";
import { BUSY } from "@/components/rewards/news";
import type { Timeline } from "@/components/rewards/timeline";
import { chestOfSize } from "@/lib/gifts";
import { fillLine, shardNews, type Chest } from "@/lib/shards";

/** Something small a player just got: points, or shards. They come one at a time, in a bar at the
 *  top. Badges, a new level and a gift have a screen of their own, in components/rewards. */
export interface Reward {
  picture?: ReactNode;
  /** Shards fly into this chest. */
  chest?: ChestKind;
  /** What it is, big: "+10 points". The number climbs. */
  got: string;
  /** What it's for. */
  why: string;
  /** How full the bar to the next level was, and is, from 0 to 1. */
  progress?: [number, number];
  /** Opens what they got. */
  onSee?: () => void;
  ms?: number;
}

const waiting: Reward[] = [];
let showing = false, held = false, paused = false, later = false, n = 0;

/** Points come right after what gave them. Shards fly across the screen, so not over a game. */
const may = (r: Reward) => !r.chest || !BUSY.test(window.location.pathname);

async function next() {
  if (showing || held || paused) return;
  const i = waiting.findIndex(may);
  if (i < 0) {
    if (waiting.length && !later) { later = true; setTimeout(() => { later = false; void next(); }, 1500); }
    return;
  }
  const [r] = waiting.splice(i, 1);
  showing = true;
  let over = false;
  const done = () => { if (!over) { over = true; setTimeout(() => { showing = false; void next(); }, 250); } };
  try {
    const [{ playBar }, { chestPictures }, { getReady, rewardHow }] = await Promise.all([import("@/components/rewards/bar"), import("@/components/rewards/chest"), import("@/components/rewards/how")]);
    await getReady(r.chest ? ["shard", "open", "shut"] : ["points"], r.chest ? chestPictures(r.chest) : []);
    toast(<Bar key={++n} reward={r} play={(el, picture) => playBar(el, { ...r, picture }, rewardHow())} />, { id: "reward", duration: r.ms ?? 4500, onDismiss: done, onAutoClose: done, ...(r.onSee ? { action: { label: "See", onClick: r.onSee } } : {}) });
  } catch { done(); }
}

function Bar({ reward: r, play }: { reward: Reward; play: (el: HTMLElement, picture?: Node) => Timeline }) {
  const el = useRef<HTMLSpanElement>(null), t = useRef<Timeline | null>(null), begin = useRef(play);
  const [tile] = useState(() => document.createElement("span"));
  useLayoutEffect(() => {
    t.current = begin.current(el.current!, r.picture ? tile : undefined);
    return () => t.current?.drop();
  }, [r, tile]);
  // A tap goes straight to the end.
  return <><span ref={el} onClick={() => t.current?.skip()} />{r.picture && createPortal(r.picture, tile)}</>;
}

export function reward(...all: Reward[]) {
  waiting.push(...all);
  if (showing || held) return;
  // "Saved" is read first, and then what it brought.
  held = toast.getToasts().length > 0;
  if (held) setTimeout(() => { held = false; void next(); }, 3000);
  else void next();
}
/** Whether any are on or about to come: a big one waits for them. */
export const smallOnes = () => showing || held || waiting.length > 0;
/** While a big one fills the screen, the small ones wait. */
export function pauseRewards(on: boolean) { paused = on; if (!on) void next(); }

/** Shards that came since the last look: won ones, and what the community chest filled up. */
export function rewardShards(mine: Chest, onSee?: () => void) {
  const chest = chestOfSize(mine.size).id;
  reward(...[shardNews(mine.won), fillLine(mine)].filter((x) => x !== null).map((x) => ({ ...x, chest, onSee, ms: 6000 })));
}
