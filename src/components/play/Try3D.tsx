import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { canShow3D, open3D } from "@/board3d/prefs";
import { NO_3D } from "@/components/chess/GameBoard";
import { Box } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { saveCurrentMeta, saveDesign } from "@/game/design";
import { STANDARD_ID, STANDARD_NAME, standardDesign } from "@/game/standard";
import { loadSetup } from "@/lib/chess-setup";

const LINK = "text-foreground underline underline-offset-4";

/** The beta of 3D chess: one game against the computer, without a clock, on the 3D board.
 *  Nothing 3D is downloaded or looked up before someone presses the button. */
export function Try3D() {
  const navigate = useNavigate();
  const [cannot, setCannot] = useState(false);
  const start = () => {
    if (!canShow3D()) return setCannot(true);
    const game = `computer:${Date.now()}`;
    open3D(game);
    saveDesign(standardDesign());
    // The level is the player's last one. What they usually choose stays as it is.
    const setup = {
      opponent: "computer",
      level: loadSetup().level,
      color: "w",
      minutes: null,
      increment: 0,
    } as const;
    saveCurrentMeta({ id: `builtin:${STANDARD_ID}`, name: STANDARD_NAME, setup, board3d: game });
    navigate({ to: "/play" });
  };
  return (
    <div className="mt-3 space-y-2">
      <Button variant="outline" className="h-12 w-full" onClick={start}>
        <Box aria-hidden /> Try 3D, beta
      </Button>
      <p className="px-1 text-sm text-muted-foreground">
        One game against the computer, no clock. The full version comes in 1.3.{" "}
        <Link to="/help" hash="contact" className={LINK}>
          Report a problem
        </Link>
      </p>
      <p role="status" className="px-1 text-sm">
        {cannot && NO_3D}
      </p>
    </div>
  );
}

/** Under the 3D board. The link opens beside the game, which isn't saved. */
export function BetaNote() {
  return (
    <p className="w-full board-width px-1 text-center text-sm text-muted-foreground">
      3D beta. The full version comes in 1.3.{" "}
      <a href="/help#contact" target="_blank" rel="noopener" className={LINK}>
        Report a problem
      </a>
    </p>
  );
}
