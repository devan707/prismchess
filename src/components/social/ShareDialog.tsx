import { useEffect, useState } from "react";
import { Download, Link as LinkIcon, Share2 } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { shareTargets } from "@/lib/share";

export interface ShareDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** What is being shared, e.g. "Castle Siege". */
  name: string;
  /** App path of the page to share. */
  path: string;
  /** The line that goes with the link. */
  text: string;
  /** Address of the picture people will see. */
  image?: string;
}

/** One share box for games, variants and pieces: the picture people will see,
 *  the phone's own share menu, the big networks, and a plain link. */
export function ShareDialog({ open, onOpenChange, name, path, text, image }: ShareDialogProps) {
  const [origin, setOrigin] = useState("");
  const [canNative, setCanNative] = useState(false);
  const [imageOk, setImageOk] = useState(true);
  useEffect(() => {
    setOrigin(window.location.origin);
    setCanNative(typeof navigator.share === "function");
  }, []);
  const url = `${origin}${path}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  const native = async () => {
    try {
      await navigator.share({ title: `${name} on Prism Chess`, text, url });
      onOpenChange(false);
    } catch {
      /* closed the menu */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Share {name}</DialogTitle>
          <DialogDescription>Anyone with the link can open it. No account needed.</DialogDescription>
        </DialogHeader>
        {image && imageOk && (
          <img
            src={image}
            alt={`The picture people will see for ${name}`}
            width={1200}
            height={630}
            className="w-full h-auto rounded-md border"
            onError={() => setImageOk(false)}
          />
        )}
        <div className="space-y-2">
          {canNative && (
            <Button className="w-full h-11" onClick={native}>
              <Share2 className="h-4 w-4 mr-2" /> Share
            </Button>
          )}
          <Button className="w-full h-11" variant={canNative ? "outline" : "default"} onClick={copy}>
            <LinkIcon className="h-4 w-4 mr-2" /> Copy link
          </Button>
          <div className="grid grid-cols-2 gap-2">
            {shareTargets(url, text).map((t) => (
              <Button key={t.label} asChild variant="outline" className="h-11">
                <a href={t.href} target="_blank" rel="noreferrer noopener">{t.label}</a>
              </Button>
            ))}
          </div>
          {image && imageOk && (
            <Button asChild variant="ghost" className="w-full h-11">
              <a href={image} download={`${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-prism-chess.${image.endsWith(".jpg") ? "jpg" : "png"}`}>
                <Download className="h-4 w-4 mr-2" /> Save the picture
              </a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
