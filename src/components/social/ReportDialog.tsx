import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Flag } from "@/components/icons";
import { getAccountUser } from "@/lib/guest";
import { submitReport } from "@/lib/social.functions";
import { toast } from "sonner";

type TargetType = "user" | "dm_message" | "match_message" | "comment" | "game" | "forum_topic" | "forum_reply" | "piece" | "cover" | "avatar";

const NAMES: Partial<Record<TargetType, string>> = {
  user: "player", dm_message: "message", match_message: "message", cover: "game or its cover", piece: "piece or its picture", avatar: "profile picture", forum_topic: "topic", forum_reply: "reply",
};

interface Props {
  targetType: TargetType;
  targetId: string;
  label?: string;
  variant?: "ghost" | "outline" | "default";
  size?: "sm" | "icon";
  /** Opened from somewhere else, such as a menu: no button of its own. */
  onClose?: () => void;
}

export function ReportDialog({ targetType, targetId, label = "Report", variant = "ghost", size = "sm", onClose }: Props) {
  const [open, setOpen] = useState(!!onClose);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const send = useServerFn(submitReport);
  const { href } = useLocation();
  // Only accounts can send reports. Better to say so before someone writes one.
  const [noAccount, setNoAccount] = useState(false);
  const toggle = (next: boolean) => {
    setOpen(next);
    if (!next) onClose?.();
    if (next) getAccountUser().then((u) => setNoAccount(!u)).catch(() => {});
  };

  const submit = async () => {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await send({ data: { targetType, targetId, reason: reason.trim() } });
      toast.success("Thanks. We'll look at it.");
      toggle(false);
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send report");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={toggle}>
      {!onClose && (
        <DialogTrigger asChild>
          <Button variant={variant} size={size} className="gap-1" aria-label={label || "Report"}>
            <Flag /> {size !== "icon" && label}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader><DialogTitle>Report this {NAMES[targetType] ?? targetType}</DialogTitle></DialogHeader>
        {noAccount ? (
          <>
            <p className="text-sm">Reports need a free account. Without one you can write to us instead, and tell us where you saw it.</p>
            <DialogFooter className="gap-2">
              <Button asChild variant="outline"><Link to="/help" hash="contact">Write to us</Link></Button>
              <Button asChild><Link to="/auth" search={{ redirect: href } as never}>Sign in</Link></Button>
            </DialogFooter>
          </>
        ) : (
        <>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="What's going on? (Required, up to 500 characters.)"
          maxLength={500}
          rows={4}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={() => toggle(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !reason.trim()}>Send report</Button>
        </DialogFooter>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}
