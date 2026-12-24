import draw from "@/assets/result/draw.webp";
import loss from "@/assets/result/loss.webp";
import win from "@/assets/result/win.webp";

const ART = { win, loss, draw };

/** The picture over the end of a game: a crowned king, a fallen one, or two standing. */
export function ResultPicture({ outcome, className = "" }: { outcome: keyof typeof ART; className?: string }) {
  return <img src={ART[outcome]} alt="" width={800} height={450} className={`h-auto w-full ${className}`} />;
}
