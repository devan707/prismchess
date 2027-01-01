import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu } from "@/components/icons";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { REALMS } from "@/quests/realms";
import { SUPPORT_URL } from "@/lib/about";

const ROW = "flex min-h-11 w-full items-center rounded-md px-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The page they are on is marked. */
const HERE = { className: `${ROW} aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground`, activeOptions: { exact: true, includeHash: false, includeSearch: true } };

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
            <Link to="/" search={{ show: "new" }} hash="feed" {...HERE}>New games and pieces</Link>
            <Link to="/" search={{ show: "popular" }} hash="feed" {...HERE}>Popular</Link>
            <Link to="/" search={{ show: "signature" }} hash="feed" {...HERE}>Signature games</Link>
            <Link to="/" search={{ show: "showcase" }} hash="feed" {...HERE}>Showcase</Link>
          </Group>
          <Group name="Make and share">
            <Link to="/pieces/new" {...HERE}>Make a piece</Link>
            <Link to="/create" {...HERE}>Make a game</Link>
            <Link to="/forum/new" {...HERE}>Write a post</Link>
          </Group>
          <Group name="Explore">
            <Link to="/realms/$id" params={{ id: REALMS[0].id }} {...HERE}>Dark Prism</Link>
            <Link to="/discover" search={{ show: "games" }} {...HERE}>All games</Link>
            <Link to="/pieces" {...HERE}>All pieces</Link>
            <Link to="/discover" {...HERE}>Latest activity</Link>
            <Link to="/leaderboard" {...HERE}>Leaderboard</Link>
          </Group>
          <Group name="You">
            <Link to="/liked" {...HERE}>Liked</Link>
            <Link to="/friends" {...HERE}>Friends</Link>
            <Link to="/messages" {...HERE}>Messages</Link>
            <Link to="/history" {...HERE}>Past games</Link>
            <Link to="/help" {...HERE}>Help and support</Link>
            <Link to="/more" {...HERE}>Settings and more</Link>
          </Group>
          <Group name="Community">
            <a href="https://www.reddit.com/r/prismchess/" target="_blank" rel="noopener noreferrer" className={ROW}>
              <span>r/prismchess <span className="text-xs">↗</span><span className="sr-only"> (opens in a new tab)</span></span>
            </a>
            <p className="px-2 text-xs text-muted-foreground">Share your games and find testers on Reddit.</p>
          </Group>
          <div className="border-t pt-3">
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className={ROW}>
              <span>Support development <span className="text-xs" aria-hidden>↗</span><span className="sr-only"> (opens in a new tab)</span></span>
            </a>
            <p className="px-2 text-xs text-muted-foreground">Enjoying Prism Chess? Support what comes next on Ko-fi.</p>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
