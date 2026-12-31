import { Bar } from "@/components/levels/Bar";
import { count, fullOn, SHARDS, type Chest } from "@/lib/shards";

/** What's in a player's chest: the weekly shards, which are used first and fill back up, and the bonus
 *  shards on top, which don't. */
export function TwoKinds({ chest: c }: { chest: Chest }) {
  return (
    <dl className="divide-y rounded-lg border px-3.5 text-[0.95rem] tabular-nums">
      <div className="py-2.5">
        <div className="flex items-baseline justify-between gap-3"><dt className="font-semibold">Weekly shards</dt><dd><strong>{count(c.daily)}</strong> of {count(c.size)}</dd></div>
        <Bar part={c.daily / c.size} label="Weekly shards" className="my-1.5" />
        <dd className="text-sm text-muted-foreground">Used first. {!c.fills_at ? `They fill back up every week, ${SHARDS.days} days after you first use some.`
          : c.low ? `The community chest is low, so they may come in two parts. You're back to ${count(c.size)} on ${fullOn(c.fills_at)} at the latest.` : `They're back to ${count(c.size)} on ${fullOn(c.fills_at)}.`}</dd>
      </div>
      <div className="py-2.5">
        <div className="flex items-baseline justify-between gap-3"><dt className="font-semibold">Bonus shards</dt><dd><strong>{c.extra ? `+${count(c.extra)}` : 0}</strong></dd></div>
        <dd className="text-sm text-muted-foreground">On top, with no limit. They stay until you use them.</dd>
      </div>
    </dl>
  );
}
