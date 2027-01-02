import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import sharedChest from "@/assets/shards/community-chest.webp";
import { chestPicture } from "@/components/give/chests";
import { ChevronRight } from "@/components/icons";
import { Bar } from "@/components/levels/Bar";
import { Shards } from "@/components/levels/Shards";
import { ChestSheet, useChest } from "@/components/pieces/maker/Chest";
import { communityChest } from "@/lib/chest.functions";
import { SHARDS, count, fullOn, inChest } from "@/lib/shards";

/** On top of Create, where shards are used: what they have, and the chest that all players share, which
 *  fills it up. A tap opens both, with the way to give. */
export function CreateChest() {
  const { chest, guest, look } = useChest();
  const see = useServerFn(communityChest);
  const [seen, setSeen] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (guest) see({}).then(setSeen).catch(() => {}); }, [guest, see]);
  const all = chest?.community ?? seen;
  // Its place is held, so the page doesn't jump.
  if (guest === null) return <div aria-hidden className="h-[5.75rem]" />;
  return (
    <>
      <button type="button" onClick={() => { setOpen(true); if (!guest) void look(); }}
        className="prism-panel flex min-h-[5.75rem] w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <img src={chest ? chestPicture(chest.size) : guest ? sharedChest : chestPicture(SHARDS.chest)} alt="" width={64} height={64} className="h-16 w-16 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="title-card">{guest ? "Community chest" : "Your chest"}</span>
            <span className="text-sm font-semibold tabular-nums">{chest ? <Shards n={inChest(chest)} /> : all !== null && <Shards n={all} />}</span>
          </span>
          {!guest && <Bar part={chest ? Math.min(1, inChest(chest) / chest.size) : 0} label="Shards in your chest" className="my-1.5 h-2" />}
          <span className="block text-sm text-muted-foreground">
            {guest ? "All players share it. It pays for what the Wizard makes."
              : all === 0 ? "The community chest is empty until players fill it, or we do on the 1st."
              : <>Yours fills up {chest?.fills_at ? `on ${fullOn(chest.fills_at, true)}` : "every week"}.{all !== null && <> The community chest has {count(all)}.</>}</>}
          </span>
        </span>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
      </button>
      {open && <ChestSheet chest={chest} onClose={() => setOpen(false)} />}
    </>
  );
}
