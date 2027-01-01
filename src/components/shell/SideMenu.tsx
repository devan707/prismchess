import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu } from "@/components/icons";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REALMS } from "@/quests/realms";

const ROW = "flex min-h-11 w-full items-center rounded-md px-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Group({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <section className="space-y-0.5">
      <h3 className="px-2 pb-1 text-xs font-semibold text-foreground">{name}</h3>
      {children}
    </section>
  );
}

/** Everywhere the four tabs don't go, behind the button at the top left. */
export function SideMenu() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" aria-label="Open menu" className="-ml-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Menu className="h-5 w-5" /></button>
      </SheetTrigger>
      <SheetContent side="left" className="overflow-y-auto motion-reduce:animate-none motion-reduce:transition-none">
        <SheetTitle>Explore Prism Chess</SheetTitle>
        <SheetDescription className="sr-only">Every part of Prism Chess</SheetDescription>
        <nav aria-label="Explore" className="mt-5 space-y-5" onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}>
          <Group name="In the feed">
            <Link to="/" search={{ show: "new" }} hash="feed" className={ROW}>New games and pieces</Link>
            <Link to="/" search={{ show: "popular" }} hash="feed" className={ROW}>Popular</Link>
            <Link to="/" search={{ show: "signature" }} hash="feed" className={ROW}>Signature games</Link>
          </Group>
          <Group name="Explore">
            <Link to="/realms/$id" params={{ id: REALMS[0].id }} className={ROW}>Dark Prism</Link>
            <Link to="/discover" search={{ show: "games" }} className={ROW}>All games</Link>
            <Link to="/pieces" className={ROW}>All pieces</Link>
            <Link to="/forum" search={{ section: "showcase" }} className={ROW}>Showcase</Link>
            <Link to="/discover" className={ROW}>Latest activity</Link>
            <Link to="/leaderboard" className={ROW}>Leaderboard</Link>
          </Group>
          <Group name="You">
            <Link to="/friends" className={ROW}>Friends</Link>
            <Link to="/messages" className={ROW}>Messages</Link>
            <Link to="/history" className={ROW}>Past games</Link>
            <Link to="/help" className={ROW}>Help and support</Link>
            <Link to="/more" className={ROW}>Settings and more</Link>
          </Group>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
