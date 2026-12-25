import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { ChevronRight } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { Card } from "@/components/ui/card";
import { loadUserPresets } from "@/game/design";
import { layoutTemplate, TEMPLATES, type Template } from "@/game/templates";
import { openDrafts } from "@/lib/make-draft";

const focus = "block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Where a new game starts: standard chess first, then every other board we have. */
export function Templates() {
  const [layouts, setLayouts] = useState<Template[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    setLayouts(loadUserPresets().map(layoutTemplate));
    setDrafts(openDrafts());
  }, []);
  const [chess, ...others] = [...TEMPLATES, ...layouts];
  const going = (id: string) => drafts[id] && `Carry on: ${drafts[id]}`;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="title-section">Start with a template</h2>
        <p className="px-1 text-sm text-muted-foreground">Pick a board, change a piece or two, name it and play.</p>
      </div>
      <Link to="/make" search={{ template: chess.id }} className={focus}>
        <Card className="prism-edge overflow-hidden transition hover:border-foreground/40">
          <GameCover name={chess.name} id={chess.id} src={menuPicture("classic-wide")} className="aspect-[5/2] w-full" corner="8×8" />
          <div className="flex items-center gap-2 p-3">
            <span className="min-w-0 flex-1 text-sm">{going(chess.id) || chess.line}</span>
            <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
          </div>
        </Card>
      </Link>
      <div className="-mx-3 flex snap-x scroll-px-3 gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0">
        {others.map((t) => (
          <Link key={t.id} to="/make" search={{ template: t.id }} className={`${focus} w-40 shrink-0 snap-start sm:w-auto`}>
            <Tile name={t.name} id={t.id} picture={menuPicture(t.id)} corner={`${t.rows}×${t.cols}`} line={going(t.id) || t.line} />
          </Link>
        ))}
        <Link to="/sandbox" search={{ open: "blank" }} className={`${focus} w-40 shrink-0 snap-start sm:w-auto`}>
          <Tile name="Blank board" id="blank" line="Place every piece yourself, in the full editor." />
        </Link>
      </div>
    </section>
  );
}

function Tile({ name, id, picture, corner, line }: { name: string; id: string; picture?: string; corner?: string; line: string }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden transition hover:border-foreground/40">
      <GameCover name={name} id={id} src={picture} lines={3} className="aspect-[4/3]" corner={corner} />
      <span className="p-3 text-sm text-muted-foreground"><span className="line-clamp-3">{line}</span></span>
    </Card>
  );
}
