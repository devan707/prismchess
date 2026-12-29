import crystals from "@/assets/rewards/crystals.webp";
import { count } from "@/lib/shards";
import { cn } from "@/lib/utils";

/** One shard, as tall as the words beside it. It's the violet one of the five crystals that fly into a chest. */
export const Shard = ({ className }: { className?: string }) => (
  <span aria-hidden style={{ backgroundImage: `url(${crystals})` }} className={cn("inline-block aspect-[104/184] h-[1.2em] shrink-0 bg-[length:500%_100%] bg-right bg-no-repeat align-[-0.25em]", className)} />
);

/** A number of shards, with the picture in place of the word. It's still read out: "15 shards". */
export function Shards({ n, plus, takes, className }: { n: number; /** They get them. */ plus?: boolean; /** On a button: "Draw it for 15 shards". */ takes?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.3em] whitespace-nowrap tabular-nums", className)}>
      <Shard />
      <span>{takes && <span className="sr-only">for </span>}{plus && "+"}{count(n)}<span className="sr-only">{n === 1 ? " shard" : " shards"}</span></span>
    </span>
  );
}
