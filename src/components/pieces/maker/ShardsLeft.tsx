import { count, inChest, SHARDS, type Chest } from "@/lib/shards";

/** On a button that needs more shards than there are. */
export const SHORT = `It takes ${SHARDS.drawing} shards`;

/** Under a button that takes shards: what they have, and when there's more. */
export function ShardsLeft({ chest, none }: { chest: Chest | null; none: boolean }) {
  return chest && (
    <p className="text-center text-sm tabular-nums text-muted-foreground">
      You have {count(inChest(chest))} shards.{none && (chest.community ? " Your chest fills up again tomorrow." : " The community chest is empty until Monday.")}
    </p>
  );
}
