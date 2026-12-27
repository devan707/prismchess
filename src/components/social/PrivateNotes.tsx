import { useEffect, useState } from "react";
import { type Post } from "@/lib/post";
import { privateNotes, type PrivateNote } from "@/lib/post.functions";
import { canRate, WHY } from "@/lib/rating";
import { useViewer } from "@/lib/social-store";
import { when } from "@/lib/when";

/** What players said went wrong, on the game's own page. Only its maker and staff get anything back. */
export function PrivateNotes({ post }: { post: Post }) {
  const viewer = useViewer();
  const [notes, setNotes] = useState<PrivateNote[]>([]);
  const { kind, id } = post;
  useEffect(() => {
    if (viewer !== "player" || !canRate({ kind, id })) return setNotes([]);
    let alive = true;
    privateNotes({ data: { kind, id } as never }).then((n) => {
      if (!alive) return;
      setNotes(n);
      if (n.length && window.location.hash === "#notes") requestAnimationFrame(() => document.getElementById("notes")?.scrollIntoView({ block: "start" }));
    }).catch(() => { /* the bell has them too */ });
    return () => { alive = false; };
  }, [viewer, kind, id]);
  if (!notes.length) return null;
  return (
    <section id="notes" className="mb-6 scroll-mt-20">
      <h2 className="title-section mb-1">What went wrong for players</h2>
      <p className="mb-2 text-sm text-muted-foreground">Only {kind === "game" ? "you and the Prism Chess team" : "the Prism Chess team"} can see this.</p>
      <ul className="divide-y rounded-lg border">
        {notes.map((n) => (
          <li key={n.id} className="px-3 py-2.5 text-sm">
            <p className="flex items-baseline justify-between gap-2"><span className="font-medium">{n.why ? WHY[n.why] : "A note"}</span><span className="shrink-0 text-xs text-muted-foreground">{when(n.at)}</span></p>
            {n.note && <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{n.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
