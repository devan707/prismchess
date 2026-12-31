import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { askSecondLook, getTurnedDown } from "@/lib/art.functions";
import { getAccountUser } from "@/lib/guest";
import { playerNote } from "@/lib/picture-verdict";

type Found = Awaited<ReturnType<typeof getTurnedDown>>;

/** Above the house rules, for someone whose picture the automatic check turned down. */
export function SecondLook({ id }: { id: string }) {
  const load = useServerFn(getTurnedDown);
  const ask = useServerFn(askSecondLook);
  const [pic, setPic] = useState<Found>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let here = true;
    getAccountUser().then((me) => (me ? load({ data: { id } }) : null)).then((p) => { if (here) setPic(p); }).catch(() => {});
    return () => { here = false; };
  }, [load, id]);
  if (!pic) return null;

  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await ask({ data: { id } });
      setPic({ ...pic, status: "pending", mayAsk: false, asked: true });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mb-4 space-y-3 p-5 leading-relaxed" role="status">
      <h2 className="title-section">Your picture for {pic.name}</h2>
      <p className="text-sm">
        {pic.status === "approved" ? "It's up. Everyone can see it."
          : pic.status === "pending" && pic.asked ? "Thanks for telling us. A person will look at it, and the answer comes to your notifications."
          : playerNote(pic.status, pic.why, pic.wizard)}
      </p>
      {pic.mayAsk && (
        <>
          <p className="text-sm text-muted-foreground">An automatic check decided this, and it gets things wrong sometimes.</p>
          <Button type="button" className="min-h-11" disabled={busy} onClick={() => void send()}>{busy ? "Sending…" : "Ask a person to look"}</Button>
        </>
      )}
      {problem && <p className="text-sm text-destructive">{problem}</p>}
    </Card>
  );
}
