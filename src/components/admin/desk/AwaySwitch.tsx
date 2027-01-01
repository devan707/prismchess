import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { AWAY_DAYS, AWAY_WAITS_HOURS } from "@/lib/desk";
import { setAway } from "@/lib/desk.functions";

/** Lets the helpers keep answering while nobody is there to okay their drafts. */
export function AwaySwitch({ until, onChange }: { until: string | null; onChange: () => Promise<unknown> }) {
  const change = useServerFn(setAway);
  const [busy, setBusy] = useState(false);
  const flip = async (on: boolean) => {
    setBusy(true);
    try { await change({ data: { on } }); toast.success(on ? `They keep going for ${AWAY_DAYS} days` : "Welcome back. Drafts wait for you again."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await onChange();
    setBusy(false);
  };
  return (
    <div className="prism-panel flex items-start gap-3 rounded-xl border p-4">
      <label htmlFor="away" className="min-w-0 flex-1 cursor-pointer">
        <span className="title-card block">I&rsquo;m away</span>
        <span className="block text-sm text-muted-foreground">{until
          ? `On until ${new Date(until).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}. Drafts go out after ${AWAY_WAITS_HOURS} hours if you haven't decided.`
          : `For ${AWAY_DAYS} days, helper drafts go out after ${AWAY_WAITS_HOURS} hours if you haven't decided. Updates, and news that something is built, still wait for you.`}</span>
      </label>
      <Switch id="away" checked={!!until} disabled={busy} onCheckedChange={(v) => void flip(v)} />
    </div>
  );
}
