import { Bot } from "@/components/icons";
import { avatarPicture } from "@/looks/avatar";

/** A computer opponent's round picture. It fills the box it's put in. */
export function OpponentFace({ face }: { face?: string }) {
  if (face?.startsWith("data:image/")) return <img src={face} alt="" draggable={false} className="h-full w-full rounded-full border object-cover" />;
  const piece = avatarPicture(face);
  return (
    <span aria-hidden className="flex h-full w-full items-center justify-center rounded-full border bg-piece-tile">
      {piece ? <img src={piece} alt="" draggable={false} className="h-[78%] w-[78%] object-contain" /> : <Bot className="h-1/2 w-1/2 text-muted-foreground" />}
    </span>
  );
}
