import type { ReactNode } from "react";
import { menuPicture } from "@/components/menuPicture";
import { coverNameSize } from "@/lib/cover-name";
import { cn } from "@/lib/utils";

// Quiet colors for a cover with no picture, so the name stands out and the page stays calm.
const HUES = [20, 55, 85, 155, 200, 250, 300, 345];

function glowFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `radial-gradient(circle at 50% 35%, oklch(0.5 0.07 ${HUES[h % HUES.length]}) 0%, #0b1012 95%)`;
}

/** A game's cover with its name across the bottom, in the silver of the Prism Chess
 *  title. The name is real text, so a player's own game gets it too and a screen
 *  reader can read it: don't write the name again under the picture.
 *
 *  Give it its shape with a class, such as `aspect-[4/3]`. */
export function GameCover({ name, id, src, as: Name = "h3", lines = 2, corner, className, position, art }: {
  name: string;
  /** Picks the color of a cover with no picture. */
  id: string;
  src?: string | null;
  as?: "h2" | "h3" | "span" | "p";
  /** How many lines a long name may take. */
  lines?: number;
  /** Something small for the top right, such as the board's size. */
  corner?: ReactNode;
  className?: string;
  /** Which part of the picture shows, such as "object-top". */
  position?: string;
  /** Something drawn in place of a picture. */
  art?: ReactNode;
}) {
  // Castle Siege is a shared game with a picture of ours.
  const ours = !src && /castle siege/i.test(name) ? menuPicture("castle-siege") : undefined;
  const picture = src || ours;
  return (
    <span
      className={cn("@container relative block overflow-hidden bg-black", className)}
      style={picture ? undefined : { background: glowFor(id) }}
    >
      {picture ? (
        <img src={picture} alt="" loading="lazy" className={cn("absolute inset-0 h-full w-full object-cover", ours ? "object-[50%_30%]" : position)} />
      ) : (
        <span aria-hidden className="cover-squares absolute inset-0" />
      )}
      {art}
      {corner && <span className="absolute right-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-xs font-medium text-white">{corner}</span>}
      <span className="absolute inset-x-0 bottom-0 cover-shade px-[5cqw] pb-[4cqw] pt-[13cqw]">
        <Name
          className="cover-name w-full break-words"
          style={{ fontSize: `min(${coverNameSize(name, lines)}cqw, 2.75rem)`, WebkitLineClamp: lines + 1 }}
        >
          {name}
        </Name>
      </span>
    </span>
  );
}
