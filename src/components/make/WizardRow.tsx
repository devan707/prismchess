import { Link } from "@tanstack/react-router";
import wizardUrl from "@/assets/wizard/card.webp";
import { ChevronRight } from "@/components/icons";

const LOOK = "prism-panel flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl border pr-3 text-left transition hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The other way to make something: say what it should be. A game opens his box right here, a piece has a page for it. */
export function WizardRow({ makes, onPick }: { makes: "game"; onPick: () => void } | { makes: "piece"; onPick?: undefined }) {
  const inside = (
    <>
      <img src={wizardUrl} alt="" width={72} height={72} className="h-[4.5rem] w-[4.5rem] shrink-0 object-cover object-top" />
      <span className="min-w-0 flex-1 py-2">
        <span className="title-card block">Ask the Wizard</span>
        <span className="block text-sm leading-snug text-muted-foreground">{makes === "game" ? "Describe your game, and he sets it up." : "Describe your piece, and he makes it."}</span>
      </span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
    </>
  );
  return makes === "game"
    ? <button type="button" onClick={onPick} className={LOOK}>{inside}</button>
    : <Link to="/pieces/new" search={{ way: "wizard" }} className={LOOK}>{inside}</Link>;
}
