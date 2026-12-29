import sharedChest from "@/assets/shards/community-chest.webp";
import { GiveLink } from "@/components/give/GiveLink";
import { ChevronRight } from "@/components/icons";
import { Bar } from "@/components/levels/Bar";
import { count, SHARDS } from "@/lib/shards";
import { cn } from "@/lib/utils";

/** The one chest that all players share: how full it is, and what it's for. */
export function CommunityChest({ shards, mine, title: Title = "h3", about, onOpen, className }: {
  /** Null until it's known. */
  shards: number | null;
  /** They have a chest of their own. */
  mine?: boolean;
  title?: React.ElementType;
  /** What it is, where nothing else on the page says what shards are. */
  about?: string;
  /** A tap anywhere on it opens the rest. */
  onOpen?: () => void;
  className?: string;
}) {
  return (
    <section className={cn("prism-panel rounded-xl border p-4", onOpen && "relative", className)}>
      <div className="flex items-center gap-3.5">
        <img src={sharedChest} alt="" width={104} height={104} className={cn("-my-1 h-[5.5rem] w-[5.5rem] shrink-0 sm:h-[6.5rem] sm:w-[6.5rem]", shards === 0 && "opacity-45 grayscale")} />
        <div className="min-w-0 flex-1">
          <Title className="font-display text-xl font-bold leading-tight tracking-normal">
            {onOpen ? <button type="button" onClick={onOpen} className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">Community chest</button> : "Community chest"}
          </Title>
          <p className="mt-1 flex items-center justify-between text-[0.95rem] tabular-nums">
            <span>{shards === null ? "Shards of light" : <><strong>{count(shards)}</strong>{shards <= SHARDS.monday && ` of ${count(SHARDS.monday)}`} shards</>}</span>
            {onOpen && <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />}
          </p>
          {shards !== null && <Bar part={shards / SHARDS.monday} label="Shards in the community chest" className="mt-1.5 h-2.5" />}
        </div>
      </div>
      <p className="mt-3 text-[0.95rem] text-foreground/85">
        {shards === 0
          ? mine ? "It's empty until Monday, so yours won't fill up before then. The shards you still have work as always."
            : "It's empty until Monday. Then it fills up each player's own chest again."
          : about ?? `One chest for all players. It fills ${mine ? "yours" : "each player's own chest"} up every day, and it's full again every Monday.`}
      </p>
      {/* On Home a tap opens the chest, and the button is there. */}
      {!onOpen && <GiveLink className="mt-3 w-full" />}
    </section>
  );
}
