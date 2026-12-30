import { Link } from "@tanstack/react-router";
import wizard from "@/assets/wizard/card.webp";
import { ChevronRight } from "@/components/icons";
import { Card } from "@/components/ui/card";

/** On Home, for someone who hasn't made anything: the quickest way to a piece of their own. */
export function WizardCard() {
  return (
    <Link to="/pieces/new" search={{ way: "wizard" }} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="prism-edge flex items-center gap-3 p-3 transition hover:border-foreground/40">
        <img src={wizard} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-lg object-cover object-top" />
        <span className="min-w-0 flex-1">
          <span className="title-card block">Invent a piece</span>
          <span className="block text-sm text-muted-foreground">Tell the Wizard what it does, and he makes it.</span>
        </span>
        <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Card>
    </Link>
  );
}
