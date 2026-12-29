import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";
import { Card } from "@/components/ui/card";
import { loadUserPresets } from "@/game/design";
import { layoutTemplate, TEMPLATES, type Template } from "@/game/templates";
import { openDrafts } from "@/lib/make-draft";
import { cn } from "@/lib/utils";

const focus = "block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Where a game made by hand starts: an empty board first, then standard chess and every other board we have, all the same size. */
export function Templates() {
  const [layouts, setLayouts] = useState<Template[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    setLayouts(loadUserPresets().map(layoutTemplate));
    setDrafts(openDrafts());
  }, []);
  const tile = `${focus} w-36 shrink-0 snap-start sm:w-auto`;

  return (
    <div className="space-y-2">
      <h3 className="title-card px-1">Start with</h3>
      <div className="-mx-3 flex snap-x scroll-px-3 gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0">
        <Link to="/sandbox" search={{ open: "blank" }} className={tile}>
          <Tile name="Blank board" id="blank" line="Place every piece yourself." first />
        </Link>
        {[...TEMPLATES, ...layouts].map((t) => (
          <Link key={t.id} to="/make" search={{ template: t.id }} className={tile}>
            <Tile name={t.name} id={t.id} picture={menuPicture(t.id)} corner={`${t.rows}×${t.cols}`} line={drafts[t.id] ? `Carry on: ${drafts[t.id]}` : t.line} />
          </Link>
        ))}
      </div>
      <Link to="/sandbox" className="act underline underline-offset-4">Open the full editor</Link>
    </div>
  );
}

function Tile({ name, id, picture, corner, line, first }: { name: string; id: string; picture?: string; corner?: string; line: string; first?: boolean }) {
  return (
    <Card className={cn("flex h-full flex-col overflow-hidden transition hover:border-foreground/40", first && "prism-edge")}>
      <GameCover name={name} id={id} src={picture} lines={3} className="aspect-[4/3] lg:aspect-[2/1]" corner={corner} />
      <span className="p-3 text-sm text-muted-foreground"><span className="line-clamp-3">{line}</span></span>
    </Card>
  );
}
