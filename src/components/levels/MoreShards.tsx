import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import wizardFace from "@/assets/wizard/face.webp";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { GiveLink } from "@/components/give/GiveLink";
import { ChevronRight, Star, Users } from "@/components/icons";
import { Shards } from "./Shards";
import { DID } from "@/lib/levels";
import { getStanding, type Standing } from "@/lib/levels.functions";
import { inChest, type Chest } from "@/lib/shards";
import { waysToMore, type Way } from "@/lib/shard-ways";
import { DEFAULT_SHARE_IMAGE } from "@/lib/share";
import { openShare } from "@/lib/social-store";
import { cn } from "@/lib/utils";
import { SETS } from "@/looks/catalog";

/** Where the player stands, asked once for all the places on a page, and again after they did something. */
let asked: { at: number; standing: Promise<Standing> } | null = null;
if (typeof window !== "undefined") window.addEventListener(DID, () => { asked = null; });
const KEEP = 60_000;

/** The three quickest ways for this player to get more shards, and a tap goes there. Giving stands under
 *  them once it's open, but not where the community chest right below has it (`give`). */
export function MoreShards({ chest, title = "Get more", give = true, className }: { chest: Chest; title?: string; give?: boolean; className?: string }) {
  const fetchStanding = useServerFn(getStanding);
  const [me, setMe] = useState<Standing | null>(null);
  useEffect(() => {
    let on = true;
    if (!asked || Date.now() - asked.at > KEEP) asked = { at: Date.now(), standing: fetchStanding({}) };
    asked.standing.then((s) => { if (on) setMe(s); }, () => { asked = null; });
    return () => { on = false; };
  }, [fetchStanding]);
  if (!me) return null;
  const ways = waysToMore({ ...me, sets: SETS.length, toShare: chest.to_share, shards: inChest(chest) });
  return (
    <section aria-label={title} className={cn("space-y-1.5 text-foreground", className)}>
      <h3 className="font-sans text-sm font-semibold tracking-normal">{title}</h3>
      <ul className="divide-y overflow-hidden rounded-lg border">
        {ways.map((w) => <li key={w.kind}><Row way={w} /></li>)}
      </ul>
      {give && <GiveLink variant="outline" className="h-11 w-full" />}
    </section>
  );
}

const ROW = "flex min-h-[3.25rem] w-full cursor-pointer items-center gap-3 px-3 py-1.5 text-left hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
function Row({ way: w }: { way: Way }) {
  const inside = (
    <>
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center">
        {w.badge ? <BadgePicture badge={w.badge} className="h-9 w-9" />
          : w.kind === "share" ? <img src={wizardFace} alt="" width={36} height={36} className="h-9 w-9 rounded-full bg-piece-tile object-contain p-0.5" />
          : w.kind === "friend" ? <Users className="h-5 w-5" /> : <Star className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[0.95rem] font-medium">{w.what}</span>
        {w.line && <span className="block text-xs text-muted-foreground">{w.line}</span>}
      </span>
      <b className="text-[0.95rem] font-semibold"><Shards n={w.shards} plus /></b>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
  // The game itself, with a link that says who sent it.
  if (!w.to) return <button type="button" className={ROW} onClick={() => openShare({ name: "Prism Chess", path: "/", text: "Play chess with me on Prism Chess", image: DEFAULT_SHARE_IMAGE })}>{inside}</button>;
  return <Link to={w.to as never} search={(w.search ?? {}) as never} className={ROW}>{inside}</Link>;
}
