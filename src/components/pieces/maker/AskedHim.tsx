import { useNavigate } from "@tanstack/react-router";
import { Checkbox } from "@/components/ui/checkbox";
import faceUrl from "@/assets/wizard/face.webp";
import { carryWords } from "@/game/which-maker";
import { cn } from "@/lib/utils";

/** What the maker of a piece or a game asked the Wizard for. Others see how it's done, and one tap
 *  brings these words to him, ready to change. */
export function AskedHim({ wish, makes, className }: { wish: string | null | undefined; makes: "piece" | "game"; className?: string }) {
  const navigate = useNavigate();
  if (!wish) return null;
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <img src={faceUrl} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full bg-piece-tile object-contain p-0.5" />
      <div className="min-w-0 text-sm">
        <p className="line-clamp-4 break-words"><span className="text-muted-foreground">Asked the Wizard for</span> “{wish}”</p>
        <button
          type="button"
          className="act -mb-2 -ml-2 px-2 underline underline-offset-4"
          onClick={() => { carryWords(makes, wish); void navigate({ to: makes === "game" ? "/create" : "/pieces/new" }); }}
        >
          Ask him for yours
        </button>
      </div>
    </div>
  );
}

/** Before it goes to everyone: whether those words go along. */
export function ShowWish({ wish, on, onChange }: { wish: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
      <Checkbox checked={on} onCheckedChange={(v) => onChange(v === true)} className="mt-0.5" />
      <span className="min-w-0">When I share it, show what I asked the Wizard for: <span className="break-words text-muted-foreground">“{wish}”</span></span>
    </label>
  );
}
