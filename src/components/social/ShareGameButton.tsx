import { Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { openShare, type Sharing } from "@/lib/social-store";

/** Opens the share box for a game, variant or piece. */
export function ShareGameButton({ size = "sm", variant = "outline", iconOnly, className, ...what }: Sharing & {
  size?: "sm" | "default" | "icon";
  variant?: "default" | "outline" | "ghost" | "secondary";
  /** Hide the text label, keep just the icon. */
  iconOnly?: boolean;
  className?: string;
}) {
  return (
    <Button
      size={size}
      variant={variant}
      className={className}
      aria-label={`Share ${what.name}`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); openShare(what); }}
    >
      <Share2 />
      {!iconOnly && "Share"}
    </Button>
  );
}
