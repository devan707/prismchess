import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adminTranslateMessage } from "@/lib/admin-translation.functions";
import type { Translation, TranslationSource } from "@/lib/player-translation";

const failed = (e: unknown) => toast.error(e instanceof Error ? e.message : "Translation is unavailable. Your original text is unchanged.");

/** The original stays above this optional English reading. Hiding and reopening costs no new call. */
export function MessageTranslation({ source, original }: { source: TranslationSource; original: string }) {
  const translate = useServerFn(adminTranslateMessage);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const [result, setResult] = useState<{ original: string; translation: Translation } | null>(null);
  const current = result?.original === original ? result.translation : null;
  return <div className="space-y-2">
    <Button type="button" size="sm" variant="ghost" disabled={busy} aria-expanded={shown && !!current} onClick={async () => {
      if (current) { setShown(!shown); return; }
      setBusy(true);
      try { setResult({ original, translation: await translate({ data: source }) }); setShown(true); }
      catch (e) { failed(e); }
      finally { setBusy(false); }
    }}>{busy ? "Translating…" : shown && current ? "Hide translation" : "Translate to English"}</Button>
    {shown && current && <div className="rounded-lg border bg-muted/40 p-3" role="status">
      <p className="mb-1 text-xs text-muted-foreground">AI translation · {current.language} to English · Original above</p>
      <p dir="auto" className="whitespace-pre-wrap break-words">{current.text}</p>
    </div>}
  </div>;
}

/** Preview first. Applying only edits the draft; the existing Send action remains separate. */
export function ReplyTranslation({ source, draft, onChange, disabled = false }: {
  source: TranslationSource; draft: string; onChange: (text: string) => void; disabled?: boolean;
}) {
  const translate = useServerFn(adminTranslateMessage);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ original: string; translation: Translation } | null>(null);
  const [applied, setApplied] = useState<{ original: string; translated: string } | null>(null);
  const latest = useRef(draft);
  latest.current = draft;
  const visible = preview?.original === draft ? preview : null;
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" disabled={busy || disabled || !draft.trim()} onClick={async () => {
        const original = draft;
        setBusy(true);
        setPreview(null);
        try {
          const translation = await translate({ data: { ...source, draft: original } });
          if (latest.current === original) setPreview({ original, translation });
        } catch (e) { failed(e); }
        finally { setBusy(false); }
      }}>{busy ? "Translating…" : "Translate reply to player's language"}</Button>
      {applied && draft === applied.translated && <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => {
        onChange(applied.original); setApplied(null); setPreview(null);
      }}>Restore original draft</Button>}
    </div>
    {visible && <div className="space-y-2 rounded-lg border bg-muted/40 p-3" role="status">
      <p className="text-xs text-muted-foreground">AI translation to {visible.translation.language}. Review before sending.</p>
      <p dir="auto" className="whitespace-pre-wrap break-words">{visible.translation.text}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={disabled} onClick={() => {
          setApplied({ original: draft, translated: visible.translation.text });
          onChange(visible.translation.text); setPreview(null);
        }}>Use translation</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setPreview(null)}>Dismiss</Button>
      </div>
    </div>}
  </div>;
}
