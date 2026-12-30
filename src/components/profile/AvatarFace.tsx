import type { NpcKey } from "@/lib/npcs";
import { avatarPicture, isPieceAvatar } from "@/looks/avatar";
import { NPC_PORTRAITS } from "@/looks/npc-portraits";

/** What goes inside a player's round picture: a piece, their symbol, or the first letter of their name.
 *  `npc` is only for one of the game's own characters: it shows their portrait instead. */
export function AvatarFace({ avatar, name, npc }: { avatar?: string | null; name?: string | null; npc?: NpcKey | null }) {
  if (npc) return <img src={NPC_PORTRAITS[npc]} alt="" loading="lazy" draggable={false} className="h-full w-full rounded-full bg-piece-tile object-cover" />;
  const picture = avatarPicture(avatar);
  if (picture) {
    return (
      <span className="flex h-full w-full items-center justify-center rounded-full bg-piece-tile">
        <img src={picture} alt="" loading="lazy" draggable={false} className="h-[78%] w-[78%] object-contain" />
      </span>
    );
  }
  return <>{(isPieceAvatar(avatar) ? null : avatar) || name?.[0]?.toUpperCase() || "?"}</>;
}
