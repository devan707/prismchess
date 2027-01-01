import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MessageCircle, Send } from "@/components/icons";
import { MessageText } from "@/components/social/MessageText";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CHAT_MOST, hasTitle, type ChatDraft, type NpcTalkPage } from "@/lib/npc-chat";
import { clearNpcTalk, readNpcTalk, talkToNpc } from "@/lib/npc-chat.functions";
import { deleteNpcRule } from "@/lib/npc-teach.functions";
import { npcOf, type NpcKey } from "@/lib/npcs";
import { decideNpc } from "@/lib/npcs.functions";
import { HE_IS, whatWentWrong } from "./words";

const mineIs = "bg-primary text-primary-foreground", itsIs = "bg-muted";
const bubble = "max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm [overflow-wrap:anywhere]";

/** My conversation with an NPC. It's the same one here, on its page and in Messages. `about` shows only
 *  what was said about one draft. `whole` fills the page, as any other private conversation does. */
export function NpcChat({ npc, about, whole, onChange, onWords }: {
  npc: NpcKey; about?: string; whole?: boolean; onChange?: () => unknown; onWords?: (words: string) => void;
}) {
  const n = npcOf(npc), { him, he } = HE_IS[npc];
  const [page, setPage] = useState<NpcTalkPage | null>(null);
  const [text, setText] = useState("");
  /** What I just said, until it's kept. */
  const [saying, setSaying] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const load = useCallback(() => readNpcTalk({ data: { key: npc, about } }).then((p) => { setPage(p); return p; }), [npc, about]);
  useEffect(() => { load().catch((e) => setWrong(whatWentWrong(e))); }, [load]);
  // Only the list moves, never the page around it.
  useEffect(() => { const l = list.current; if (l) l.scrollTop = l.scrollHeight; }, [page, saying, busy]);

  const talk = async (words: string | null) => {
    if (busy || words === "") return;
    setBusy(true); setWrong(null);
    if (words) { setSaying(words); setText(""); }
    try {
      const p = await talkToNpc({ data: { key: npc, about, text: words } });
      setPage(p); setSaying(null);
      if (p.words !== undefined) onWords?.(p.words);
      await onChange?.();
    } catch (e) {
      setWrong(whatWentWrong(e));
      // Kept or not: what isn't in the conversation goes back in the box.
      const p = await load().catch(() => null), last = p?.lines.at(-1);
      if (words && !(last?.mine && last.body === words)) setText((t) => t || words);
      setSaying(null);
    }
    setBusy(false);
    box.current?.focus({ preventScroll: true });
  };
  const clear = async () => {
    if (!(await ask({ title: `Clear your chat with ${n.name}?`, line: `The messages go for good. What ${he} learned stays.`, yes: "Clear it", danger: true }))) return;
    await clearNpcTalk({ data: { key: npc } }).then(load).catch((e) => toast.error(whatWentWrong(e)));
  };
  const changed = async () => { await load().catch(() => {}); await onChange?.(); };
  const lines = page?.lines ?? [], stuck = !busy && !!lines.at(-1)?.mine;

  const talkBox = (
    <>
      <div ref={list} role="log" aria-label={`Chat with ${n.name}`} className={`space-y-2 overflow-y-auto overscroll-contain ${whole ? "min-h-0 flex-1 p-4" : about ? "max-h-72" : "max-h-[28rem] min-h-40"}`}>
        {!page && !wrong && <p role="status" className="py-6 text-center text-sm text-muted-foreground">Loading…</p>}
        {page && !lines.length && !saying && !about && (
          <p className="mx-auto max-w-sm py-6 text-center text-sm text-muted-foreground">Ask {him} to look something up or to write to players. Nothing goes out before you tap Post it. What you say here, {he} learns from.</p>
        )}
        {lines.map((l) => (
          <div key={l.id} className={`flex flex-col gap-2 ${l.mine ? "items-end" : "items-start"}`}>
            <div className={`${bubble} ${l.mine ? mineIs : itsIs}`}><MessageText body={l.body} /></div>
            {l.rules.map((r) => <Kept key={r.id} rule={r} onDone={changed} />)}
            {l.drafts.map((d) => <Draft key={d.id} npc={npc} draft={d} onDone={changed} />)}
          </div>
        ))}
        {saying && <div className="flex justify-end"><div className={`${bubble} ${mineIs}`}>{saying}</div></div>}
        {busy && <p role="status" className={`${bubble} w-fit ${itsIs} text-muted-foreground motion-safe:animate-pulse`}>{n.name} is thinking…</p>}
      </div>
      {wrong && <p role="alert" className={`text-sm [overflow-wrap:anywhere] ${whole ? "px-4 pb-2" : ""}`}>{wrong}</p>}
      {stuck && <div className={whole ? "px-4 pb-2" : ""}><Button variant="outline" onClick={() => void talk(null)}>Ask {him} to answer</Button></div>}
      <form onSubmit={(e) => { e.preventDefault(); void talk(text.trim()); }} className={`flex items-end gap-2 ${whole ? "border-t p-3" : ""}`}>
        <Textarea ref={box} rows={1} autoFocus={!!about} maxLength={CHAT_MOST} value={text} onChange={(e) => setText(e.target.value)} aria-label={`Message to ${n.name}`}
          placeholder={about ? `Tell ${him} what to change` : `Write to ${n.name}`} className="max-h-40 min-h-11 min-w-0 flex-1 resize-none [field-sizing:content]"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void talk(text.trim()); } }} />
        <Button type="submit" size="icon" className="h-11 w-11 shrink-0" aria-label="Send" disabled={busy || !text.trim()}><Send /></Button>
      </form>
    </>
  );
  if (whole) return talkBox;
  if (about) return <div className="space-y-2 rounded-lg border p-3">{talkBox}</div>;
  return (
    <section id="chat" aria-labelledby="chat-title" className="scroll-mt-20">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 id="chat-title" className="title-section">Chat</h2>
        {lines.length > 0 && <Button variant="ghost" className="text-muted-foreground" disabled={busy} onClick={clear}>Clear</Button>}
      </div>
      <div className="prism-panel space-y-3 rounded-xl border p-3">{talkBox}</div>
    </section>
  );
}

