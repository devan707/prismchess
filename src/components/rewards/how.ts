import "./rewards.css";
import type { SoundName } from "@/audio/sounds";
import { animationsOn } from "@/fx/prefs";
import { sfx } from "@/lib/sfx";
import type { How, RewardSound } from "./timeline";

const nameOf = (n: RewardSound): SoundName => `reward-${n}`;
const ALL = (["points", "shard", "open", "shut", "badge", "badge-next", "level", "give"] as const).map(nameOf);

/** The player's own settings: the sound switch and its slider, and the calm version for whoever has
 *  animations off here or on their device. */
export const rewardHow = (): How => ({
  calm: !animationsOn(),
  sounds: { play: (n, after, higher) => sfx.play(nameOf(n), after, higher), hush: () => sfx.hush(ALL) },
});

const atMost = (ms: number, it: Promise<unknown>) => Promise.race([it.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
/** Pictures and sounds are there before anything moves, unless the connection is too slow for it. */
export async function getReady(names: RewardSound[], pictures: string[]) {
  const seen = (src: string) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); };
  await atMost(2500, Promise.all([sfx.ready(names.map(nameOf)), ...[...new Set(pictures)].map(seen)]));
}
