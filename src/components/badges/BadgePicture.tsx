import { Star } from "@/components/icons";
import { nameBadges, type Badge } from "@/lib/badges";
import { cn } from "@/lib/utils";

/** The picture alone. Give `alt` where no name stands beside it. `off` is for one not earned yet. */
export function BadgePicture({ badge, alt = "", off, className }: { badge: Pick<Badge, "picture">; alt?: string; off?: boolean; className?: string }) {
  return <img src={badge.picture} alt={alt} title={alt || undefined} width={96} height={96} draggable={false} className={cn("shrink-0", off && "opacity-55 grayscale", className)} />;
}

/** In the corner of the badge a player features, on their own pages. */
export const FeaturedSign = () => (
  <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full border bg-card text-foreground">
    <Star className="h-3 w-3 fill-current" aria-hidden />
    <span className="sr-only">Featured</span>
  </span>
);

/** Beside a player's name: the one they feature and their newest rare ones, small. Never squeezed by a long name. */
export function NameBadges({ ids, featured }: { ids?: readonly string[]; featured?: string | null }) {
  const badges = nameBadges(ids, featured);
  if (!badges.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      {badges.map((b) => <BadgePicture key={b.id} badge={b} alt={`${b.name} badge, ${b.line}`} className="h-5 w-5" />)}
    </span>
  );
}
