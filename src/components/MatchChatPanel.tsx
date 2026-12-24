import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { GameTool } from "@/components/shell/GameTools";
import { MessageCircle, Send } from "@/components/icons";
import { listMatchMessages, sendMatchMessage } from "@/lib/social.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props { matchId: string; meId: string }
interface Msg { id: string; sender_id: string; body: string; created_at: string }

/** The chat button in a game's bar, and the messages it opens. */
export function MatchChatPanel({ matchId, meId }: Props) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [unread, setUnread] = useState(0);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const fetchList = useServerFn(listMatchMessages);
  const send = useServerFn(sendMatchMessage);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchList({ data: { matchId } }).then((rows) => setMessages(rows as Msg[]));
  }, [matchId]);

  useEffect(() => {
    const ch = supabase
      .channel(`match-chat:${matchId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "match_chat_messages", filter: `match_id=eq.${matchId}` },
        (payload) => {
          const m = payload.new as Msg;
          setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m]));
          if (!open && m.sender_id !== meId) setUnread((u) => u + 1);
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [matchId, open, meId]);

  useEffect(() => { if (open) { setUnread(0); endRef.current?.scrollIntoView({ behavior: "smooth" }); } }, [open, messages]);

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

  return (
    <>
      <GameTool icon={MessageCircle} label="Chat" aria-label={unread ? `Chat, ${unread} new` : "Chat"} onClick={() => setOpen(true)}>
        {unread > 0 && (
          <span aria-hidden className="absolute left-1/2 top-1.5 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unread}
          </span>
        )}
      </GameTool>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="mx-auto flex h-[70dvh] max-w-3xl flex-col gap-0 p-0">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle>Chat</SheetTitle>
            <SheetDescription className="sr-only">Messages between you and your opponent</SheetDescription>
          </SheetHeader>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {messages.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No messages yet. Say hello.</p>}
            {messages.map((m) => {
              const mine = m.sender_id === meId;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[75%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                    {m.body}
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
          <form onSubmit={submit} className="flex gap-2 border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <Input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Message" placeholder="Write a message" maxLength={2000} disabled={busy} />
            <Button type="submit" size="icon" aria-label="Send" disabled={busy || !input.trim()}><Send /></Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
