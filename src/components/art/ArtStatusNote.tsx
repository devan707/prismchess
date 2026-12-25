import type { ArtStatus } from "@/lib/art.functions";

/** Tells the owner who can see their picture. Nothing to say once it's approved. */
export function ArtStatusNote({ status }: { status: ArtStatus | null | undefined }) {
  if (status === "pending") {
    return <p className="text-xs text-muted-foreground">Only you can see this picture until we've looked at it.</p>;
  }
  if (status === "rejected") {
    return <p className="text-xs text-destructive">This picture wasn't approved, so others can't see it. Try a different one.</p>;
  }
  return null;
}
