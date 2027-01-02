import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Flag } from "@/components/icons";
import { getAccountUser } from "@/lib/guest";
import { submitReport } from "@/lib/social.functions";
import { toast } from "sonner";

type TargetType = "user" | "dm_message" | "match_message" | "comment" | "game" | "forum_topic" | "forum_reply" | "piece" | "cover" | "avatar";

const NAMES: Partial<Record<TargetType, string>> = {
  user: "player", dm_message: "message", match_message: "message", cover: "game or its cover", piece: "piece or its picture", avatar: "profile picture", forum_topic: "thread", forum_reply: "reply",
};

/** Things a player can have copied from someone else. */
const CAN_BE_COPIED: TargetType[] = ["game", "cover", "piece", "avatar", "forum_topic", "forum_reply"];
const COPIED = "Copies someone's work.";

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
  const [copied, setCopied] = useState(false);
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

  const words = [copied && COPIED, reason.trim()].filter(Boolean).join(" ");

  const submit = async () => {
    if (!words) return;
    setBusy(true);
    try {
      await send({ data: { targetType, targetId, reason: words } });
      toast.success("Thanks. We'll look at it.");
      toggle(false);
      setReason("");
      setCopied(false);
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
        {CAN_BE_COPIED.includes(targetType) && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={copied} onCheckedChange={(v) => setCopied(v === true)} />
            This copies someone's work
          </label>
        )}
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-label="What's going on?"
          placeholder={copied ? "Whose work is it? A link helps. (Optional.)" : "What's going on? (Required, up to 500 characters.)"}
          maxLength={500 - (copied ? COPIED.length + 1 : 0)}
          rows={4}
        />
        {copied && (
          <p className="text-xs text-muted-foreground">
            Is it your own work? You can also <Link to="/help" search={{ topic: "copyright" }} hash="contact" className="underline">write to us</Link>.
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => toggle(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy || !words}>Send report</Button>
        </DialogFooter>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
}
