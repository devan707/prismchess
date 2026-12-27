import { badgesOf, type Badge } from "@/lib/badges";
import { cn } from "@/lib/utils";

/** The picture alone. Give `alt` where no name stands beside it. `off` is for one not earned yet. */
export function BadgePicture({ badge, alt = "", off, className }: { badge: Pick<Badge, "picture">; alt?: string; off?: boolean; className?: string }) {
  return <img src={badge.picture} alt={alt} title={alt || undefined} width={96} height={96} draggable={false} className={cn("shrink-0", off && "opacity-55 grayscale", className)} />;
}

/** Beside a player's name: the newest three rare ones, small. Never squeezed by a long name. */
export function NameBadges({ ids }: { ids?: readonly string[] }) {
  const badges = badgesOf(ids).filter((b) => b.byName).slice(-3).reverse();
  if (!badges.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      {badges.map((b) => <BadgePicture key={b.id} badge={b} alt={`${b.name} badge, ${b.line}`} className="h-5 w-5" />)}
    </span>
  );
}
