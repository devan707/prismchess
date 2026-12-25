import { useId, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getAccountUser } from "@/lib/guest";
import { requestSkin } from "@/lib/skin-request.functions";

const MAX = 800;

/** Under the boards and sets: ask for one we don't have yet. */
export function SkinRequest() {
  const send = useServerFn(requestSkin);
  const { href } = useLocation();
  const box = useId();
  const [state, setState] = useState<"closed" | "sign-in" | "writing" | "sending" | "sent">("closed");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const open = async () => setState((await getAccountUser().catch(() => null)) ? "writing" : "sign-in");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setState("sending");
    setError(null);
    try {
      await send({ data: { text: text.trim() } });
      setText("");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Couldn't send that. Please try again.");
      setState("writing");
    }
  };

  return (
    <section className="space-y-2">
      <div>
        <h3 className="font-display text-base font-semibold">Want something else?</h3>
        <p className="text-sm text-muted-foreground">Ask for a board, a chess set or any other look.</p>
      </div>
      {state === "closed" && <Button type="button" variant="outline" onClick={() => void open()}>Request a skin</Button>}
      {state === "sign-in" && (
        <p role="status" className="text-sm">
          <Link to="/auth" search={{ redirect: href } as never} className="inline-flex min-h-11 items-center underline">Sign in</Link> to request a skin, so we can answer you.
        </p>
      )}
      {(state === "writing" || state === "sending") && (
        <form onSubmit={submit} className="space-y-2">
          <Label htmlFor={box}>What would you like to see?</Label>
          <Textarea
            id={box}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX}
            rows={3}
            placeholder="A dark wood board, or a set of sea creatures."
          />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={state === "sending" || text.trim().length < 3}>
              {state === "sending" ? "Sending" : "Send request"}
            </Button>
            <Button type="button" variant="ghost" disabled={state === "sending"} onClick={() => setState("closed")}>Cancel</Button>
          </div>
        </form>
      )}
      {state === "sent" && (
        <p role="status" className="text-sm">Thanks, we got it. We read every one, and the answer comes to your messages here.</p>
      )}
    </section>
  );
}
