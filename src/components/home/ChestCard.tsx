import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { rewardShards } from "@/components/levels/reward";
import { ChestSheet } from "@/components/pieces/maker/Chest";
import { CommunityChest } from "@/components/pieces/maker/CommunityChest";
import { communityChest, openChest } from "@/lib/chest.functions";
import type { Chest } from "@/lib/shards";

/** The chest everybody shares, on Home. A tap shows their own beside it, or how to get one. */
export function ChestCard({ player }: { /** Signed in. */ player: boolean }) {
  const look = useServerFn(communityChest), openMine = useServerFn(openChest);
  const [shards, setShards] = useState<number | null>(null);
  const [mine, setMine] = useState<Chest | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    look({}).then((n) => { if (alive) setShards(n); }).catch(() => { /* It just shows no count. */ });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tap = async () => {
    // Their own is there when it opens, so it doesn't look like a visitor's first.
    const chest = player ? await openMine({ data: {} }).catch(() => null) : null;
    if (chest) { setMine(chest); setShards(chest.community); rewardShards(chest); }
    if (chest || !player) setOpen(true);
  };
  return (
    <>
      <CommunityChest title="h2" shards={shards} onOpen={() => void tap()} mine={player} low={mine?.low}
        about="Shards pay for what the Wizard makes. This one chest fills up every player's own, every week. We fill it once a month, and players do the rest." />
      {open && <ChestSheet chest={mine} onClose={() => setOpen(false)} />}
    </>
  );
}
