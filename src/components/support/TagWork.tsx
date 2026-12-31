import { useEffect, useState } from "react";
import { PiecePicker } from "@/components/community/PiecePicker";
import { Sparkles, Swords, X } from "@/components/icons";
import { GamePicker } from "@/components/play/GamePicker";
import { Button } from "@/components/ui/button";
import { findPlayable } from "@/lib/playable";
import { loadWork, unfinishedWork } from "@/lib/sandbox-work";
import type { SupportTags } from "@/lib/support-about";

/** What they picked, before it's sent. */
export interface Tagged { game?: { id: string; name: string }; piece?: { id: string; name: string } }

/** The game that's open in the editor and was never saved. */
const OPEN = "open:work";

/** What goes with the message. A game that's only on this device goes along whole. */
export async function tagsFor({ game, piece }: Tagged): Promise<SupportTags | undefined> {
  if (!game && !piece) return undefined;
  const kept = game && /^(builtin|published):/.test(game.id);
  const design = !game || kept ? undefined : game.id === OPEN ? loadWork()?.design : (await findPlayable(game.id).catch(() => null))?.design;
  return {
    ...(game ? { game: { ...game, ...(design ? { design: design as unknown as Record<string, unknown> } : {}) } } : {}),
    ...(piece ? { piece: piece.id } : {}),
  };
}

/** "Which game or piece is it?", so whoever answers can open the very one. */
export function TagWork({ value, onChange, hasAccount }: { value: Tagged; onChange: (t: Tagged) => void; hasAccount: boolean }) {
  const [picking, setPicking] = useState<"game" | "piece" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { const w = unfinishedWork(); setOpen(w ? w.name.trim() || "Untitled game" : null); }, []);
  const chip = (k: "game" | "piece", name: string) => (
    <span className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg border pl-3 text-sm">
      <span className="min-w-0 flex-1 truncate"><span className="text-muted-foreground">{k === "game" ? "Game: " : "Piece: "}</span>{name}</span>
      <button type="button" aria-label={`Remove ${name}`} onClick={() => onChange({ ...value, [k]: undefined })} className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center"><X className="h-4 w-4" aria-hidden /></button>
    </span>
  );
  return (
    <div role="group" aria-labelledby="tag-work" className="space-y-2">
      <p id="tag-work" className="text-sm font-medium">Which game or piece is it? <span className="font-normal text-muted-foreground">(optional)</span></p>
      {value.game && chip("game", value.game.name)}
      {value.piece && chip("piece", value.piece.name)}
      <div className="flex flex-wrap gap-2">
        {!value.game && open && <Button type="button" variant="outline" className="h-11 max-w-full" onClick={() => onChange({ ...value, game: { id: OPEN, name: open } })}><Swords aria-hidden /> <span className="truncate">{open}, not saved yet</span></Button>}
        {!value.game && <Button type="button" variant="outline" className="h-11" onClick={() => setPicking("game")}><Swords aria-hidden /> Pick a game</Button>}
        {/* A piece is kept on an account. Without one, it's in the game. */}
        {!value.piece && hasAccount && <Button type="button" variant="outline" className="h-11" onClick={() => setPicking("piece")}><Sparkles aria-hidden /> Pick a piece</Button>}
      </div>
      {picking === "game" && <GamePicker chosen="" onPick={(g) => { onChange({ ...value, game: { id: g.id, name: g.name.slice(0, 120) } }); setPicking(null); }} onClose={() => setPicking(null)} />}
      {picking === "piece" && <PiecePicker all onPick={(card) => { onChange({ ...value, piece: { id: card.post.id, name: card.post.name } }); setPicking(null); }} onClose={() => setPicking(null)} />}
    </div>
  );
}
