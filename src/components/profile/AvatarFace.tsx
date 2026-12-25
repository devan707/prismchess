import { avatarPicture, isPieceAvatar } from "@/looks/avatar";

/** What goes inside a player's round picture: a piece, their symbol, or the first letter of their name. */
export function AvatarFace({ avatar, name }: { avatar?: string | null; name?: string | null }) {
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
