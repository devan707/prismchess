import { ENOUGH_LIKES, specialOn, type Special } from "@/lib/showcase";

/** Says from the first day when a game from elsewhere is on Home, and that Showcase costs nothing. */
export function FeedPromise({ special }: { special: Special | null }) {
  const on = specialOn(special);
  return (
    <div className="prism-panel space-y-1 rounded-xl border p-3 text-sm">
      {on && special && <p><b className="font-semibold">Founding makers:</b> until {new Date(special.ends_at).toLocaleDateString(undefined, { month: "long", day: "numeric" })}, your game goes straight into the Home feed with a picture or video, and keeps its place.</p>}
      <p className={on ? "text-muted-foreground" : ""}>{on ? "After that, new posts get into the Home feed" : "Your post gets into the Home feed"} with something to try here, {ENOUGH_LIKES} likes, or when we pick it. Showcase is free, always.</p>
    </div>
  );
}
