import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Design, Move, PieceDef } from "@/game/types";
import { getAccountUser } from "@/lib/guest";
import { signUpTo } from "@/lib/redirect-after-auth";
import { errorText } from "@/lib/support-words";
import { sendToMaker } from "@/lib/to-maker.functions";

/** Something for the person who makes the game: a wish the Wizard couldn't make, or a piece that does
 *  something wrong. `about` is what they'd have to type otherwise, and `details` is what was on the screen. */
export interface ForMaker { kind: "wish" | "bug"; about?: string; details: unknown }

const SAYS = {
  wish: { title: "Send it to the maker", line: "What you asked for and what the Wizard made go along.", box: "Anything to add? (optional)" },
  bug: { title: "Something's wrong", line: "The pieces, the board and the moves go along.", box: "What went wrong? (optional)" },
} as const;

export function ToMaker({ it, onClose, onSent }: { it: ForMaker | null; onClose: () => void; onSent?: () => void }) {
  return (
    <Dialog open={!!it} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">{it && <Box it={it} onClose={onClose} onSent={onSent} />}</DialogContent>
    </Dialog>
  );
}

function Box({ it, onClose, onSent }: { it: ForMaker; onClose: () => void; onSent?: () => void }) {
  const send = useServerFn(sendToMaker), say = SAYS[it.kind];
  const [account, setAccount] = useState<boolean | null>(null);
  useEffect(() => { void getAccountUser().then((u) => setAccount(!!u)).catch(() => setAccount(false)); }, []);
  const [text, setText] = useState("");
  const [state, setState] = useState<"busy" | "sent" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("busy");
    setError(null);
    try {
      await send({ data: { kind: it.kind, text: [text.trim(), it.about].filter(Boolean).join("\n").slice(0, 1200) || "No words with it.", details: it.details } });
      setState("sent");
      onSent?.();
    } catch (err) {
      setError(errorText(err));
      setState(null);
    }
  };
  if (state === "sent") return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display">It&rsquo;s sent. Thank you!</DialogTitle>
        <DialogDescription>The answer comes to your messages here.</DialogDescription>
      </DialogHeader>
      <Button className="h-11" onClick={onClose}>Done</Button>
    </>
  );
  if (account === false) return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display">{say.title}</DialogTitle>
        <DialogDescription>With a free account you get an answer. Without one, you can still write to us.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Button asChild className="h-11"><Link {...signUpTo()}>Sign up free</Link></Button>
        <Button asChild variant="outline" className="h-11"><Link to="/help" hash="contact">Write to us</Link></Button>
      </div>
    </>
  );
  return (
    <form onSubmit={go} className="space-y-4">
      <DialogHeader>
        <DialogTitle className="font-display">{say.title}</DialogTitle>
        <DialogDescription>{say.line} So does your player name, for the answer.</DialogDescription>
      </DialogHeader>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={600} aria-label={say.box} placeholder={say.box} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full" disabled={state === "busy" || account === null}>{state === "busy" ? "Sending" : "Send"}</Button>
    </form>
  );
}

/** For the options of a game with pieces that players made. */
export function WrongPiece({ name, design, moves, online }: { name: string; design: Design; moves: Move[]; online?: boolean }) {
  const [it, setIt] = useState<ForMaker | null>(null);
  if (!design.customPieces?.length) return null;
  return (
    <>
      <Button variant="outline" className="w-full" onClick={() => setIt({ kind: "bug", about: `In the game "${name}"${online ? ", online" : ""}, after ${moves.length} moves.`, details: { design, moves } })}>Something&rsquo;s wrong with a piece</Button>
      <ToMaker it={it} onClose={() => setIt(null)} />
    </>
  );
}
export const wrongInTry = (def: PieceDef, start: unknown, moves: Move[], board: unknown): ForMaker => ({ kind: "bug", about: `Trying out "${def.name || "a piece"}", after ${moves.length} moves.`, details: { piece: def, start, moves, board } });
