import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { GameTool } from "@/components/shell/GameTools";
import { MessageCircle, Send } from "@/components/icons";
import { ReportDialog } from "@/components/social/ReportDialog";
import { ask } from "@/components/ui/ask";
import { blockUser, listMatchMessages, sendMatchMessage } from "@/lib/social.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props { matchId: string; meId: string; opponentId: string; opponentName: string }
interface Msg { id: string; sender_id: string; body: string; created_at: string }

const SEEN = (matchId: string) => `chat-seen:${matchId}`;
const seenAt = (matchId: string) => { try { return localStorage.getItem(SEEN(matchId)) ?? ""; } catch { return ""; } };
/** How long a new line shows over the button. */
const PEEK_MS = 7_000;

/** The chat button in a game's bar, and the messages it opens. */
export function MatchChatPanel({ matchId, meId, opponentId, opponentName }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [seen, setSeen] = useState(() => seenAt(matchId));
  const [peek, setPeek] = useState<Msg | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const fetchList = useServerFn(listMatchMessages);
  const send = useServerFn(sendMatchMessage);
  const block = useServerFn(blockUser);
  const endRef = useRef<HTMLDivElement>(null);
  const openNow = useRef(open);
  openNow.current = open;

  const unread = open ? 0 : messages.filter((m) => m.sender_id !== meId && m.created_at > seen).length;

  // The whole chat, when it opens and whenever the phone wakes up: live updates stop while it sleeps.
  const load = useCallback(() => {
    fetchList({ data: { matchId } }).then((rows) => setMessages(rows as Msg[])).catch(() => {});
  }, [fetchList, matchId]);
  useEffect(() => {
    load();
    const onShow = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [load, opponentId]);

  useEffect(() => {
    const ch = supabase
      .channel(`match-chat:${matchId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_chat_messages", filter: `match_id=eq.${matchId}` },
        (payload) => {
          const m = payload.new as Msg;
          setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m]));
          if (!openNow.current && m.sender_id !== meId) setPeek(m);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [matchId, meId]);

  useEffect(() => {
    if (!peek) return;
    const t = setTimeout(() => setPeek(null), PEEK_MS);
    return () => clearTimeout(t);
  }, [peek]);

  const last = messages.at(-1)?.created_at;
  useEffect(() => {
    if (!open) return;
    setPeek(null);
    endRef.current?.scrollIntoView({ behavior: "smooth" });
    if (!last) return;
    setSeen(last);
    try { localStorage.setItem(SEEN(matchId), last); } catch { /* private mode */ }
  }, [open, last, matchId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = input.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const m = await send({ data: { matchId, body } });
      setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m as Msg]));
      setInput("");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send"); }
    finally { setBusy(false); }
  };

  const onBlock = async () => {
    if (!(await ask({ title: `Block ${opponentName}?`, line: "You won't get messages or games from each other. This game goes on. You can undo it under Friends.", yes: "Block", no: "Cancel", danger: true }))) return;
    try {
      await block({ data: { targetId: opponentId } });
      toast.success(`${opponentName} is blocked`);
      setOpen(false);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't block them"); }
  };

  return (
    <>
      <GameTool icon={MessageCircle} label="Chat" aria-label={unread ? `Chat, ${unread} new` : "Chat"} onClick={() => setOpen(true)}>
        {unread > 0 && (
          <span aria-hidden className="absolute left-1/2 top-1.5 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
            {unread}
          </span>
        )}
      </GameTool>
      {peek && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed inset-x-3 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 mx-auto flex min-h-11 max-w-md cursor-pointer items-center gap-2 rounded-xl border bg-popover px-3 py-2 text-left text-sm text-popover-foreground shadow-2xl animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          <MessageCircle className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{opponentName}:</span> {peek.body}</span>
          <span className="shrink-0 font-semibold text-primary">Reply</span>
        </button>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto flex h-[70dvh] max-w-3xl flex-col gap-0 p-0">
          <SheetHeader className="flex-row items-center gap-2 space-y-0 border-b px-4 py-2 pr-14">
            <SheetTitle className="min-w-0 flex-1 truncate">{opponentName}</SheetTitle>
            <SheetDescription className="sr-only">Messages between you and your opponent</SheetDescription>
            <Button type="button" variant="ghost" size="sm" className="min-h-11 text-muted-foreground" onClick={onBlock}>Block</Button>
          </SheetHeader>
          <div role="log" aria-live="polite" className="flex-1 space-y-2 overflow-y-auto p-3">
            {messages.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Say hello.</p>}
            {messages.map((m) => {
              const mine = m.sender_id === meId;
              return (
                <div key={m.id} className={`flex items-center ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[75%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                    {m.body}
                  </div>
                  {!mine && <span className="opacity-50 hover:opacity-100 focus-within:opacity-100"><ReportDialog targetType="match_message" targetId={m.id} label="Report this message" size="icon" /></span>}
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <Input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Message" placeholder="Write a message" maxLength={2000} readOnly={busy} />
            <Button type="submit" size="icon" aria-label="Send" disabled={busy || !input.trim()}><Send /></Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
