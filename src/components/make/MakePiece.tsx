import { Link } from "@tanstack/react-router";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Hammer } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { OUR_LINES } from "@/game/ours";
import { PIECE_LIBRARY } from "@/game/pieces";
import { FROM_NOTHING } from "@/lib/piece-start";
import { AskWizard, FrontDoor } from "./FrontDoor";
import { StartRow, STARTER } from "./StartRow";

const PIECES = ["Q", "N", "B", "R", "K", "P", ...Object.keys(OUR_LINES)];

/** On Create: a new piece, built by hand, asked from the Wizard, or started from one that's there already. */
export function MakePiece() {
  return (
    <FrontDoor
      id="make-piece" title="Make a piece" line="Choose how it moves, attacks and looks. Use it in any game."
      art={<span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-piece-tile text-[2.6rem]"><PieceById id="D" color="w" def={PIECE_LIBRARY.D} /></span>}
      build={<Button asChild className="px-2"><Link to="/pieces/new" search={{ way: "hand", start: FROM_NOTHING }}><Hammer /> Build a piece</Link></Button>}
      wizard={<Button asChild variant="secondary" className="px-2"><Link to="/pieces/new" search={{ way: "wizard" }}><AskWizard /></Link></Button>}
    >
      <StartRow title="Or start from one and change it" wide="sm:grid-cols-8 lg:grid-cols-6">
        {PIECES.map((id) => (
          <Link key={id} to="/pieces/new" search={{ way: "hand", start: id }} className={`${STARTER} flex w-[4.5rem] flex-col`}>
            <span aria-hidden className="flex aspect-[5/4] items-center justify-center bg-piece-tile text-[2.3rem]"><PieceById id={id} color="w" def={PIECE_LIBRARY[id]} /></span>
            <span className="flex min-h-8 flex-1 items-center justify-center px-0.5 py-1 text-center text-[11px] font-medium leading-tight">{PIECE_LIBRARY[id]!.name}</span>
          </Link>
        ))}
      </StartRow>
    </FrontDoor>
  );
}
