import { useEffect, useLayoutEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import teapot from "@/assets/looks/weird/walking-teapot_white.webp";
import { ChevronRight } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { loadSavedGames } from "@/game/library";
import { loadFirstPiece, pieceName, type FirstPiece } from "@/lib/first-piece";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The way into the first lessons. It goes away once someone made a piece there or skipped them,
 *  or has games of their own already. */
export function FirstPieceCard({ from }: { from?: "create" }) {
  const [begun, setBegun] = useState<FirstPiece | null>(null);
  const [gone, setGone] = useState(false);
  useBeforePaint(() => {
    const f = loadFirstPiece();
    setBegun(f);
    setGone(f ? f.step === 4 || !!f.skipped : loadSavedGames().length > 0);
  }, []);
  if (gone) return null;
  const going = begun && begun.step > 1;
  return (
    <Link to="/learn" search={from ? { from } : {}} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="prism-edge flex items-center gap-3 p-3 transition hover:border-foreground/40">
        <img src={teapot} alt="" width={64} height={64} className="h-16 w-16 shrink-0 object-contain" />
        <span className="min-w-0 flex-1">
          <span className="title-card block">{going ? "Carry on with your piece" : "Make your first piece"}</span>
          <span className="block text-sm text-muted-foreground">{going ? `${pieceName(begun)}: lesson ${begun.step} of 3 is next.` : "3 short lessons, then play with it."}</span>
        </span>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Card>
    </Link>
  );
}
