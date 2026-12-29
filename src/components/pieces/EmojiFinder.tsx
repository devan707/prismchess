import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Wand2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { suggestPieceEmoji } from "@/lib/piece-builder.functions";
import { SHARDS } from "@/lib/shards";
import { usePaid } from "./maker/Paid";

/** For when nothing in the library fits: describe it and get an emoji. */
export function EmojiFinder({ value, onPick, name, description }: {
  value: string; onPick: (emoji: string) => void; name: string; description: string;
}) {
  const suggest = useServerFn(suggestPieceEmoji);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);

  const paid = usePaid(SHARDS.small, "The Wizard can find an emoji that fits.");

  const ask = async () => {
    const what = words.trim() || name.trim();
    if (!what) { toast.info("Name your piece or describe it first."); return; }
    if (!paid.begin()) return;
    setBusy(true);
    try {
      const res = await suggest({ data: { name: name.trim() || what, description: words.trim() || description.trim() } });
      if (res.chest) paid.setChest(res.chest);
      if (res.ok) onPick(res.emoji); else toast.error(res.error);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't find one right now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1.5"><div className="flex items-center gap-2">
      {value && <span className="text-2xl" aria-label="Chosen emoji">{value}</span>}
      <Input value={words} onChange={(e) => setWords(e.target.value)} placeholder="Nothing fits? Describe it" maxLength={200} aria-label="Describe an emoji" className="h-11 flex-1" />
      <Button type="button" variant="outline" className="h-11" onClick={ask} disabled={busy || paid.short}>
        <Wand2 className="h-4 w-4 mr-1" /> {busy ? "Looking…" : "Find an emoji"}
      </Button>
    </div>
    {paid.note && <p className="text-xs tabular-nums text-muted-foreground">{paid.note}</p>}
    {paid.more}
    {paid.sheet}
    </div>
  );
}
