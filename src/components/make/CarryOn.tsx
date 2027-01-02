import { useLayoutEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Pencil, X } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { loadUserPresets } from "@/game/design";
import { dropOwn, findTemplate, isOwn } from "@/game/templates";
import { dropDrawn } from "@/lib/drawn-pictures";
import { dropDraft, openDrafts } from "@/lib/make-draft";
import { dropPieceDraft, loadPieceDraft } from "@/lib/piece-draft";
import { dropWork, unfinishedWork } from "@/lib/sandbox-work";

interface Started { key: string; name: string; what: string; to: { to: "/" }; /** What they lose, before they do. */ line: string; drop: () => void }
const NO_NAME = "Not named yet";

/** What they started on this device and haven't saved. */
function started(): Started[] {
  const layouts = loadUserPresets(), all: Started[] = [];
  const piece = loadPieceDraft("new"), work = unfinishedWork();
  if (piece?.lines.length) all.push({
    key: "piece", name: piece.name.trim() || NO_NAME, what: "Piece", to: { to: "/pieces/new", search: { way: "hand" } } as never,
    line: "What you started goes away, and so do the pictures the Wizard drew for it.", drop: () => { dropPieceDraft("new"); void dropDrawn("new"); },
  });
  if (work) all.push({
    key: "work", name: work.name.trim() || NO_NAME, what: "Game", to: { to: "/sandbox", search: { open: "work" } } as never,
    line: "Your changes to it go away. A copy you saved or shared stays.", drop: dropWork,
  });
  const games = Object.entries(openDrafts()).flatMap(([id, name]): Started[] => (findTemplate(id, layouts) ? [{
    key: id, name, what: "Game", to: { to: "/make", search: { template: id } } as never,
    line: "Your changes to it go away. A copy you saved or shared stays.", drop: () => { dropDraft(id); if (isOwn(id)) dropOwn(id); },
  }] : []));
  return [...all, ...games.sort((a, b) => (a.key < b.key ? 1 : -1))];
}

/** On top of Create: back to what they were making, one tap away, in one slim line. */
export function CarryOn() {
  const [list, setList] = useState<Started[]>([]);
  useLayoutEffect(() => setList(started()), []);
  const drop = async (s: Started) => {
    if (!(await ask({ title: `Delete ${s.name}?`, line: s.line, yes: "Delete", danger: true }))) return;
    s.drop();
    setList(started());
  };
  if (!list.length) return null;
  return (
    <section aria-label="Carry on">
      <ul className="-mx-3 flex snap-x scroll-px-3 gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {list.map((s) => (
          <li key={s.key} className={`prism-panel flex min-w-0 shrink-0 snap-start items-center rounded-lg border ${list.length === 1 ? "w-full sm:w-auto" : "w-[82%] sm:w-auto"} sm:max-w-sm`}>
            <Link {...s.to} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg pl-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Pencil aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 truncate"><span className="text-muted-foreground">Carry on: </span><span className="font-medium">{s.name}</span><span className="text-muted-foreground"> · {s.what}</span></span>
            </Link>
            <button type="button" aria-label={`Delete ${s.name}`} onClick={() => void drop(s)} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
    </section>
  );
}
