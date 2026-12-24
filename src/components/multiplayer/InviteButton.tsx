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

/** "Invite a friend" for one variant. Works with or without an account. */
export function InviteButton({ name, design, size = "sm", variant = "outline", className, iconOnly }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState<Design | null>(typeof design === "function" ? null : design);

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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

  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={onClick}
        disabled={busy}
        aria-label={`Invite a friend to play ${name}`}
      >
        <UserPlus className={iconOnly ? "h-4 w-4" : "h-3.5 w-3.5 mr-1"} />
        {!iconOnly && "Invite a friend"}
      </Button>
      {loaded && (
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
      )}
    </>
  );
}
