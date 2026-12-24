import { lazy, Suspense, type ComponentProps } from "react";

const ReviewScreen = lazy(() => import("./ReviewScreen").then((m) => ({ default: m.ReviewScreen })));

/** The review of a finished game of normal chess. Nothing of it is downloaded
 *  until it is opened the first time. */
export function GameReview(props: ComponentProps<typeof ReviewScreen>) {
  if (!props.open) return null;
  return <Suspense fallback={null}><ReviewScreen {...props} /></Suspense>;
}
