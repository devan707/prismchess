import { Link } from "@tanstack/react-router";
import { GameCover } from "@/components/GameCover";
import { Card } from "@/components/ui/card";
import { startOf } from "@/lib/playable";

/** One game to pick on the Play screen. The whole tile opens its choices. */
export function GameTile({ id, name, rows, cols, line, picture }: {
  /** The id a started game carries, such as builtin:menagerie-8. */
  id: string;
  name: string;
  rows?: number | null;
  cols?: number | null;
  line?: string | null;
  picture?: string | null;
}) {
  return (
    <Link {...startOf(id)} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="flex h-full flex-col overflow-hidden transition hover:border-foreground/40">
        <GameCover name={name} id={id} src={picture} as="h3" lines={3} className="aspect-[4/3]" corner={rows && cols ? `${rows}×${cols}` : undefined} />
        {line && <span className="p-3 text-sm text-muted-foreground"><span className="line-clamp-2">{line}</span></span>}
      </Card>
    </Link>
  );
}
