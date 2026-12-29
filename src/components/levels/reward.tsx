import type { ReactNode } from "react";
import { toast } from "sonner";
import sharedChest from "@/assets/shards/community-chest.webp";
import { chestPicture } from "@/components/give/chests";
import { fillLine, shardNews, type Chest } from "@/lib/shards";

/** Something a player just got: points, a badge, shards. They all look the same and come one at a
 *  time, so a new kind of reward is only one more call. A new level has a screen of its own. */
export interface Reward {
  picture?: ReactNode;
  /** What it is, big: "+10 points". */
  got: string;
  /** What it's for. */
  why: string;
  /** Opens what they got. */
  onSee?: () => void;
  ms?: number;
}

const waiting: Reward[] = [];
let showing = false, held = false;

function next() {
  const r = waiting.shift();
  showing = !!r;
  if (!r) return;
  let over = false;
  const done = () => { if (!over) { over = true; setTimeout(next, 250); } };
  toast(
    <span className="flex items-center gap-3">
      {r.picture}
      <span className="min-w-0"><b className="block text-base leading-tight tabular-nums">{r.got}</b><span className="block text-sm">{r.why}</span></span>
    </span>,
    { id: "reward", duration: r.ms ?? 4500, onDismiss: done, onAutoClose: done, ...(r.onSee ? { action: { label: "See", onClick: r.onSee } } : {}) },
  );
}
export function reward(...all: Reward[]) {
  waiting.push(...all);
  if (showing || held) return;
  // "Saved" is read first, and then what it brought.
  held = toast.getToasts().length > 0;
  if (held) setTimeout(() => { held = false; if (!showing) next(); }, 3000);
  else next();
}

const chest = (src: string) => <img src={src} alt="" width={44} height={44} className="h-11 w-11 shrink-0" />;
/** Shards that came since the last look: won ones, and what the community chest filled up. */
export function rewardShards(mine: Chest, onSee?: () => void) {
  const won = shardNews(mine.won), filled = fillLine(mine);
  reward(...[won && { ...won, picture: chest(chestPicture(mine.size)) }, filled && { ...filled, picture: chest(sharedChest) }].filter((x) => x !== null).map((x) => ({ ...x, onSee, ms: 6000 })));
}
