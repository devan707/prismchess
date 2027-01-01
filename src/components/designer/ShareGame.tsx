import { useEffect, useRef, useState } from "react";
import { Pencil, Share2, Wand2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ask } from "@/components/ui/ask";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { pieceLines } from "@/game/explain";
import { PIECE_LIBRARY } from "@/game/pieces";
import { buildBaseTutorial, fitGuide, type GameTutorial, type TutorialSlide } from "@/game/tutorials";
import type { Design } from "@/game/types";
import { toast } from "sonner";
import { ShowWish } from "@/components/pieces/maker/AskedHim";
import { usePaid } from "@/components/pieces/maker/Paid";
import { SHARDS, type Chest } from "@/lib/shards";
import type { useKeepGame } from "./useKeepGame";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  about: string;
  onAbout: (text: string) => void;
  design: Design;
  guide: GameTutorial | undefined;
  onGuide: (guide: GameTutorial) => void;
  write: ReturnType<typeof useKeepGame>["tutorialFor"];
  /** It's out already, so this changes what players see. */
  updating: boolean;
  busy: boolean;
  onShare: () => void;
  /** What they asked the Wizard for, when he made it, and whether it goes along. */
  wish?: { words: string; on: boolean; onChange: (on: boolean) => void };
}

/** The last look before a game goes to everyone: what it says about itself, and the
 *  guide new players get. The first version is written for the maker, who can change it. */
export function ShareGame({ open, onOpenChange, name, about, onAbout, design, guide, onGuide, write, updating, busy, onShare, wish }: Props) {
  const [writing, setWriting] = useState(false);
  const turn = useRef(0);
  const plain = (text: string) => buildBaseTutorial({ name, description: text.trim(), design });
  const start = async (onChest?: (c: Chest) => void) => {
    const mine = ++turn.current;
    setWriting(true);
    const made = await write({ name, description: about.trim() }, design, !onChest);
    if (made.chest) onChest?.(made.chest);
    // Closed meanwhile. What was paid for is still theirs.
    if (made.guide) onGuide(made.guide); else if (!onChest) onGuide(plain(about)); else if (mine === turn.current) toast.error(made.error);
    if (mine === turn.current) setWriting(false);
  };
  // The first page starts as these words, and follows them until the maker rewrites it.
  const describe = (text: string) => {
    onAbout(text);
    const [first, ...rest] = guide?.slides ?? [];
    if (guide && first && first.body === plain(about).slides[0].body) onGuide({ ...guide, slides: [{ ...first, body: plain(text).slides[0].body }, ...rest] });
  };
  // Written once, when the box opens. After that only when the maker asks for it.
  useEffect(() => {
    // With nothing said about the game yet, the plain guide is the start.
    if (open && !guide) { if (about.trim()) void start(); else onGuide(plain("")); }
    if (!open) { turn.current++; setWriting(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display">{updating ? "Update" : "Share"} {name}</DialogTitle>
          <DialogDescription>
            {updating ? "Public games get the new version. Private games still need a cover before publishing." : "Step 1 of 3: About. Next, add a cover. Only then can you publish it for everyone."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="about">What's it about?</Label>
          <Textarea id="about" value={about} onChange={(e) => describe(e.target.value)} maxLength={2000} rows={3} placeholder="What's different from normal chess?" />
        </div>
        <GuideEditor design={design} guide={guide} onGuide={onGuide} writing={writing} onWrite={async (onChest) => {
          if (guide?.generatedBy === "maker" && !(await ask({ title: "Write it again?", line: "This replaces the guide, with the words you changed.", yes: "Write it again", danger: true }))) return;
          void start(onChest);
        }} canWrite={!!about.trim()} />
        {wish?.words && <ShowWish wish={wish.words} on={wish.on} onChange={wish.onChange} />}
        <Button onClick={onShare} disabled={busy || writing || !guide || !about.trim()}>
          <Share2 /> {busy ? "One moment…" : updating ? "Save changes and continue" : "Next: add a cover"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** Every page of the guide, each one a tap away from being changed. */
function GuideEditor({ design, guide, onGuide, writing, onWrite, canWrite }: {
  design: Design; guide: GameTutorial | undefined; onGuide: (g: GameTutorial) => void; writing: boolean; onWrite: (onChest: (c: Chest) => void) => void; canWrite: boolean;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const paid = usePaid(SHARDS.guide, "The Wizard can write the guide for you.");
  const slides = guide ? fitGuide(guide, design).slides : [];
  const change = (i: number, patch: Partial<TutorialSlide>) =>
    onGuide({ slides: slides.map((s, n) => (n === i ? { ...s, ...patch } : s)), generatedBy: "maker" });

  return (
    <section className="space-y-2">
      <div>
        <h3 className="title-card">How to play</h3>
        <p className="text-sm text-muted-foreground">
          New players read this first. We add how each piece moves and the rules, so you only write what you want to say.
        </p>
      </div>
      {writing ? (
        <p role="status" className="py-4 text-center text-sm text-muted-foreground">Writing the guide…</p>
      ) : (
        <ol className="divide-y rounded-md border">
          {slides.map((s, i) => {
            const moves = s.pieceId ? pieceLines(design.customPieces.find((p) => p.id === s.pieceId) ?? PIECE_LIBRARY[s.pieceId]) : null;
            return (
              <li key={i} className="p-3">
                {editing === i ? (
                  <div className="space-y-2">
                    <Input aria-label="Title" value={s.title} maxLength={80} onChange={(e) => change(i, { title: e.target.value })} />
                    {moves && <p className="text-xs text-muted-foreground">We add: {moves.join(" ")}</p>}
                    {s.bullets ? (
                      <Textarea
                        aria-label="One tip on each line"
                        value={s.bullets.join("\n")}
                        rows={5}
                        maxLength={1500}
                        onChange={(e) => change(i, { bullets: e.target.value.split("\n") })}
                      />
                    ) : (
                      <Textarea aria-label="Text" value={s.body ?? ""} rows={4} maxLength={800} onChange={(e) => change(i, { body: e.target.value })} />
                    )}
                    <Button size="sm" className="min-h-11" onClick={() => {
                      if (s.bullets) change(i, { bullets: s.bullets.map((b) => b.trim()).filter(Boolean) });
                      setEditing(null);
                    }}>Done</Button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setEditing(i)} aria-label={`Change "${s.title}"`} className="flex w-full cursor-pointer items-start gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{s.title}</span>
                      <span className="line-clamp-2 text-sm text-muted-foreground">{s.body || s.bullets?.join(" ") || (s.pieceId ? "We add how it moves." : "Nothing written yet.")}</span>
                    </span>
                    <Pencil aria-hidden className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <Button type="button" variant="ghost" size="sm" className="min-h-11" disabled={writing || !canWrite || paid.short} onClick={() => { if (paid.begin()) onWrite(paid.setChest); }}>
        <Wand2 /> {guide ? "Write it again for me" : "Write it for me"}
      </Button>
      {paid.note && !writing && <p className="px-3 text-xs tabular-nums text-muted-foreground">{paid.note}</p>}
      {paid.more}
      {paid.sheet}
    </section>
  );
}
