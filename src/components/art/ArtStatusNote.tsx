import { Link } from "@tanstack/react-router";
import type { ArtStatus } from "@/lib/art.functions";
import { playerNote } from "@/lib/picture-verdict";

/** Tells the owner who can see their picture, and why not everyone. Nothing to say once it's
 *  approved. `again` is the picture they may ask a person to look at. `wizard` where
 *  he's on the same page and can draw one. */
export function ArtStatusNote({ status, why, again, wizard }: { status: ArtStatus | null | undefined; why?: string | null; again?: string | null; wizard?: boolean }) {
  if (status !== "pending" && status !== "rejected") return null;
  return (
    <p className={`text-xs ${status === "pending" ? "text-muted-foreground" : "text-destructive"}`}>
      {playerNote(status, why, wizard)}
      {again && <> <Link to="/house-rules" search={{ picture: again }} target="_blank" rel="noreferrer" className="underline">Ask a person to look</Link></>}
    </p>
  );
}
