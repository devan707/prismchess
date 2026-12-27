import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import jester from "@/assets/looks/medieval-and-war/jester_white.webp";
import octopus from "@/assets/looks/animals/octopus_white.webp";
import owl from "@/assets/looks/weird/clock-owl_white.webp";
import { GameCover } from "@/components/GameCover";
import { menuPicture } from "@/components/menuPicture";

/** The three things to do here, for someone new. */
export function Doors() {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <Door to="/chess" name="Classic chess" line="The game you know." src={menuPicture("classic-wide")} />
      <Door to="/lobby" hash="signature" name="Variants" line="New pieces, boards and rules." src={menuPicture("menagerie-wide")} />
      <Door to="/create" name="Create" line="Invent a piece or a whole game."
        art={
          <span aria-hidden className="absolute inset-x-0 top-[10%] flex justify-center">
            {[jester, octopus, owl].map((src, i) => <img key={i} src={src} alt="" className={`w-[42%] object-contain sm:w-[30%] ${i === 1 ? "-mx-[9%] mt-[5%] sm:mx-0" : ""}`} />)}
          </span>
        }
      />
    </div>
  );
}

function Door({ to, hash, name, line, src, art }: { to: string; hash?: string; name: string; line: string; src?: string; art?: ReactNode }) {
  return (
    <Link
      to={to as never}
      hash={hash}
      className="prism-panel flex flex-col overflow-hidden rounded-xl border transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <GameCover as="span" name={name} id={`door:${name}`} src={src} art={art} lines={3} className="aspect-square sm:aspect-[3/2] lg:aspect-[2/1]" />
      <span className="p-2 text-xs leading-snug text-muted-foreground sm:p-3 sm:text-sm">{line}</span>
    </Link>
  );
}
