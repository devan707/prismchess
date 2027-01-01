import { useState } from "react";
import trailer from "@/assets/realms/dark-prism-trailer.mp4.asset.json";
import { Play } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** No video element or media request until the viewer asks to watch. Closing unmounts it and stops sound. */
export function RealmTrailer({ compact = false, onOpenChange }: { compact?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); onOpenChange?.(value); }}>
      <DialogTrigger asChild>
        <Button variant={compact ? "ghost" : "outline"} size={compact ? "icon" : "default"}
          aria-label="Watch the Dark Prism trailer, 15 seconds">
          <Play aria-hidden /> {!compact && "Watch trailer, 15 seconds"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Dark Prism trailer</DialogTitle>
          <DialogDescription>15 seconds of real gameplay.</DialogDescription>
        </DialogHeader>
        {open && <video aria-label="Dark Prism gameplay trailer" src={trailer.url} controls autoPlay playsInline preload="none"
          width={1080} height={1350} className="mx-auto aspect-[4/5] max-h-[calc(100dvh-12rem)] w-full rounded-md bg-black object-contain" />}
      </DialogContent>
    </Dialog>
  );
}