import { Check, EyeOff } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { ArtReviewItem } from "@/lib/art.functions";

const KIND = { piece: "Piece", cover: "Game cover", avatar: "Profile picture", look: "Look for a piece", post: "Picture in a post" } as const;

/** One picture to look at, with what the check said about it. */
export function ArtCard({ item: it, busy, onDecide, onRecheck }: { item: ArtReviewItem; busy: boolean; onDecide: (approve: boolean) => void; onRecheck: () => void }) {
  return (
    <li className="prism-panel flex flex-col overflow-hidden rounded-xl border">
      <div
        className="flex items-center justify-center h-56"
        style={{ background: it.kind === "piece" || it.kind === "look" ? "repeating-conic-gradient(var(--board-dark) 0 25%, var(--board-light) 0 50%) 0 0 / 112px 112px" : "var(--muted)" }}
      >
        <img src={it.url} alt={`${KIND[it.kind]} by ${it.owner}`} className={`max-h-56 max-w-full ${it.kind === "avatar" ? "rounded-full h-48 w-48 object-cover" : "object-contain"}`} />
      </div>
      <div className="p-3 space-y-2 flex-1 flex flex-col">
        <div>
          <div className="title-card">
            {it.link ? <a href={it.link} target="_blank" rel="noreferrer" className="underline">{it.name}</a> : it.name}
          </div>
          <div className="text-xs text-muted-foreground">
            {KIND[it.kind]} by {it.owner}, {new Date(it.created_at).toLocaleDateString()}
          </div>
        </div>
        {it.secondLook && <p className="text-sm font-semibold">The player asked for a person to look.</p>}
        <p className="break-words text-sm">{it.check}</p>
        {it.looksLike && (
          <p className="break-words rounded-md bg-muted p-2 text-sm">
            Might be <strong>{it.looksLike}</strong>. That's the check's guess, and the player isn't told.
          </p>
        )}
        {it.reports.length > 0 && (
          <div className="rounded-md bg-destructive/10 p-2 text-xs space-y-1">
            <div className="font-semibold">Reported {it.reports.length === 1 ? "once" : `${it.reports.length} times`}</div>
            {it.reports.slice(0, 3).map((r, i) => <p key={i} className="break-words">{r}</p>)}
          </div>
        )}
        <div className="flex gap-2 mt-auto pt-1">
          {(it.status !== "approved" || it.reports.length > 0 || it.looksLike) && (
            <Button className="flex-1" disabled={busy} onClick={() => onDecide(true)}>
              <Check /> {it.status === "approved" ? "It's fine" : "Approve"}
            </Button>
          )}
          {it.status !== "rejected" && (
            <Button variant="outline" className="flex-1" disabled={busy} onClick={() => onDecide(false)}>
              <EyeOff /> Hide
            </Button>
          )}
        </div>
        {it.status === "pending" && (
          <Button variant="ghost" className="min-h-11" disabled={busy} onClick={onRecheck}>
            {busy ? "One moment…" : "Ask the check again"}
          </Button>
        )}
      </div>
    </li>
  );
}