/** Beside a draft: closed until it's tapped, so a list of them stays short. */
export function TalkAbout({ npc, id, onChange, onWords }: { npc: NpcKey; id: string; onChange?: () => unknown; onWords?: (words: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button type="button" variant="outline" aria-expanded={false} onClick={() => setOpen(true)}><MessageCircle /> Talk about this</Button>;
  return <NpcChat npc={npc} about={id} onChange={onChange} onWords={onWords} />;
}

/** A few lines to pick from. */
export function Ideas({ npc, ideas, picked, busy, onPick }: { npc: NpcKey; ideas: string[]; picked: string; busy: boolean; onPick: (line: string) => void }) {
  return (
    <div role="group" aria-label={`New lines from ${npcOf(npc).name}`} className="space-y-2">
      {ideas.map((idea) => (
        <button key={idea} type="button" aria-pressed={picked === idea} disabled={busy} onClick={() => onPick(idea)}
          className={`block min-h-11 w-full rounded-lg border p-3 text-left text-sm [overflow-wrap:anywhere] ${picked === idea ? "border-foreground bg-muted font-medium" : "border-border"}`}>{idea}</button>
      ))}
      <p className="text-xs text-muted-foreground">Tap one. You can change its words below.</p>
    </div>
  );
}

const IS: Record<Exclude<ChatDraft["status"], "waiting">, string> = { ready: "Goes out soon", posted: "It's out", dropped: "Thrown away", left: "Left alone" };

/** What it wrote, with the tap that sends it. */
function Draft({ npc, draft: d, onDone }: { npc: NpcKey; draft: ChatDraft; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState(d.body);
  const [title, setTitle] = useState(d.title ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(d.body), [d.body]);
  useEffect(() => setTitle(d.title ?? ""), [d.title]);
  const decide = async (post: boolean) => {
    setBusy(true);
    try {
      const { out } = await decideNpc({ data: { id: d.id, body: text, post, ...(hasTitle(d.kind) ? { title } : {}) } });
      toast.success(!post ? "Thrown away" : out ? `It goes out around ${new Date(out).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : "It's out");
      await onDone();
    } catch (e) { toast.error(whatWentWrong(e)); }
    setBusy(false);
  };
  const where = <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{d.link ? <Link to={d.link} className="inline-flex min-h-6 items-center underline underline-offset-2">{d.to}</Link> : d.to}</p>;
  if (d.status !== "waiting") return (
    <div className="w-full max-w-md space-y-1 rounded-xl border p-3 text-sm">
      {where}
      {d.title && <p className="font-medium [overflow-wrap:anywhere]">{d.title}</p>}
      <p className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${d.status === "posted" ? "" : "text-muted-foreground"}`}>{d.body}</p>
      <p className="text-xs font-medium">{IS[d.status]}</p>
    </div>
  );
  return (
    <div className="w-full max-w-md space-y-2 rounded-xl border bg-background p-3">
      {where}
      {d.ideas.length > 1 && <Ideas npc={npc} ideas={d.ideas} picked={text} busy={busy} onPick={setText} />}
      {hasTitle(d.kind) && <Input aria-label="Title" className="h-11" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}
      <Textarea aria-label={d.to} rows={2} className="[field-sizing:content]" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !text.trim()} onClick={() => void decide(true)}>Post it</Button>
        <Button variant="ghost" disabled={busy} onClick={() => void decide(false)}>Throw it away</Button>
      </div>
    </div>
  );
}

/** A rule that came of the talk. */
function Kept({ rule, onDone }: { rule: { id: string; body: string }; onDone: () => Promise<unknown> }) {
  const undo = () => deleteNpcRule({ data: { id: rule.id } }).then(onDone).catch((e) => toast.error(whatWentWrong(e)));
  return (
    <div className="flex w-full max-w-md items-center gap-2 rounded-xl border px-3 py-1 text-xs">
      <p className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="font-medium">Learned:</span> {rule.body}</p>
      <Button variant="ghost" size="sm" className="min-h-11 shrink-0" onClick={undo}>Forget it</Button>
    </div>
  );
}
