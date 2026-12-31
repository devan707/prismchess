import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveNpcVoice, tryNpcOut } from "@/lib/npc-teach.functions";
import type { Sample } from "@/lib/npc-teach.server";
import { sameVoice, VOICE_MOST, VOICES, type Voice } from "@/lib/npc-voices";
import type { NpcKey } from "@/lib/npcs";
import { HE_IS, whatWentWrong } from "./words";

const TRIES: Record<NpcKey, string> = {
  jester: "Three lines about real shared games",
  blacksmith: "Three answers to questions about the game",
  gatekeeper: "Three answers to private messages from makers",
};

const SORT = { joke: "Joke", praise: "Praise", criticism: "Criticism", remark: "Plain remark" } as const;

/** How one NPC talks, to change, try out and save. */
export function Personality({ npc, saved, original, onSaved }: { npc: NpcKey; saved: Voice; original: boolean; onSaved: () => Promise<unknown> }) {
  const [now, setNow] = useState(saved);
  const [busy, setBusy] = useState<"save" | "try" | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [got, setGot] = useState<Sample[] | null>(null);
  const id = useId(), results = useRef<HTMLDivElement>(null), { he, him } = HE_IS[npc], changed = !sameVoice(now, saved);
  useEffect(() => { if (got) results.current?.scrollIntoView({ block: "nearest" }); }, [got]);
  const fields: [keyof Voice, string, number, string?][] = [
    ["how", `How ${he} talks`, 6], ["likes", `What ${he} likes`, 3], ["cold", `What leaves ${him} cold`, 3], ["lines", `Lines that sound like ${him}`, 6, "One in each line."],
  ];
  const save = async (voice: Voice, done: string) => {
    setBusy("save"); setWrong(null);
    try { await saveNpcVoice({ data: { key: npc, voice } }); setNow(voice); await onSaved(); toast.success(done); } catch (e) { setWrong(whatWentWrong(e)); }
    setBusy(null);
  };
  const restore = async () => {
    if (await ask({ title: "Put back the original?", line: "What you wrote here is replaced by the text it started with. The rules stay.", yes: "Put it back", danger: true })) await save(VOICES[npc], "The original is back");
  };
  const tryIt = async () => {
    setBusy("try"); setWrong(null); setGot(null);
    try { setGot(await tryNpcOut({ data: { key: npc, voice: now } })); } catch (e) { setWrong(whatWentWrong(e)); }
    setBusy(null);
  };
  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <h2 id={`${id}-title`} className="title-section">Personality</h2>
      {fields.map(([k, label, rows, hint]) => (
        <div key={k}>
          <label htmlFor={`${id}-${k}`} className="mb-1 block text-sm font-medium">{label}</label>
          <Textarea id={`${id}-${k}`} rows={rows} className="[field-sizing:content]" maxLength={VOICE_MOST[k]} value={now[k]} disabled={!!busy} onChange={(e) => setNow({ ...now, [k]: e.target.value })} aria-describedby={hint && `${id}-${k}-hint`} />
          {hint && <p id={`${id}-${k}-hint`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
      ))}
      <p className="rounded-lg border p-3 text-xs text-muted-foreground">Always fixed, and stronger than anything here: safe for kids, no made-up facts, no secrets about how the game is run, and never says it's a person. Each line gets a second look before it goes out.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!!busy || !changed || !now.how.trim()} onClick={() => save(now, "Saved. It counts from the next line on.")}>{busy === "save" ? "Saving…" : "Save"}</Button>
        <Button variant="outline" disabled={!!busy || !now.how.trim()} onClick={tryIt}>{busy === "try" ? "Writing three lines…" : "Try it"}</Button>
        {(!original || changed) && <Button variant="ghost" disabled={!!busy} onClick={restore}>Put back the original</Button>}
      </div>
      <p className="text-xs text-muted-foreground">{TRIES[npc]}, with what's in the fields now. Nobody else sees them.{changed && " Your changes aren't saved yet."}</p>
      {wrong && <p role="alert" className="text-sm text-destructive">{wrong}</p>}
      <div ref={results} aria-live="polite">
        {got && (
          <ul aria-label="Sample lines" className="space-y-2">
            {got.map((s, i) => (
              <li key={i} className="prism-panel space-y-1.5 rounded-xl border p-3 text-sm">
                <p className="border-l-2 pl-3 text-muted-foreground [overflow-wrap:anywhere]">{npc === "jester" ? `Under ${s.to}` : s.to}</p>
                {s.say && s.sort && <p className="text-xs font-medium text-muted-foreground">{SORT[s.sort]}</p>}
                {s.say ? <p className="[overflow-wrap:anywhere]">{s.say}</p> : <p className="text-muted-foreground [overflow-wrap:anywhere]">No line passed. {s.left}</p>}
              </li>
            ))}
            {!got.length && <li className="text-sm text-muted-foreground">There's no shared game to try it on.</li>}
          </ul>
        )}
      </div>
    </section>
  );
}
