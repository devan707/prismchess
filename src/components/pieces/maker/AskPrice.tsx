import { MoreShards } from "@/components/levels/MoreShards";
import { askLine, runsLow, type Chest } from "@/lib/shards";

/** What an ask takes, by the Wizard's box. With few shards left, it says how to get more. */
export function AskPrice({ chest }: { chest: Chest }) {
  return <>{askLine(chest)}{runsLow(chest) && <MoreShards chest={chest} className="mt-2.5" />}</>;
}
