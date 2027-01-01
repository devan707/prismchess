import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { addNpcRule, tryNpcAgain } from "@/lib/npc-teach.functions";
import { RULE_MOST } from "@/lib/npc-voices";
import type { NpcKey } from "@/lib/npcs";
import { HE_IS, whatWentWrong } from "./words";

export interface Note { text: string; remember: boolean }
export const NO_NOTE: Note = { text: "", remember: false };

/** Keeps the note as a standing rule when that's ticked. Gives back the note with the tick gone, so it's kept once. */
export async function rememberNote(npc: NpcKey, note: Note): Promise<Note> {
  if (!note.remember || !note.text.trim()) return note;
  await addNpcRule({ data: { key: npc, body: note.text } });
  return { ...note, remember: false };
}

/** Under a waiting line: what's off with it, and another try. Closed until it's tapped. */
export function TellOff({ npc, id, line, note, onNote, onLine, busy, onBusy }: {
  npc: NpcKey; id: string; line: string; note: Note; onNote: (n: Note) => void; onLine: (body: string) => void; busy: boolean; onBusy: (b: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [trying, setTrying] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const box = useId(), tick = useId(), { him } = HE_IS[npc], title = `Tell ${him} what's off`;
  const again = async () => {
    onBusy(true); setTrying(true); setSaid(null);
    try {
      const kept = await rememberNote(npc, note);
      if (kept !== note) { onNote(kept); toast.success("Kept as a rule"); }
      const got = await tryNpcAgain({ data: { id, line, note: kept.text } });
      if ("body" in got) { onLine(got.body); onNote({ text: "", remember: false }); setSaid({ ok: true, text: "Here's a new line. It's still waiting for you." }); }
      else setSaid({ ok: false, text: `No new line passed, so the old one stays. The last one: ${got.left}` });
    } catch (e) { setSaid({ ok: false, text: whatWentWrong(e) }); }
    onBusy(false); setTrying(false);
  };
  if (!open) return <Button variant="ghost" className="-ml-4 text-muted-foreground" aria-expanded={false} onClick={() => setOpen(true)}>{title}</Button>;
  return (
    <div className="space-y-1 rounded-lg border p-3">
      <label htmlFor={box} className="block text-sm font-medium">{title}</label>
      <Textarea id={box} autoFocus rows={2} className="[field-sizing:content]" maxLength={RULE_MOST} placeholder="The second sentence isn't true" value={note.text} onChange={(e) => onNote({ ...note, text: e.target.value })} />
      <label htmlFor={tick} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <Checkbox id={tick} checked={note.remember} onCheckedChange={(v) => onNote({ ...note, remember: v === true })} /> Remember this for next time
      </label>
      <Button variant="outline" disabled={busy || !note.text.trim() || !line.trim()} onClick={again}>{trying ? "Writing…" : "Try again"}</Button>
      {said && <p role={said.ok ? "status" : "alert"} className={`pt-1 text-sm [overflow-wrap:anywhere] ${said.ok ? "text-muted-foreground" : ""}`}>{said.text}</p>}
    </div>
  );
}
