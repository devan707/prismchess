import { useEffect, useState, type ReactNode } from "react";
import { GameCover } from "@/components/GameCover";
import { Check } from "@/components/icons";
import { FullScreen } from "@/components/make/FullScreen";
import { useBackCloses } from "@/hooks/useBackCloses";
import { menuPicture } from "@/components/menuPicture";
import { Button } from "@/components/ui/button";
import { BUILTIN_GAMES, loadSavedGames } from "@/game/library";
import { sharedPicks, type GamePick } from "@/lib/game-picks";
import { findPlayable } from "@/lib/playable";
import { listDiscoveryGames } from "@/lib/social.functions";
import { GameDetails } from "./GameDetails";

export const BUILTIN_PICKS: GamePick[] = BUILTIN_GAMES.map((g) => ({
  id: `builtin:${g.id}`, name: g.name, line: g.description, cover: menuPicture(g.id), rows: g.rows, cols: g.cols,
}));

const savedPicks = (): GamePick[] =>
  loadSavedGames().map((g) => ({ id: `saved:${g.id}`, name: g.name, line: g.description, rows: g.design.rows, cols: g.design.cols }));

/** How many shared games show before "Show all". */
const FIRST = 12;

/** Every game there is to play, with its cover, and a look inside each one. */
export function GamePicker({ chosen, onPick, onClose }: { chosen: string; onPick: (g: GamePick) => void; onClose: () => void }) {
  useBackCloses(true, onClose);
  const [mine] = useState(savedPicks);
  const [shared, setShared] = useState<GamePick[] | "offline" | null>(null);
  const [all, setAll] = useState(false);
  const [looking, setLooking] = useState<GamePick | null>(null);
  useEffect(() => {
    let alive = true;
    listDiscoveryGames().then((d) => alive && setShared(sharedPicks(d))).catch(() => alive && setShared("offline"));
    return () => { alive = false; };
  }, []);

  const tiles = (games: GamePick[]) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {games.map((g) => <Tile key={g.id} game={g} chosen={g.id === chosen} onPick={() => onPick(g)} onLook={() => setLooking(g)} />)}
    </div>
  );
  return (
    <FullScreen title="Pick a game" line="Tap a cover to choose it. Details shows the board and the pieces." onClose={onClose}>
      <div className="space-y-6">
        <Group title="Built in">{tiles(BUILTIN_PICKS)}</Group>
        <Group title="Made by players">
          {!shared ? <Note>Loading…</Note>
            : shared === "offline" ? <Note>Couldn't load these. Check your connection.</Note>
            : !shared.length ? <Note>No shared games yet.</Note>
            : tiles(all ? shared : shared.slice(0, FIRST))}
          {Array.isArray(shared) && shared.length > FIRST && !all && (
            <Button variant="outline" className="w-full" onClick={() => setAll(true)}>Show all {shared.length}</Button>
          )}
        </Group>
        {mine.length > 0 && <Group title="Yours">{tiles(mine)}</Group>}
      </div>
      {looking && (
        <GameDetails
          key={looking.id}
          name={looking.name}
          find={() => findPlayable(looking.id)}
          back
          gone="It may have been taken down. Pick another one."
          onClose={() => setLooking(null)}
          footer={<Button className="h-12 w-full text-base" onClick={() => onPick(looking)}>Choose this game</Button>}
        />
      )}
    </FullScreen>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p role="status" className="px-1 text-sm text-muted-foreground">{children}</p>;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="title-section">{title}</h2>
      {children}
    </section>
  );
}

function Tile({ game: g, chosen, onPick, onLook }: { game: GamePick; chosen: boolean; onPick: () => void; onLook: () => void }) {
  return (
    <div className={`prism-panel flex flex-col overflow-hidden rounded-xl border ${chosen ? "border-primary" : ""}`}>
      <button
        type="button"
        aria-pressed={chosen}
        onClick={onPick}
        className="flex flex-1 cursor-pointer flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <GameCover as="span" name={g.name} id={g.id} src={g.cover} lines={3} className="aspect-[4/3] w-full" corner={g.rows && g.cols ? `${g.rows}×${g.cols}` : undefined} />
        <span className="block space-y-1 px-3 pt-3 text-sm text-muted-foreground">
          {chosen && <span className="flex items-center gap-1 font-medium text-foreground"><Check aria-hidden className="h-4 w-4" /> Chosen</span>}
          {g.by && <span className="block truncate text-xs">by {g.by}</span>}
          {g.line && <span className="line-clamp-2">{g.line}</span>}
        </span>
      </button>
      <div className="grid p-3">
        <Button variant="outline" aria-label={`Details of ${g.name}`} onClick={onLook}>Details</Button>
      </div>
    </div>
  );
}
