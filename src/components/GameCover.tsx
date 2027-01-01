import type { CSSProperties, ReactNode } from "react";
import { lightOf, menuPicture } from "@/components/menuPicture";
import { coverNameSize } from "@/lib/cover-name";
import { cn } from "@/lib/utils";

// Quiet colors for a cover with no picture, so the name stands out and the page stays calm.
const HUES = [20, 55, 85, 155, 200, 250, 300, 345];

function hueOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}

/** A game's cover with its name across the bottom, in the letters of the Prism Chess
 *  title. The name is real text, so a player's own game gets it too and a screen
 *  reader can read it: don't write the name again under the picture.
 *
 *  On the light theme our own pictures are light too. A player's picture, or a quest's,
 *  stays as it is there, and the name stands under it.
 *
 *  Give it its shape with a class, such as `aspect-[4/3]`. */
export function GameCover({ name, id, src, as: Name = "h3", lines = 2, corner, className, position, art, bare }: {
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
  /** The picture alone. Write the name next to it. */
  bare?: boolean;
}) {
  // Castle Siege is a shared game with a picture of ours.
  const ours = !src && /castle siege/i.test(name) ? menuPicture("castle-siege") : undefined;
  const picture = src || ours;
  const light = picture && lightOf(picture);
  const image = cn("absolute inset-0 h-full w-full object-cover", ours ? "object-[50%_30%]" : position);
  return (
    <span
      className={cn("@container relative block overflow-hidden", !picture ? "cover-glow" : light ? "bg-black light:bg-[#dcdbe0]" : "cover-under bg-black", className)}
      style={picture ? undefined : { "--hue": hueOf(id) } as CSSProperties}
    >
      {picture ? (
        <>
          <img src={picture} alt="" loading="lazy" className={cn(image, light && "light:hidden")} />
          {light && <img src={light} alt="" loading="lazy" className={cn(image, "dark:hidden")} />}
        </>
      ) : (
        <span aria-hidden className="cover-squares absolute inset-0" />
      )}
      {art}
      {corner && <span className="absolute right-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-xs font-medium text-white light:bg-white/85 light:text-[#20212f]">{corner}</span>}
      {!bare && <CoverName name={name} as={Name} lines={lines} />}
    </span>
  );
}

/** The name across the bottom of a cover. Its parent is the cover: `@container relative`. */
export function CoverName({ name, as: Name = "span", lines = 2, className }: { name: string; as?: "h2" | "h3" | "span" | "p"; lines?: number; className?: string }) {
  return (
    <span className={cn("absolute inset-x-0 bottom-0 cover-shade px-[5cqw] pb-[4cqw] pt-[13cqw]", className)}>
      <Name
        className="cover-name w-full break-words"
        style={{
          fontSize: `min(${coverNameSize(name, lines)}cqw, 2.75rem)`,
          // Under a picture a name takes as little of its height as it can.
          "--under": `min(${coverNameSize(name, Math.min(lines, 2))}cqw, 2.75rem)`,
          WebkitLineClamp: lines + 1,
        } as CSSProperties}
      >
        {name}
      </Name>
    </span>
  );
}
