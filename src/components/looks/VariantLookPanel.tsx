import { useState } from "react";
import { PieceById } from "@/components/chess/PieceGlyph";
import { Button } from "@/components/ui/button";
import type { Design, PieceDef, PieceId } from "@/game/types";
import { useLooks, VariantLooks } from "@/looks/context";
import type { PieceLook, VariantArt } from "@/looks/types";
import { LookPickerDialog } from "./LookPicker";
import { BoardPicker, BoardSample, SetPicker, SetSample } from "./SetPicker";

interface Props {
  design: Design;
  registry: Record<PieceId, PieceDef>;
  onChange: (art: VariantArt | undefined) => void;
}

/** Drops empty fields, so a variant nobody styled stores nothing extra. */
export function tidyArt(art: VariantArt): VariantArt | undefined {
  const out: VariantArt = {};
  if (art.set) out.set = art.set;
  if (art.board) out.board = art.board;
  if (art.looks && Object.keys(art.looks).length > 0) out.looks = art.looks;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Sandbox panel: the look a variant starts with. All of it is optional. */
export function VariantLookPanel({ design, registry, onChange }: Props) {
  const art = design.art ?? {};
  const [editing, setEditing] = useState<PieceId | null>(null);
  const used = [...new Set(design.placements.map((p) => p.pieceId))].filter((id) => registry[id]);
  const set = (patch: VariantArt) => onChange(tidyArt({ ...art, ...patch }));
  const setLook = (id: PieceId, look: PieceLook | null) => {
    const looks = { ...art.looks };
    if (look) looks[id] = look;
    else delete looks[id];
    set({ looks });
  };

  return (
    <details className="rounded-lg border bg-card p-3">
      <summary className="cursor-pointer font-display text-sm font-semibold">
        Pieces and board
      </summary>
      <div className="mt-2 space-y-4">
        <p className="text-[11px] text-muted-foreground">
          How this game looks when someone opens it. Players can still use their own set.
        </p>
        <SetPicker
          value={art.set ?? null}
          onChange={(id) => set({ set: id ?? undefined })}
          autoLabel="Standard"
          auto={
            <VariantLooks asMade>
              <SetSample />
            </VariantLooks>
          }
        />
        <BoardPicker
          value={art.board ?? null}
          onChange={(id) => set({ board: id ?? undefined })}
          autoLabel="Goes with the set"
          auto={
            <VariantLooks asMade art={{ set: art.set }}>
              <SetBoard />
            </VariantLooks>
          }
        />
        {used.length > 0 && (
          <details>
            <summary className="cursor-pointer text-xs font-semibold">
              Change one piece's look
            </summary>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {used.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditing(id)}
                  title={registry[id].name}
                  aria-label={`Change the look of ${registry[id].name}`}
                  className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-md border bg-stone-200 hover:border-foreground/40 ${
                    art.looks?.[id] ? "ring-2 ring-foreground" : ""
                  }`}
                >
                  <PieceById id={id} color="w" def={registry[id]} className="text-2xl" />
                </button>
              ))}
            </div>
          </details>
        )}
      </div>
      {editing && registry[editing] && (
        <LookPickerDialog
          open
          onOpenChange={(open) => !open && setEditing(null)}
          title={`${registry[editing].name} in this game`}
          value={art.looks?.[editing]}
          onChange={(look) => {
            setLook(editing, look);
            setEditing(null);
          }}
          onReset={
            art.looks?.[editing]
              ? () => {
                  setLook(editing, null);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </details>
  );
}

function SetBoard() {
  return <BoardSample theme={useLooks().board} />;
}
