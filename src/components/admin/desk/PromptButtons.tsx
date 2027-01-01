import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** Copies words that are ready to paste into Lovable, Claude or ChatGPT. A phone can hand them to the app itself. */
export function PromptButtons({ text, label, primary, disabled }: { text: () => string; label: string; primary?: boolean; disabled?: boolean }) {
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text()); toast.success("Copied. Paste it into Lovable, Claude or ChatGPT."); }
    catch { toast.error("Your browser didn't let us copy that. Try Share, or another browser."); }
  };
  // Closing the phone's own sheet isn't a problem.
  const share = () => navigator.share({ text: text() }).catch(() => undefined);
  return (
    <>
      <Button variant={primary ? "default" : "outline"} className="min-h-11" disabled={disabled} onClick={() => void copy()}><Copy /> {label}</Button>
      {canShare && <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="Share it with an app" disabled={disabled} onClick={() => void share()}><Share2 /></Button>}
    </>
  );
}
