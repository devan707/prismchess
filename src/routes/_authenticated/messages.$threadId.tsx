import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Avatar } from "@/components/forum/parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Heart, Send } from "@/components/icons";
import { getDmThread, heartDm, sendDm, markDmRead } from "@/lib/social.functions";
import { supabase } from "@/integrations/supabase/client";
import { MessageText } from "@/components/social/MessageText";
import { ReportDialog } from "@/components/social/ReportDialog";
import { toast } from "sonner";
import { NpcTag } from "@/components/social/NpcTag";
import { npcById, type NpcKey } from "@/lib/npcs";
import { NpcChat } from "@/components/npcs/NpcChat";

export const Route = createFileRoute("/_authenticated/messages/$threadId")({
  component: ThreadPage,
});

interface Message { id: string; sender_id: string; body: string; created_at: string; read_at: string | null; hearted_at: string | null }
interface Other { id: string; username: string; display_name: string | null; avatar: string | null; avatar_url: string | null }

function ThreadPage() {
  const { threadId } = Route.useParams();
  const fetchThread = useServerFn(getDmThread);
  const send = useServerFn(sendDm);
  const markRead = useServerFn(markDmRead);
  const giveHeart = useServerFn(heartDm);
  const [meId, setMeId] = useState<string | null>(null);
  const [other, setOther] = useState<Other | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatWith, setChatWith] = useState<NpcKey | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setMeId(data.user?.id ?? null));
  }, []);

  const load = async () => {
    const res = await fetchThread({ data: { threadId } });
    setOther(res.other ?? null);
    setChatWith(res.chatWith);
    setMessages(res.messages as Message[]);
    markRead({ data: { threadId } }).catch(() => {});
  };
  useEffect(() => { load(); }, [threadId]);

  useEffect(() => {
    const ch = supabase
      .channel(`dm:${threadId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dm_messages", filter: `thread_id=eq.${threadId}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m]));
          markRead({ data: { threadId } }).catch(() => {});
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "dm_messages", filter: `thread_id=eq.${threadId}` },
        (payload) => {
          const { id, hearted_at } = payload.new as Message;
          setMessages((prev) => prev.map((x) => (x.id === id ? { ...x, hearted_at } : x)));
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [threadId, markRead]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const heart = async (m: Message) => {
    const on = !m.hearted_at;
    const put = (at: string | null) => setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, hearted_at: at } : x)));
    put(on ? new Date().toISOString() : null);
    try { await giveHeart({ data: { id: m.id, on } }); }
    catch (e) { put(m.hearted_at); toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = input.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const m = await send({ data: { threadId, body } });
      setMessages((prev) => (prev.find((x) => x.id === m.id) ? prev : [...prev, m as Message]));
      setInput("");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send"); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] flex-col md:h-full">
      <div className="px-4 py-2 border-b flex items-center justify-between gap-2">
        {other ? (
          <Link to="/u/$username" params={{ username: other.username }} className="flex min-h-11 min-w-0 items-center gap-2 hover:underline">
            <Avatar author={{ ...other, name: other.display_name ?? other.username }} className="h-8 w-8" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-medium"><span className="truncate">{other.display_name ?? other.username}</span>{npcById(other.id) && <NpcTag />}</div>
              <div className="text-xs text-muted-foreground truncate">@{other.username}</div>
            </div>
          </Link>
        ) : <div />}
        {other && <ReportDialog targetType="user" targetId={other.id} label="" size="icon" />}
      </div>
      {chatWith ? <NpcChat key={threadId} npc={chatWith} whole /> : <>
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">{npcById(other?.id) ? `Ask ${npcById(other?.id)!.name} something. It's an NPC, so the answer can take a little while.` : "No messages yet. Say hello."}</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <div key={m.id} className={`flex items-center ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl px-3 py-2 text-sm ${mine ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                <MessageText body={m.body} />
              </div>
              {mine ? m.hearted_at && (
                <span role="img" aria-label="They gave this a heart" className="order-first mr-2"><Heart className="h-4 w-4 fill-current text-heart" aria-hidden /></span>
              ) : (
                <button type="button" aria-pressed={!!m.hearted_at} aria-label="Give this message a heart" onClick={() => void heart(m)} className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${m.hearted_at ? "text-heart" : "text-muted-foreground hover:text-foreground"}`}>
                  <Heart className={`h-4 w-4 ${m.hearted_at ? "fill-current" : ""}`} aria-hidden />
                </button>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {npcById(other?.id) && <p className="border-t px-4 pt-2 text-xs text-muted-foreground">{npcById(other?.id)!.name} is an NPC and answers within a little while. You get 5 messages to the NPCs a day.</p>}
      <form onSubmit={submit} className={`${npcById(other?.id) ? "" : "border-t "}flex items-end gap-2 p-3`}>
        <Textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          aria-label="Message"
          aria-describedby="message-entry-hint"
          placeholder="Write a message"
          maxLength={2000}
          disabled={busy}
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none [field-sizing:content]"
        />
        <p id="message-entry-hint" className="sr-only">Enter to send. Shift and Enter for a new line.</p>
        <Button type="submit" size="icon" className="h-11 w-11 shrink-0" aria-label="Send" disabled={busy || !input.trim()}>
          <Send />
        </Button>
      </form>
      </>}
    </div>
  );
}
