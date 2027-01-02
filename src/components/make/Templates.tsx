import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";
import { loadUserPresets } from "@/game/design";
import { layoutTemplate, TEMPLATES, type Template } from "@/game/templates";
import { openDrafts } from "@/lib/make-draft";
import { StartRow, STARTER } from "./StartRow";

/** Where a game made by hand starts: an empty board first, then standard chess and every other board we have, all the same size. */
export function Templates() {
  const [layouts, setLayouts] = useState<Template[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    setLayouts(loadUserPresets().map(layoutTemplate));
    setDrafts(openDrafts());
  }, []);
  const tile = `${STARTER} w-32`;
  return (
    <StartRow title="Start from a board" more={<Link to="/sandbox" className="act -mr-2 shrink-0">Full editor</Link>} wide="sm:grid-cols-4">
      <Link to="/sandbox" search={{ open: "blank" }} className={tile}>
        <GameCover name="Blank board" id="blank" lines={2} className="aspect-[4/3] sm:aspect-[2/1]" />
      </Link>
      {[...TEMPLATES, ...layouts].map((t) => (
        <Link key={t.id} to="/make" search={{ template: t.id }} title={t.line} className={tile}>
          <GameCover name={t.name} id={t.id} src={menuPicture(t.id)} lines={2} className="aspect-[4/3] sm:aspect-[2/1]" corner={drafts[t.id] ? "Carry on" : `${t.rows}×${t.cols}`} />
        </Link>
      ))}
    </StartRow>
  );
}
