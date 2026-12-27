import { Link } from "@tanstack/react-router";
import { useViewer } from "@/lib/social-store";
import { cn } from "@/lib/utils";

export interface Maker { username: string; display_name: string | null }

/** A maker's name, with a tap area of its own. It opens their page. Someone without an
 *  account, who can't open those, sees everything they shared instead. */
export function MakerLink({ maker, className }: { maker: Maker; className?: string }) {
  const visitor = useViewer() === "visitor";
  const name = maker.display_name ?? maker.username;
  const look = cn("inline-flex min-h-11 min-w-0 max-w-full items-center rounded text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className);
  const words = <span className="truncate">by <span className="font-medium text-foreground/90 underline decoration-foreground/25 underline-offset-2">{name}</span></span>;
  return visitor
    ? <Link to="/discover" search={{ by: maker.username } as never} className={look}>{words}</Link>
    : <Link to="/u/$username" params={{ username: maker.username }} className={look}>{words}</Link>;
}
