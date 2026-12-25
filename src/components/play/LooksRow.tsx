import { useMemo } from "react";
import { Palette } from "@/components/icons";
import { LookSheet } from "@/components/looks/LookSheet";
import { StillBoard } from "@/components/looks/SampleBoard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { initialStateFromDesign } from "@/game/rules";
import type { Design } from "@/game/types";
import { useLooks, VariantLooks } from "@/looks/context";

/** The set and board in use, with a button to change them. */
export function LooksRow({ design }: { design: Design }) {
  return (
    <VariantLooks art={design.art}>
      <Looks design={design} />
    </VariantLooks>
  );
}

function Looks({ design }: { design: Design }) {
  const { set, board } = useLooks();
  const start = useMemo(() => initialStateFromDesign(design), [design]);
  return (
    <section className="space-y-2">
      <h2 className="title-section">How does it look?</h2>
      <Card className="flex items-center gap-4 p-3">
        {/* Too small for the row numbers and letters. */}
        <div inert aria-hidden className="w-32 shrink-0 **:data-label:hidden"><StillBoard state={start} /></div>
        <div className="min-w-0 space-y-3">
          <div>
            <div className="title-card">{set.name} set</div>
            <div className="text-sm text-muted-foreground">{board.name} board</div>
          </div>
          <LookSheet
            art={design.art}
            rows={design.rows}
            cols={design.cols}
            board={<StillBoard state={start} />}
            trigger={
              <Button variant="outline">
                <Palette className="mr-1 h-4 w-4" /> Change
              </Button>
            }
          />
        </div>
      </Card>
    </section>
  );
}
