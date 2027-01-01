import { lazy, Suspense } from "react";

const Strip = lazy(() => import("./LooksStrip").then((m) => ({ default: m.LooksStrip })));

/** The strip, fetched with the gallery only where a post has one. Its place is kept while it loads. */
export const LooksStripLater = ({ groups }: { groups: string[] }) => (
  <div className="min-h-36"><Suspense fallback={null}><Strip groups={groups} /></Suspense></div>
);
