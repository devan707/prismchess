import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Heart } from "@/components/icons";
import { Ideas, TalkAbout } from "@/components/npcs/NpcChat";
import { whatWentWrong } from "@/components/npcs/words";
import { AvatarFace } from "@/components/profile/AvatarFace";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { NpcPost } from "@/lib/npc-voice";
import { npcOf, type NpcKey } from "@/lib/npcs";
import { decideNpc, putBackGateHold, type GateLine, type NpcLine } from "@/lib/npcs.functions";
import { when } from "@/lib/when";

const WHERE: Record<NpcPost, string> = {
  update: "A new topic in Updates", new_topic: "A new topic in the forum", letter: "A private message",
  message: "To a private message",
  topic: "In the forum", reply: "In the forum, to an answer", game: "Under a game", comment: "Under a game, to an answer", request: "To a request", support: "To a support message",
};
export const problem = (e: unknown) => toast.error(whatWentWrong(e));
export const clock = (at: string) => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export function Face({ npc, small }: { npc: NpcKey; small?: boolean }) {
  return <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted ${small ? "h-8 w-8" : "h-11 w-11"}`}><AvatarFace npc={npc} /></span>;
}

/** Something the Gatekeeper hides, with its reason, or a note it sent. The staff can overrule a hold. */
export function Held({ line, onDone }: { line: GateLine; onDone: () => Promise<unknown> }) {
  const [busy, setBusy] = useState(false);
  const back = async () => {
    setBusy(true);
    await putBackGateHold({ data: { id: line.id } }).then(() => toast.success("It shows again, and the Gatekeeper leaves it alone")).catch(problem);
    await onDone();
    setBusy(false);
  };
  return (
    <article className="prism-panel space-y-1.5 rounded-xl border p-3 text-sm">
      <p className="text-xs text-muted-foreground">{line.what === "piece" ? "Piece" : "Game"}{line.by && `, by ${line.by}`}, {when(line.at)}</p>
      <p className="font-medium [overflow-wrap:anywhere]">{line.name}</p>
      <p className="[overflow-wrap:anywhere]">{line.says} <span className="text-muted-foreground">{line.fix}</span></p>
      <div className="flex flex-wrap items-center gap-x-4">
        {line.link && <a href={line.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-xs font-medium underline underline-offset-2">Open it</a>}
        {line.held && <Button variant="outline" disabled={busy} onClick={back}>Put it back</Button>}
      </div>
    </article>
  );
}

/** What the player wrote, with a way to it. */
export function About({ line }: { line: NpcLine }) {
  const a = line.about;
  if (!a) return <p className="text-sm italic text-muted-foreground">What it answers is gone.</p>;
  return (
    <div className="border-l-2 pl-3 text-sm">
      <p className="text-xs text-muted-foreground">{WHERE[line.kind]}{a.by && `, ${a.by}`}</p>
      {a.title && <p className="font-medium [overflow-wrap:anywhere]">{a.title}</p>}
      {a.text && <p className="line-clamp-5 whitespace-pre-wrap text-foreground/85 [overflow-wrap:anywhere]">{a.text}</p>}
      {a.link && <a href={a.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-xs font-medium underline underline-offset-2">Open it</a>}
    </div>
  );
}

/** The answers a player can tap under a question, and the one they gave. */
export const Answers = ({ line }: { line: NpcLine }) => (
  <div className="text-xs text-muted-foreground">
    <p>Answers to tap: {[...(line.options ?? []), "Something else"].join(" / ")}</p>
    {line.picked && <p className="mt-1 text-foreground">They said: {line.picked}</p>}
  </div>
);

export const Liked = () => <p className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground"><Heart className="h-3.5 w-3.5 fill-current text-heart" aria-hidden /> Played it and liked it</p>;

export function Waiting({ line, onDone }: { line: NpcLine; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState(line.body);
  const [title, setTitle] = useState(line.title ?? "");
  // New words from the talk below take the place of the old ones.
  useEffect(() => setText(line.body), [line.body]);
  useEffect(() => setTitle(line.title ?? ""), [line.title]);
  const [busy, setBusy] = useState(false);
  const n = npcOf(line.npc);
  const decide = async (post: boolean) => {
    setBusy(true);
    try {
      const { out, posted } = await decideNpc({ data: { id: line.id, body: text, post, ...(line.title !== null ? { title } : {}) } });
      toast.success(posted ? "It's out" : out ? `It goes out around ${clock(out)}` : "Thrown away");
      await onDone();
    } catch (e) { problem(e); }
    setBusy(false);
  };
  return (
    <article className="prism-panel space-y-3 rounded-xl border p-3">
      <About line={line} />
      <div className="flex items-center gap-2"><Face npc={line.npc} small /><span className="text-sm font-semibold">{n.name}</span><NpcTag /></div>
      {line.ideas.length > 1 && <Ideas npc={line.npc} ideas={line.ideas} picked={text} busy={busy} onPick={setText} />}
      {line.title !== null && <Input aria-label="Title" className="h-11" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}
      <Textarea aria-label={`What ${n.name} says`} rows={Math.max(3, Math.ceil(line.body.length / 32) + 1)} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      {line.options && <Answers line={line} />}
      {line.liked && <Liked />}
      {line.why && <p className="text-xs text-muted-foreground">Why: {line.why}</p>}
      <TalkAbout npc={line.npc} id={line.id} onChange={onDone} />
      <div className="flex gap-2">
        <Button disabled={busy || !text.trim()} onClick={() => decide(true)}>{[line.body, ...line.ideas].includes(text.trim()) ? "Post it" : "Post your version"}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => decide(false)}>Throw it away</Button>
      </div>
    </article>
  );
}
