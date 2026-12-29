import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useChest } from "@/components/pieces/maker/Chest";
import { settleLost } from "@/components/pieces/maker/usePaidDrawing";
import type { PieceId } from "@/game/types";
import { lostDrawing } from "@/lib/chest.functions";
import { loadDrawn, withDrawn } from "@/lib/drawn-pictures";

export type LookDrawings = ReturnType<typeof useLookDrawings>;

/** What the Wizard drew for the pieces of one game. The page holds it, so closing a piece while he
 *  draws loses nothing, and opening it again can't pay twice. */
export function useLookDrawings(template: string) {
  const lost = useServerFn(lostDrawing);
  const { chest, setChest, guest } = useChest();
  const [made, setMade] = useState<Record<PieceId, string[]>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (guest === false) void settleLost(lost, setChest).catch(() => {}); }, [guest, lost, setChest]);
  /** Where they're kept on this device. */
  const keep = useCallback((id: PieceId) => `look:${template}:${id}`, [template]);
  const add = useCallback((id: PieceId, more: string[]) => setMade((was) => ({ ...was, [id]: withDrawn(more, was[id] ?? []) })), []);
  /** The ones from before go after what came meanwhile. */
  const load = useCallback(async (id: PieceId) => {
    const all = await loadDrawn(keep(id));
    if (all.length) setMade((was) => ({ ...was, [id]: withDrawn(was[id] ?? [], all) }));
  }, [keep]);
  return { chest, setChest, made, add, load, keep, busy, setBusy };
}
