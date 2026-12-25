import { badgesOf, type Badge } from "@/lib/badges";
import { cn } from "@/lib/utils";

/** The picture alone. Give `alt` where no name stands beside it. */
export function BadgePicture({ badge, alt = "", className }: { badge: Badge; alt?: string; className?: string }) {
  return <img src={badge.picture} alt={alt} title={alt || undefined} width={96} height={96} draggable={false} className={cn("shrink-0", className)} />;
}

/** Beside a player's name: the newest three, small. Never squeezed by a long name. */
export function NameBadges({ ids }: { ids?: readonly string[] }) {
  const badges = badgesOf(ids).slice(-3).reverse();
  if (!badges.length) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      {badges.map((b) => <BadgePicture key={b.id} badge={b} alt={`${b.name} badge, ${b.line}`} className="h-5 w-5" />)}
    </span>
  );
}

/** On a player's page. Someone without badges has no shelf at all. */
export function BadgeShelf({ ids }: { ids?: readonly string[] }) {
  const badges = badgesOf(ids);
  if (!badges.length) return null;
  return (
    <section>
      <h2 className="title-section mb-2">{badges.length === 1 ? "Badge" : "Badges"}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-5 px-1">
        {badges.map((b) => (
          <li key={b.id} className="w-28 text-center">
            <BadgePicture badge={b} className="mx-auto h-24 w-24" />
            <div className="mt-2 text-sm font-medium">{b.name}</div>
            <div className="text-xs text-muted-foreground">{b.line}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
