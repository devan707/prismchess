import { useState } from "react";
import { Share2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ShareDialog } from "@/components/social/ShareDialog";
import { shareImagePath } from "@/lib/share";

interface Props {
  /** URL slug under /g/$slug. Ignored if `path` is given. */
  slug?: string;
  /** Absolute app path, e.g. "/v/classic-8". Overrides `slug`. */
  path?: string;
  /** Game or piece name. */
  name: string;
  /** Picture to show. Worked out from the path when left out. */
  image?: string;
  /** Line that goes with the link. */
  text?: string;
  size?: "sm" | "default" | "icon";
  variant?: "default" | "outline" | "ghost" | "secondary";
  /** Hide the text label, keep just the icon. */
  iconOnly?: boolean;
  className?: string;
}

function imageForPath(path: string): string | undefined {
  const m = /^\/(v|g|pieces)\/([^/?#]+)/.exec(path);
  if (!m) return undefined;
  return shareImagePath(m[1] === "pieces" ? "p" : (m[1] as "v" | "g"), decodeURIComponent(m[2]));
}

/** Opens the share box for a game, variant or piece. */
export function ShareGameButton({ slug, path, name, image, text, size = "sm", variant = "outline", iconOnly, className }: Props) {
  const [open, setOpen] = useState(false);
  const relPath = path ?? (slug ? `/g/${slug}` : "/");
  const isPiece = relPath.startsWith("/pieces/");
  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        aria-label={`Share ${name}`}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
      >
        <Share2 className={iconOnly ? "h-4 w-4" : "h-3 w-3 mr-1"} />
        {!iconOnly && "Share"}
      </Button>
      {/* Clicks inside the box must not reach a card link around this button. */}
      <span className="contents" onClick={(e) => e.stopPropagation()}>
      <ShareDialog
        open={open}
        onOpenChange={setOpen}
        name={name}
        path={relPath}
        text={text ?? (isPiece ? `Meet ${name}, a chess piece made on Prism Chess` : `Play ${name} on Prism Chess`)}
        image={image ?? imageForPath(relPath)}
      />
      </span>
    </>
  );
}
