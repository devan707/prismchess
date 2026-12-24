import { useMemo } from "react";
import { Palette } from "@/components/icons";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { initialStateFromDesign } from "@/game/rules";
import { standardDesign } from "@/game/standard";
import { useLooks } from "@/looks/context";
import { MiniBoard } from "./MiniBoard";

/** The set and board in use, with a button to change them. */
export function LooksRow() {
  const { set, board } = useLooks();
  const start = useMemo(() => initialStateFromDesign(standardDesign()), []);
  return (
    <section className="space-y-2">
      <h2 className="px-1 font-display text-base font-semibold">How does it look?</h2>
      <Card className="flex items-center gap-4 p-3">
        <MiniBoard className="w-32 shrink-0" />
        <div className="min-w-0 space-y-3">
          <div>
            <div className="text-sm font-semibold">{set.name} pieces</div>
            <div className="text-sm text-muted-foreground">{board.name} board</div>
          </div>
          <LookSheet
            board={<StillBoard state={start} />}
            trigger={
              <Button variant="outline" className="min-h-11">
                <Palette className="mr-1 h-4 w-4" /> Change
              </Button>
            }
          />
        </div>
      </Card>
    </section>
  );
}
