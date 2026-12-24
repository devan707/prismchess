import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";
import { followEmailLink } from "@/lib/player-email.functions";

export const Route = createFileRoute("/email")({
  validateSearch: (search: Record<string, unknown>): { confirm?: string; stop?: string } => ({
    confirm: typeof search.confirm === "string" ? search.confirm : undefined,
    stop: typeof search.stop === "string" ? search.stop : undefined,
  }),
  head: () => ({
    meta: [{ title: "Email settings · Prism Chess" }, { name: "robots", content: "noindex" }],
  }),
  component: EmailPage,
});

/** Where links in our emails land. It waits for a press, because mail scanners
 *  open links by themselves. */
function EmailPage() {
  const { confirm, stop } = Route.useSearch();
  const applyLink = useServerFn(followEmailLink);
  const [state, setState] = useState<"ready" | "busy" | "done" | "bad">("ready");
  const token = confirm ?? stop;
  const confirming = !!confirm;

  const press = async () => {
    if (!token) return;
    setState("busy");
    try {
      const { action } = await applyLink({ data: { token } });
      setState(action ? "done" : "bad");
    } catch {
      setState("bad");
    }
  };

  return (
    <AppShell title={confirming ? "Get news by email" : "Stop our emails"} width="narrow" prompts={false}>
      <Card className="space-y-4 p-5 text-center">
        {!token || state === "bad" ? (
          <p className="text-sm">
            That link doesn't work. <Link to="/help" hash="contact" className="underline">Write to us</Link> and we'll sort it out.
          </p>
        ) : state === "done" ? (
          <p className="text-sm" role="status">
            {confirming ? "You're on the list." : "Done. You won't get these emails again."}
          </p>
        ) : (
          <Button onClick={press} disabled={state === "busy"}>
            {confirming ? "Confirm my email" : "Stop these emails"}
          </Button>
        )}
      </Card>
    </AppShell>
  );
}
