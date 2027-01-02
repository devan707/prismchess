import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import sharedChest from "@/assets/shards/community-chest.webp";
import { chestPicture } from "@/components/give/chests";
import { ChevronRight } from "@/components/icons";
import { ChestSheet, useChest } from "@/components/pieces/maker/Chest";
import { communityChest } from "@/lib/chest.functions";
import { count, inChest } from "@/lib/shards";

/** Beside the title of Create: how many shards they have, or what's in the chest all players share.
 *  A tap opens the rest, such as when it fills up. */
export function CreateChest() {
  const { chest, guest, look } = useChest();
  const see = useServerFn(communityChest);
  const [seen, setSeen] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (guest) see({}).then(setSeen).catch(() => {}); }, [guest, see]);
  if (guest === null) return null;
  const n = chest ? inChest(chest) : guest ? seen : null;
  return (
    <>
      <button
        type="button"
        aria-label={`${guest ? "Community chest" : "Your chest"}${n === null ? "" : `: ${count(n)} shards`}`}
        onClick={() => { setOpen(true); if (!guest) void look(); }}
        className="prism-panel inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border pl-2 pr-2.5 text-sm font-semibold tabular-nums transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <img src={chest ? chestPicture(chest.size) : sharedChest} alt="" width={30} height={30} className="h-[1.875rem] w-[1.875rem]" />
        {n !== null && count(n)}
        <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" />
      </button>
      {open && <ChestSheet chest={chest} onClose={() => setOpen(false)} />}
    </>
  );
}
