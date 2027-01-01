import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Link as LinkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LINK_HELP, outsideLink } from "@/lib/outside-link";
import { setOriginal } from "@/lib/social.functions";

/** For the maker of a game that began on another site: its page here links back to it. */
export function OriginalLink({ gameId, url, onSaved }: { gameId: string; url?: string | null; onSaved?: () => void }) {
  const save = useServerFn(setOriginal);
  const [kept, setKept] = useState(url ?? "");
  const [text, setText] = useState(url ?? "");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !outsideLink(text)) { toast.error(`That link doesn't look right. ${LINK_HELP}`); return; }
    setBusy(true);
    try {
      const res = await save({ data: { gameId, url: text.trim() } });
      setKept(res.url ?? "");
      setOpen(false);
      toast.success(res.url ? "Your game's page links to it now" : "Link taken away");
      onSaved?.();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save it. Try again."); } finally { setBusy(false); }
  };
  return (
    <div>
      <Button type="button" variant="ghost" className="-ml-2 h-auto min-h-11 whitespace-normal text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <LinkIcon /> {kept ? `First made on ${outsideLink(kept)?.site ?? "another site"}` : "Did you make it on another site first?"}
      </Button>
      {open && (
        <form onSubmit={submit} className="flex gap-2">
          <Input type="url" inputMode="url" aria-label="Link to the original game" placeholder="https://" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" className="h-11" disabled={busy || text.trim() === kept}>Save</Button>
        </form>
      )}
    </div>
  );
}
