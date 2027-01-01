import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { TalkAbout } from "@/components/npcs/NpcChat";
import { NpcTag } from "@/components/social/NpcTag";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { assignNpcReply, sendNpcReply } from "@/lib/npcs.functions";
import { npcOf } from "@/lib/npcs";

type Kind = "support" | "request";

type Draft = {
  id: string;
  asked: string;
  reply: string;
  posted: boolean;
  options: string[] | null;
};

/** Next to the typed reply: the Blacksmith drafts, the staff read it, and Send is a separate tap. */
export function AssignNpc({ kind, id, onSent }: { kind: Kind; id: string; onSent: () => void }) {
  const assign = useServerFn(assignNpcReply);
  const send = useServerFn(sendNpcReply);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blacksmith = npcOf("blacksmith");
  const edited = !!draft && !draft.posted && text !== draft.reply;

  const ask = async () => {
    if (edited) return;
    setBusy(true);
    setError(null);
    try {
      const got = await assign({ data: { kind, id } });
      setDraft({
        id: got.id,
        asked: got.asked,
        reply: got.reply,
        posted: got.posted,
        options: got.options ?? null,
      });
      setText(got.reply);
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "The Blacksmith couldn't write a draft. You can still type a reply.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const go = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      await send({ data: { id: draft.id, body: text } });
      toast.success("Sent as the Blacksmith");
      setDraft(null);
      setText("");
      onSent();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't send it. You can still type a reply.";
      if (msg.includes("already recorded")) setText(draft.reply);
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={busy || edited}
          onClick={() => void ask()}
        >
          {busy && !draft ? "Asking the Blacksmith…" : "Assign to an NPC"}
        </Button>
      </div>
      {edited ? (
        <p className="text-xs text-muted-foreground">
          The draft was edited, so Assign keeps those words.
        </p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {draft ? (
        <div className="space-y-2 rounded-lg border border-primary/30 p-3">
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{blacksmith.name}</span>
            <NpcTag />
            <span>will answer. Nothing is sent until you tap Send.</span>
          </p>
          <p className="text-sm">
            <span className="text-muted-foreground">They asked: </span>
            {draft.asked}
          </p>
          <p className="text-sm text-muted-foreground">The Blacksmith will answer:</p>
          {draft.posted ? (
            <p className="whitespace-pre-wrap break-words text-sm">{draft.reply}</p>
          ) : (
            <>
              <Textarea
                aria-label="The Blacksmith's draft"
                rows={4}
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {draft.options?.length ? (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    Send will also give these choices:
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-sm">
                    {draft.options.map((option) => (
                      <li key={option}>{option}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <TalkAbout npc="blacksmith" id={draft.id} onWords={setText} />
              <Button
                type="button"
                size="sm"
                className="min-h-11"
                disabled={busy || !text.trim()}
                onClick={() => void go()}
              >
                {busy ? "Sending…" : "Send"}
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
