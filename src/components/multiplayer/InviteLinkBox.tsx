import { useEffect, useState } from "react";
import { Copy, Share2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** The link to send a friend, with the phone's share menu and a copy button. */
export function InviteLinkBox({ url, gameName }: { url: string; gameName: string }) {
  const [canNative, setCanNative] = useState(false);
  useEffect(() => { setCanNative(typeof navigator.share === "function"); }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Press and hold the link instead.");
    }
  };
  const native = async () => {
    try {
      await navigator.share({ title: "Prism Chess", text: `Play me at ${gameName} on Prism Chess`, url });
    } catch {
      /* closed the menu */
    }
  };

  return (
    <div className="space-y-2">
      <input
        readOnly
        value={url}
        aria-label="Invite link"
        onFocus={(e) => e.currentTarget.select()}
        className="w-full h-11 rounded-md border bg-muted/40 px-3 text-sm"
      />
      <div className="flex gap-2">
        {canNative && (
          <Button className="flex-1 h-11" onClick={native}>
            <Share2 className="h-4 w-4 mr-2" /> Send
          </Button>
        )}
        <Button className="flex-1 h-11" variant={canNative ? "outline" : "default"} onClick={copy}>
          <Copy className="h-4 w-4 mr-2" /> Copy link
        </Button>
      </div>
    </div>
  );
}
