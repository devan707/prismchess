import { Shards } from "@/components/levels/Shards";
import { count, inChest, SHARDS, type Chest } from "@/lib/shards";

/** On a button that needs more shards than there are. */
export const SHORT = <span>It takes <Shards n={SHARDS.drawing} /></span>;

/** Under a button that takes shards: what they have, and when there's more. */
export function ShardsLeft({ chest, none }: { chest: Chest | null; none: boolean }) {
  return chest && (
    <p className="text-center text-sm tabular-nums text-muted-foreground">
      You have {count(inChest(chest))} shards.{none && (chest.community ? " Your chest fills up again tomorrow." : " The community chest is empty until Monday.")}
    </p>
  );
}
