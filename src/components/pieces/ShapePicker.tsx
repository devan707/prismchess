import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PieceById } from "@/components/chess/PieceGlyph";
import { suggestPieceEmoji } from "@/lib/piece-builder.functions";

const SHAPES = Array.from("🐺🦁🐻🦊🐯🐗🦅🦉🦇🐍🐢🐙🦂🕷🐝🦈🐘🦏🐎🦌🐇🐸🐲🐉🦄👻👹👽🤖🧛🧟🧞🧜🧚🥷🤴👸⚔🗡🏹🛡🪓🔨⚓🏰🗿⚡🔥❄🌟🌙☄🌵🍄💎👑🔮🎭🎲🚀");

/** Ready-made shapes for a piece. The big art library plugs in here. */
export function ShapePicker({ value, onPick, name, description }: {
  value: string; onPick: (shape: string) => void; name: string; description: string;
}) {
  const suggest = useServerFn(suggestPieceEmoji);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);

  const ask = async () => {
    const what = words.trim() || name.trim();
    if (!what) { toast.info("Name your piece or describe it first."); return; }
    setBusy(true);
    try {
      const res = await suggest({ data: { name: name.trim() || what, description: words.trim() || description.trim() } });
      if (res.ok) onPick(res.emoji); else toast.error(res.error);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't pick one right now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Shapes" className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 max-h-52 overflow-y-auto p-0.5">
        {(value && !SHAPES.includes(value) ? [value, ...SHAPES] : SHAPES).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={value === s}
            aria-label={s}
            onClick={() => onPick(s)}
            className={`flex h-11 items-center justify-center rounded-md bg-stone-200 text-2xl dark:bg-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${value === s ? "ring-2 ring-primary" : ""}`}
          >
            <PieceById id="shape" color="w" def={{ id: "shape", name: s, glyph: s, emoji: true }} />
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={words} onChange={(e) => setWords(e.target.value)} placeholder="Or describe it: a coiled snake" maxLength={200} aria-label="Describe the shape" className="h-11 flex-1" />
        <Button type="button" variant="outline" className="h-11" onClick={ask} disabled={busy}>
          <Wand2 className="h-4 w-4 mr-1" /> {busy ? "Looking…" : "Find one"}
        </Button>
      </div>
    </div>
  );
}
