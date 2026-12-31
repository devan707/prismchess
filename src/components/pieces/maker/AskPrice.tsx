import { MoreShards } from "@/components/levels/MoreShards";
import { askLine, runsLow, type Chest } from "@/lib/shards";

/** What an ask takes, by the Wizard's box. With few shards left, it says how to get more. */
export function AskPrice({ chest, change }: { chest: Chest; /** There's a piece already. */ change: boolean }) {
  return <>{askLine(chest, change)}{runsLow(chest) && <MoreShards chest={chest} className="mt-2.5" />}</>;
}
