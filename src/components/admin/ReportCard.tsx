import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MessageTranslation } from "@/components/admin/MessageTranslation";
import { Button } from "@/components/ui/button";
import { adminResolveReport, adminSettlePost, type adminListReports } from "@/lib/admin.functions";

export type Report = Awaited<ReturnType<typeof adminListReports>>[number];

/** One report: what it's about, why, and what to do with it. */
export function ReportCard({ report: r, onChange }: { report: Report; onChange: () => void }) {
  const resolve = useServerFn(adminResolveReport);
  const settle = useServerFn(adminSettlePost);

  const act = async (id: string, status: "resolved" | "dismissed") => {
    try {
      await resolve({ data: { reportId: id, status } });
      toast.success(status === "resolved" ? "Marked as done" : "Ignored");
      onChange();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const decide = async (r: Report, putBack: boolean) => {
    try {
      await settle({ data: { kind: r.target_type as "game", id: r.target_id, putBack } });
      toast.success(putBack ? "It's back. Reports can't hide it again." : "Hidden from other players.");
      onChange();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  return (
      <li className="prism-panel rounded-xl border p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-xs first-letter:uppercase ${r.status === "open" ? "bg-primary/15 text-foreground" : "bg-muted text-muted-foreground"}`}>{r.status}</span>
            <span className="font-medium first-letter:uppercase">{r.target_type.replace("_", " ")}</span>
            {r.post ? null : <code className="ml-2 text-xs text-muted-foreground">{r.target_id}</code>}
            {r.post?.hidden ? <span className="ml-2 text-xs text-muted-foreground">Hidden from players</span> : null}
          </div>
          <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</div>
        </div>
        {r.post ? (
          <Link to={r.post.link as "/"} hash={r.target_type === "comment" ? "comments" : undefined} className="mt-1 block border-l-2 pl-2 text-muted-foreground whitespace-pre-wrap break-words hover:text-foreground">
            {r.post.body}
          </Link>
        ) : null}
        {r.reason ? <><p dir="auto" className="mt-1 whitespace-pre-wrap">{r.reason}</p><MessageTranslation source={{ kind: "report", id: r.id }} original={r.reason} /></> : null}
        {r.post?.hidden ? (
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={() => decide(r, true)}>Put it back</Button>
            {r.status === "open" ? <Button size="sm" variant="outline" onClick={() => decide(r, false)}>Keep it hidden</Button> : null}
          </div>
        ) : r.status === "open" ? (
          <div className="mt-2 flex gap-2">
            {r.post ? <Button size="sm" onClick={() => decide(r, false)}>Hide it</Button> : null}
            <Button size="sm" variant={r.post ? "outline" : "default"} onClick={() => act(r.id, "resolved")}>Already done</Button>
            <Button size="sm" variant="outline" onClick={() => act(r.id, "dismissed")}>Ignore</Button>
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">
            Handled {r.handled_at ? new Date(r.handled_at).toLocaleString() : ""}{r.resolution ? ` · ${r.resolution}` : ""}
          </p>
        )}
      </li>
  );
}
