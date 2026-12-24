import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

/** Shown to a guest once their game is over. A nudge, never a wall. */
export function GuestAccountCard() {
  return (
    <div className="w-full max-w-[min(92vw,640px)] prism-panel rounded-lg border p-4 text-center space-y-3">
      <div className="font-display font-semibold">Good game</div>
      <p className="text-sm text-muted-foreground">
        You played as a guest. A free account lets you save your games, build your own pieces and add friends.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild size="sm"><Link to="/auth">Make a free account</Link></Button>
        <Button asChild size="sm" variant="outline"><Link to="/">Look around</Link></Button>
      </div>
    </div>
  );
}
