import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArtEditor, type EditedArt } from "@/components/art/ArtEditor";
import { Sparkles } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { drawPiece, myCredits } from "@/lib/credits.functions";
import { getAccountUser } from "@/lib/guest";
import { openPicture } from "@/lib/image-edit";
import { signInTo } from "@/lib/redirect-after-auth";

/** How many free AI credits are left. Null for a visitor, and while it isn't known. */
export function useCredits() {
  const get = useServerFn(myCredits);
  const [left, setLeft] = useState<number | null>(null);
  const look = useCallback(async () => {
    try { if (await getAccountUser()) setLeft(await get({})); } catch { /* the count just isn't shown */ }
  }, [get]);
  useEffect(() => { void look(); }, [look]);
  return [left, setLeft] as const;
}

export function CreditCount({ left }: { left: number }) {
  return (
    <button
      type="button"
      aria-label={`${left} free AI ${left === 1 ? "credit" : "credits"} left`}
      onClick={() => toast.message(`${left} free AI ${left === 1 ? "credit" : "credits"}`, { description: "Asking the Wizard is free. A new picture takes 1." })}
      className="inline-flex h-11 cursor-pointer items-center gap-1 px-2 text-sm font-semibold tabular-nums text-maker-word focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sparkles className="h-4 w-4" /> {left}
    </button>
  );
}

/** "Have it drawn": say what it looks like, get two pictures, and take one into the editor. */
export function Drawing({ words, left, onLeft, onDone, onLeave }: {
  /** What the player asked the Wizard to draw, or nothing yet. */
  words: string;
  left: number | null;
  onLeft: (left: number | null) => void;
  onDone: (art: EditedArt) => void;
  /** Keeps the piece before the sign-in page opens. */
  onLeave: () => void;
}) {
  const navigate = useNavigate();
  const draw = useServerFn(drawPiece);
  const [text, setText] = useState(words);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<string[]>([]);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const none = left === 0;

  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || none || text.trim().length < 2) return;
    setBusy(true);
    try {
      if (!(await getAccountUser())) {
        onLeave();
        toast.message("Drawing needs a free account. Your piece waits here.");
        await navigate(signInTo());
        return;
      }
      const res = await draw({ data: { text: text.trim() } });
      onLeft(res.left);
      if (res.ok) setMade(res.pictures); else toast.error(res.error);
    } catch {
      toast.error("We couldn't reach the Wizard. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };
  const take = async (url: string) => {
    try {
      const blob = await (await fetch(url)).blob();
      setSource(await openPicture(new File([blob], "piece", { type: blob.type })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't open that picture.");
    }
  };

  return (
    <section className="space-y-3 rounded-lg border p-3.5" id="have-it-drawn">
      <div>
        <h2 className="text-[0.95rem] font-bold">What should it look like?</h2>
        <p className="text-sm text-muted-foreground">{made.length ? `Tap ${made.length > 1 ? "one" : "it"} to use it.` : "The Wizard makes two pictures to pick from."}</p>
      </div>
      {made.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {made.map((url, i) => (
            <button key={i} type="button" onClick={() => void take(url)} aria-label={`Use picture ${i + 1}`} className="pick aspect-square p-2"><img src={url} alt="" className="max-h-full max-w-full object-contain" /></button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => void go(e)} className="space-y-2">
        <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} autoComplete="off" aria-label="What should it look like?" placeholder="A dragon made of glass" className="h-12 text-base md:text-base" />
        <Button type="submit" variant={made.length ? "outline" : "secondary"} className="h-12 w-full text-[0.95rem] font-semibold" disabled={busy || none || text.trim().length < 2}>
          <Sparkles /> {busy ? "Drawing…" : none ? "No credits left" : made.length ? "Draw two more for 1 credit" : "Draw it for 1 credit"}
        </Button>
        {left !== null && <p className="text-center text-sm text-muted-foreground">{none ? "You've used your free credits. More ways to get them come later." : `You have ${left} free ${left === 1 ? "credit" : "credits"}.`}</p>}
      </form>
      {source && <ArtEditor drawn kind="piece" source={source} onClose={() => setSource(null)} onDone={(art) => { setSource(null); onDone(art); }} />}
    </section>
  );
}
