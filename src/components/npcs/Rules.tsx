import { useId, useState } from "react";
import { Pencil, Trash2 } from "@/components/icons";
import { ask } from "@/components/ui/ask";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { addNpcRule, changeNpcRule, deleteNpcRule, type NpcRule } from "@/lib/npc-teach.functions";
import { RULE_MOST, RULES_MOST } from "@/lib/npc-voices";
import type { NpcKey } from "@/lib/npcs";
import { whatWentWrong } from "./words";

/** The standing rules of one NPC. Each change counts from the next line on. */
export function Rules({ npc, rules, onChange }: { npc: NpcKey; rules: NpcRule[]; onChange: () => Promise<unknown> }) {
  const [text, setText] = useState("");
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const box = useId(), on = rules.filter((r) => r.active).length;
  const go = async (what: () => Promise<unknown>, then?: () => void) => {
    setBusy(true); setWrong(null);
    try { await what(); then?.(); await onChange(); } catch (e) { setWrong(whatWentWrong(e)); }
    setBusy(false);
  };
  const remove = async (r: NpcRule) => {
    if (await ask({ title: "Delete this rule?", line: r.body, yes: "Delete", danger: true })) await go(() => deleteNpcRule({ data: { id: r.id } }));
  };
  return (
    <section aria-labelledby={`${box}-title`}>
      <h2 id={`${box}-title`} className="title-section mb-1">Rules</h2>
      <p className="mb-3 text-sm text-muted-foreground">They count for every line. {on} of {RULES_MOST} on.</p>
      {rules.length > 0 && (
        <ul className="mb-3 space-y-2">
          {rules.map((r) => (
            <li key={r.id} className="prism-panel rounded-xl border p-3 text-sm">
              {edit?.id === r.id ? (
                <div className="space-y-2">
                  <Textarea aria-label="The rule" autoFocus rows={3} maxLength={RULE_MOST} value={edit.text} disabled={busy} onChange={(e) => setEdit({ id: r.id, text: e.target.value })} />
                  <div className="flex gap-2">
                    <Button disabled={busy || !edit.text.trim()} onClick={() => { const saved = edit; void go(() => changeNpcRule({ data: { id: saved.id, body: saved.text } }), () => setEdit((now) => (now?.id === saved.id && now.text === saved.text ? null : now))); }}>Save</Button>
                    <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className={`[overflow-wrap:anywhere] ${r.active ? "" : "text-muted-foreground"}`}>{r.body}</p>
                  <div className="mt-1 flex items-center">
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 pr-4 text-xs text-muted-foreground">
                      <Switch checked={r.active} disabled={busy} onCheckedChange={(active) => void go(() => changeNpcRule({ data: { id: r.id, active } }))} aria-label={`Use the rule: ${r.body}`} /> {r.active ? "On" : "Off"}
                    </label>
                    <Button variant="ghost" size="icon" className="ml-auto" aria-label={`Edit the rule: ${r.body}`} onClick={() => setEdit({ id: r.id, text: r.body })}><Pencil aria-hidden /></Button>
                    <Button variant="ghost" size="icon" disabled={busy} aria-label={`Delete the rule: ${r.body}`} onClick={() => remove(r)}><Trash2 aria-hidden /></Button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={box} className="mb-1 block text-sm font-medium">New rule</label>
      <Textarea id={box} rows={2} maxLength={RULE_MOST} placeholder="Never joke about how long a game took" value={text} disabled={busy} onChange={(e) => setText(e.target.value)} />
      <Button variant="outline" className="mt-2" disabled={busy || !text.trim()} onClick={() => { const body = text; void go(() => addNpcRule({ data: { key: npc, body } }), () => setText((now) => (now === body ? "" : now))); }}>Add rule</Button>
      {wrong && <p role="alert" className="mt-2 text-sm text-destructive">{wrong}</p>}
    </section>
  );
}
