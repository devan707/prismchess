import sharedChest from "@/assets/shards/community-chest.webp";
import { GiveLink } from "@/components/give/GiveLink";
import { ChevronRight } from "@/components/icons";
import { Bar } from "@/components/levels/Bar";
import { count, overflow, SHARDS } from "@/lib/shards";
import { cn } from "@/lib/utils";

/** The one chest that all players share: how full it is, and what it's for. */
export function CommunityChest({ shards, mine, low, title: Title = "h3", about, onOpen, className }: {
  /** Null until it's known. */
  shards: number | null;
  /** They have a chest of their own. */
  mine?: boolean;
  /** Too low to fill everybody's chest, so all get the same part. */
  low?: boolean;
  title?: React.ElementType;
  /** What it is, where nothing else on the page says what shards are. */
  about?: string;
  /** A tap anywhere on it opens the rest. */
  onOpen?: () => void;
  className?: string;
}) {
  const over = overflow(shards ?? 0);
  return (
    <section className={cn("prism-panel rounded-xl border p-4", onOpen && "relative", className)}>
      <div className="flex items-center gap-3.5">
        <span className="relative isolate shrink-0">
          {over > 0 && <span aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(closest-side,var(--keeper),transparent)] opacity-80" />}
          <img src={sharedChest} alt="" width={104} height={104} className={cn("-my-1 h-[5.5rem] w-[5.5rem] sm:h-[6.5rem] sm:w-[6.5rem]", shards === 0 && "opacity-45 grayscale")} />
        </span>
        <div className="min-w-0 flex-1">
          <Title className="font-display text-xl font-bold leading-tight tracking-normal">
            {onOpen ? <button type="button" onClick={onOpen} className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">Community chest</button> : "Community chest"}
          </Title>
          <p className="mt-1 flex items-center justify-between text-[0.95rem] tabular-nums">
            <span>{shards === null ? "Shards of light" : <><strong>{count(shards)}</strong>{!over && ` of ${count(SHARDS.community)}`} shards</>}</span>
            {onOpen && <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />}
          </p>
          {shards !== null && <Bar part={shards / SHARDS.community} over={over / shards} label="Shards in the community chest" className="mt-1.5 h-2.5" />}
          {over > 0 && <p className="mt-1.5 text-sm font-medium">Overflowing: {count(over)} on top, from players</p>}
        </div>
      </div>
      <p className="mt-3 text-[0.95rem] text-foreground/85">
        {shards === 0
          ? mine ? "It's empty, so yours fills up again once players give, or when we fill this one on the 1st. The shards you still have work as always."
            : "It's empty until players give, or until we fill it on the 1st. Then it fills up each player's own chest again."
          : low ? "It's low, so everyone's chest gets the same part for now, and the rest once players have given enough, or on the 1st at the latest. Bonus shards stay as they are."
          : about ?? `One chest for all players. It fills ${mine ? "yours" : "each player's own chest"} up every week. We fill it on the 1st of each month, and players keep it going in between.`}
      </p>
      {/* On Home a tap opens the chest, and the button is there. */}
      {!onOpen && <GiveLink className="mt-3 w-full" />}
    </section>
  );
}
