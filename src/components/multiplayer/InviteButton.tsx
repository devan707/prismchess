import { useState } from "react";
import { UserPlus } from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import type { Design } from "@/game/types";

interface Props {
  name: string;
  /** The board to play, or a way to fetch it when the button is pressed. */
  design: Design | (() => Promise<Design | null>);
  size?: "sm" | "default";
  variant?: "default" | "outline" | "ghost" | "secondary";
  className?: string;
  iconOnly?: boolean;
}

/** The invite box for one game, and the call that opens it. */
export function useInvite(name: string, design: Props["design"]) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState<Design | null>(typeof design === "function" ? null : design);

  const invite = async () => {
    let d: Design | null = typeof design === "function" ? loaded : design;
    if (!d && typeof design === "function") {
      setBusy(true);
      try {
        d = await design();
      } catch {
        toast.error("Couldn't load that game. Try again.");
      } finally {
        setBusy(false);
      }
    }
    if (!d) return;
    setLoaded(d);
    setOpen(true);
  };

  const box = loaded && (
    // Clicks inside the box must not reach a card link around this button.
    <span className="contents" onClick={(e) => e.stopPropagation()}>
      <CreateChallengeDialog
        open={open}
        onOpenChange={setOpen}
        presetDesign={{ design: loaded, name }}
        defaultVisibility="link"
        lockVisibility
      />
    </span>
  );
  return { invite, busy, box };
}

/** "Invite a friend" for one variant. Works with or without an account. */
export function InviteButton({ name, design, size = "sm", variant = "outline", className, iconOnly }: Props) {
  const { invite, busy, box } = useInvite(name, design);
  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); void invite(); }}
        disabled={busy}
        aria-label={`Invite a friend to play ${name}`}
      >
        <UserPlus />
        {!iconOnly && "Invite a friend"}
      </Button>
      {box}
    </>
  );
}
