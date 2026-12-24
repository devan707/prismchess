import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SUPPORT_TOPICS, sendSupportMessage } from "@/lib/support.functions";

type Topic = (typeof SUPPORT_TOPICS)[number]["value"];

/** Reaches a person. Works with or without an account. */
export function SupportForm() {
  const send = useServerFn(sendSupportMessage);
  const openedAt = useRef(0);
  const [topic, setTopic] = useState<Topic>("bug");
  const [message, setMessage] = useState("");
  const [replyEmail, setReplyEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"editing" | "sending" | "sent">("editing");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { openedAt.current = Date.now(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      await send({
        data: {
          topic,
          message,
          replyEmail,
          website,
          openMs: Date.now() - openedAt.current,
        },
      });
      setState("sent");
    } catch (err) {
      setError(errorText(err));
      setState("editing");
    }
  };

  if (state === "sent") {
    return (
      <div className="space-y-3" role="status">
        <p>Thanks, we got your message. A person reads every one.</p>
        <Button
          size="sm"
          variant="outline"
          onClick={() => { setMessage(""); openedAt.current = Date.now(); setState("editing"); }}
        >
          Send another
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="support-topic">What's it about?</Label>
        <select
          id="support-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value as Topic)}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          {SUPPORT_TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="support-message">Your message</Label>
        <Textarea
          id="support-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          required
          minLength={5}
          maxLength={3000}
          placeholder="If something broke, tell us which game or piece and what you did."
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="support-email">Email for a reply (optional)</Label>
        <Input
          id="support-email"
          type="email"
          value={replyEmail}
          onChange={(e) => setReplyEmail(e.target.value)}
          maxLength={254}
          autoComplete="email"
          aria-describedby="support-email-hint"
        />
        <p id="support-email-hint" className="text-xs text-muted-foreground">
          We only use it to answer you. If you're under 13, leave it empty or ask a parent to write.
        </p>
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="support-website">Leave this empty</label>
        <input id="support-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="sm" disabled={state === "sending"}>
        {state === "sending" ? "Sending" : "Send message"}
      </Button>
    </form>
  );
}

/** Validation errors arrive as a JSON list, so show the first message in it. */
function errorText(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  try {
    const first = JSON.parse(raw)?.[0]?.message;
    if (typeof first === "string") return first;
  } catch {
    /* a plain message */
  }
  return raw || "Couldn't send that. Please try again.";
}
