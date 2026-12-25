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

/** The share box for a game, variant or piece, and the call that opens it. */
export function useShare({ slug, path, name, image, text }: Pick<Props, "slug" | "path" | "name" | "image" | "text">) {
  const [open, setOpen] = useState(false);
  const relPath = path ?? (slug ? `/g/${slug}` : "/");
  const isPiece = relPath.startsWith("/pieces/");
  const box = (
    // Clicks inside the box must not reach a card link around this button.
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
  );
  return { share: () => setOpen(true), box };
}

/** Opens the share box for a game, variant or piece. */
export function ShareGameButton({ size = "sm", variant = "outline", iconOnly, className, ...what }: Props) {
  const { share, box } = useShare(what);
  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        aria-label={`Share ${what.name}`}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); share(); }}
      >
        <Share2 />
        {!iconOnly && "Share"}
      </Button>
      {box}
    </>
  );
}
