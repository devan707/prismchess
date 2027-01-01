import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import type { FeedNumbers } from "@/lib/feed-numbers";
import { readFeedNumbers } from "@/lib/feed-stats.functions";
import { setSpecial, showcaseSpecial } from "@/lib/outside.functions";
import { specialOn, type Special } from "@/lib/showcase";

const BOX = "prism-panel rounded-xl border p-3";
const day = (at: string) => new Date(at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

/** Starts the 60 days for makers of games from elsewhere, adds 30, or ends them. */
export function SpecialSwitch() {
  const change = useServerFn(setSpecial);
  const [special, setNow] = useState<Special | null | undefined>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { showcaseSpecial().then(setNow).catch(() => setNow(null)); }, []);
  const on = specialOn(special), left = special ? Math.ceil((Date.parse(special.ends_at) - Date.now()) / 86_400_000) : 0;
  const go = async (to: "start" | "extend" | "end") => {
    const sure = to === "extend" || (await ask(to === "start"
      ? { title: "Start the 60 days?", line: "From now on, a game from another site goes into the Home feed with a picture or video.", yes: "Start" }
      : { title: "End it now?", line: "Posts that are in the feed keep their place. New ones need a demo, 5 likes or your pick.", yes: "End it", danger: true }));
    if (!sure) return;
    setBusy(true);
    try { setNow(await change({ data: { to } })); toast.success(to === "start" ? "It's on" : to === "extend" ? "30 days added" : "It's over"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    finally { setBusy(false); }
  };
  return (
    <section className={BOX}>
      <h2 className="title-card">Founding makers</h2>
      <p className="mb-3 text-sm text-muted-foreground">{special === undefined ? "Loading…" : on ? `On until ${day(special!.ends_at)}. ${left} ${left === 1 ? "day" : "days"} left.` : special ? `It ended on ${day(special.ends_at)}.` : "For 60 days, games from other sites go straight into the Home feed with a picture or video. Start it when you announce it."}</p>
      {special !== undefined && <div className="flex flex-wrap gap-2">
        {on ? <><Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => void go("extend")}>Add 30 days</Button><Button variant="outline" className="min-h-11" disabled={busy} onClick={() => void go("end")}>End it</Button></>
          : <Button className="min-h-11" disabled={busy} onClick={() => void go("start")}>{special ? "Start another 60 days" : "Start the 60 days"}</Button>}
      </div>}
    </section>
  );
}

const share = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const each = (a: number, b: number) => (b ? (a / b).toFixed(1) : "–");

/** What the feed learns from, for staff: this week, and the week before. */
export function FeedReport() {
  const read = useServerFn(readFeedNumbers);
  const [n, setN] = useState<{ week: FeedNumbers; before: FeedNumbers } | null>(null);
  useEffect(() => { read({}).then(setN).catch(() => { /* the other numbers still show */ }); }, [read]);
  if (!n) return null;
  const { week, before } = n;
  const rows: [string, string, string][] = [
    ["Visits, one a day per device", String(week.visits), String(before.visits)],
    ["Came back within a week", share(week.back, week.visits), share(before.back, before.visits)],
    ["Cards looked at per visit", each(week.cards, week.visits), each(before.cards, before.visits)],
  ];
  return (
    <section className={BOX}>
      <h2 className="title-card">The feed on Home</h2>
      <p className="mb-2 text-xs text-muted-foreground">The last 7 days, and the 7 before. Cards people stop at and use move up by themselves.</p>
      <dl className="space-y-1 text-sm">{rows.map(([k, a, b]) => <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="tabular-nums">{a} <span className="text-muted-foreground">before: {b}</span></dd></div>)}</dl>
      {week.kinds.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="font-normal">This week</th><th className="text-right font-normal">Looks</th><th className="text-right font-normal">Seconds</th><th className="text-right font-normal">Did something</th></tr></thead>
          <tbody>{week.kinds.map((k) => <tr key={k.kind} className="tabular-nums"><td className="py-0.5">{k.kind}</td><td className="text-right">{k.views}</td><td className="text-right">{each(k.seconds, k.views)}</td><td className="text-right">{share(k.acts, k.views)}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}
