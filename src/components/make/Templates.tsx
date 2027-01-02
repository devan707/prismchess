import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";
import { loadUserPresets } from "@/game/design";
import { STANDARD_ID } from "@/game/standard";
import { layoutTemplate, TEMPLATES, type Template } from "@/game/templates";
import { openDrafts } from "@/lib/make-draft";
import { StartRow, STARTER } from "./StartRow";

/** What else a game can start from: every board we have, their own, and an empty one. Standard chess has the button over it. */
export function Templates() {
  const [layouts, setLayouts] = useState<Template[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    setLayouts(loadUserPresets().map(layoutTemplate));
    setDrafts(openDrafts());
  }, []);
  const tile = `${STARTER} w-[7.25rem]`, cover = "aspect-[4/3] sm:aspect-[5/3]";
  return (
    <StartRow title="Or start from a board and change it" wide="sm:grid-cols-4 lg:grid-cols-3">
      <Link to="/sandbox" search={{ open: "blank" }} className={tile}><GameCover name="Empty board" id="blank" lines={2} className={cover} /></Link>
      {[...TEMPLATES.filter((t) => t.id !== STANDARD_ID), ...layouts].map((t) => (
        <Link key={t.id} to="/make" search={{ template: t.id }} title={t.line} className={tile}>
          <GameCover name={t.name} id={t.id} src={menuPicture(t.id)} lines={2} className={cover} corner={drafts[t.id] ? "Carry on" : `${t.rows}×${t.cols}`} />
        </Link>
      ))}
    </StartRow>
  );
}
