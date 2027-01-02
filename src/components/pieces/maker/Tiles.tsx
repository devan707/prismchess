import { ArrowUp, Box, ChevronRight, Compass, Crosshair, Expand, Plus, RefreshCw, Shield, Shuffle, Snowflake, Sparkles, Swords, Undo, Users, Wand2, Zap, Flame, type LucideIcon } from "@/components/icons";
import { IDEAS, type Idea, type IdeaIcon, type Shelf } from "./ideas";

const ICON: Record<IdeaIcon, LucideIcon> = {
  swords: Crosshair, after: Swords, burst: Flame, line: ArrowUp, bomb: Zap, again: RefreshCw, pick: Crosshair, go: RefreshCw,
  freeze: Snowflake, shield: Shield, armor: Shield, port: Sparkles, turn: Wand2, change: Shuffle, place: Plus, back: Undo,
  swap: Shuffle, castle: Box, throw: Expand, pull: Compass, along: Users, mirror: Users,
};
const TILE = "pick min-h-[3.5rem] justify-start gap-2.5 px-2.5 py-2 text-left";

/** Everything one shelf has, each a tap away. With `after`, only what can come right after a move. */
export function Tiles({ shelf, after, onPick, onNextMove }: { shelf?: Shelf; after?: boolean; onPick: (idea: Idea) => void; onNextMove?: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
      {onNextMove && <Tile icon={ChevronRight} name="Move another way" line="Like a jump to the side" onClick={onNextMove} />}
      {IDEAS.filter((x) => (!shelf || x.shelf === shelf) && (!after || x.then)).map((x) => <Tile key={x.id} icon={ICON[x.icon]} name={x.name} line={x.line} onClick={() => onPick(x)} />)}
    </div>
  );
}
function Tile({ icon: Icon, name, line, onClick }: { icon: LucideIcon; name: string; line: string; onClick: () => void }) {
  return (
    <button type="button" className={TILE} onClick={onClick}>
      <Icon aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0">
        <span className="block font-semibold leading-tight text-foreground">{name}</span>
        <span className="mt-0.5 block text-xs font-normal leading-tight text-muted-foreground">{line}</span>
      </span>
    </button>
  );
}
