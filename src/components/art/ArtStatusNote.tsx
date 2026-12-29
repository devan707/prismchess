import { Link } from "@tanstack/react-router";
import type { ArtStatus } from "@/lib/art.functions";
import { playerNote } from "@/lib/picture-verdict";

/** Tells the owner who can see their picture, and why not everyone. Nothing to say once it's
 *  approved. `again` is the picture they may ask a person to look at. */
export function ArtStatusNote({ status, why, again }: { status: ArtStatus | null | undefined; why?: string | null; again?: string | null }) {
  if (status !== "pending" && status !== "rejected") return null;
  return (
    <p className={`text-xs ${status === "pending" ? "text-muted-foreground" : "text-destructive"}`}>
      {playerNote(status, why)}
      {again && <> <Link to="/house-rules" search={{ picture: again }} target="_blank" rel="noreferrer" className="underline">Ask a person to look</Link></>}
    </p>
  );
}
