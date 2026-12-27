import { AvatarFace } from "@/components/profile/AvatarFace";
import { lookOf } from "@/lib/levels";
import { cn } from "@/lib/utils";

/** A player's round picture in the frame of their level. Give its size in `className`. */
export function FramedPicture({ level, avatar, avatarUrl, name, className }: { level: number; avatar?: string | null; avatarUrl?: string | null; name?: string | null; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block shrink-0", className)}>
      <span className="absolute inset-[8%] flex items-center justify-center overflow-hidden rounded-full bg-muted">
        {avatarUrl ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" /> : <AvatarFace avatar={avatar} name={name} />}
      </span>
      <img src={lookOf(level).frame} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
    </span>
  );
}
