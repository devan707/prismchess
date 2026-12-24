import { useEffect, type ReactNode } from "react";
import { Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLooks, VariantLooks } from "@/looks/context";
import { saveLookPrefs, useLookPrefs } from "@/looks/prefs";
import { pullLookPrefs, pushLookPrefs } from "@/looks/sync";
import type { VariantArt } from "@/looks/types";
import { AnimationSwitch } from "@/components/fx/AnimationSwitch";
import { BoardPicker, BoardSample, SetPicker, SetSample } from "./SetPicker";

/** The player's own set and board, for every game on their screen. */
export function MyLooks({ art }: { art?: VariantArt | null }) {
  const prefs = useLookPrefs();
  useEffect(() => void pullLookPrefs(), []);
  const change = (patch: Partial<typeof prefs>) => {
    const next = { ...prefs, ...patch };
    saveLookPrefs(next);
    void pushLookPrefs(next);
  };
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Pieces</h3>
        <SetPicker
          value={prefs.set}
          onChange={(set) => change({ set })}
          autoLabel="Each game's own"
          auto={
            <AsMade art={art}>
              <SetSample />
            </AsMade>
          }
        />
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Board</h3>
        <BoardPicker
          value={prefs.board}
          onChange={(board) => change({ board })}
          autoLabel="Each game's own"
          auto={<AutoBoard art={art} set={prefs.set} />}
        />
      </section>
      <AnimationSwitch />
      <p className="text-xs text-muted-foreground">
        This only changes your screen. The rules and your opponent's view stay the same.
      </p>
    </div>
  );
}

function AsMade({ art, children }: { art?: VariantArt | null; children: ReactNode }) {
  return (
    <VariantLooks asMade art={art}>
      {children}
    </VariantLooks>
  );
}

function AutoBoard({ art, set }: { art?: VariantArt | null; set: string | null }) {
  return (
    <VariantLooks asMade art={{ ...art, set: set ?? art?.set }}>
      <CurrentBoard />
    </VariantLooks>
  );
}

function CurrentBoard() {
  return <BoardSample theme={useLooks().board} />;
}

/** Header button that opens the picker during a game. */
export function LookSheet({ art }: { art?: VariantArt | null }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Change pieces and board">
          <Palette className="h-4 w-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Pieces and board</SheetTitle>
        </SheetHeader>
        <div className="mt-4">
          <MyLooks art={art} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
