import { loadFirstPiece, pieceDef, saveFirstPiece } from "@/lib/first-piece";
import { getAccountUser } from "@/lib/guest";
import { savePiece } from "@/lib/piece-builder.functions";

const send = () => {
  const def = pieceDef(loadFirstPiece()!);
  return savePiece({ data: { name: def.name, description: def.description, def: def as unknown as Record<string, unknown>, visibility: "private" } });
};

let going: Promise<boolean> | null = null;

/** Puts the piece from the first lessons on the player's account, for them alone, so it counts
 *  like any other piece they made. Each piece goes once. Without an account it waits on this
 *  device until there is one. Says whether it was saved just now. */
export function keepFirstPiece(save: () => Promise<unknown> = send, player: () => Promise<unknown> = getAccountUser): Promise<boolean> {
  return (going ??= (async () => {
    const f = loadFirstPiece();
    if (f?.step !== 4 || f.kept || !(await player())) return false;
    await save();
    // They may have started over while it was on its way.
    const now = loadFirstPiece();
    if (now?.id === f.id) saveFirstPiece({ ...now, kept: true });
    return true;
  })().finally(() => { going = null; }));
}
