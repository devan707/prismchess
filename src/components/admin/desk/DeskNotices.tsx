import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { PromptButtons } from "@/components/admin/desk/PromptButtons";
import { deskSpot } from "@/lib/desk";
import { listMyNotifications, markAllNotificationsRead, type Notification } from "@/lib/notifications.functions";

/** What came in for the staff. The bell leaves these out, so it's only about the owner's own games and posts.
 *  Seeing them here is reading them: whatever still needs an answer has its own card above. */
export function DeskNotices() {
  const list = useServerFn(listMyNotifications), markAll = useServerFn(markAllNotificationsRead);
  const { data, isError } = useQuery({ queryKey: ["desk", "notices"], queryFn: () => list({ data: { desk: true } }) });
  /** New when they opened the desk, also after they count as read. */
  const fresh = useRef(new Set<string>());
  for (const n of data?.items ?? []) if (!n.read_at) fresh.current.add(n.id);
  const unread = data?.unread ?? 0;
  useEffect(() => { if (unread) markAll({ data: { desk: true } }).catch(() => {}); }, [unread, markAll]);
  if (isError) return <p className="text-sm text-muted-foreground">Your notices didn&rsquo;t load. Load the page again to see them.</p>;
  const all = data?.items ?? [], now = all.filter((n) => fresh.current.has(n.id)), before = all.filter((n) => !fresh.current.has(n.id));
  if (!all.length) return null;
  return (
    <section aria-labelledby="desk-news" className="space-y-3">
      <h2 id="desk-news" className="title-section">What came in</h2>
      {now.length > 0 ? <List items={now} /> : <p className="text-sm text-muted-foreground">Nothing new since your last visit.</p>}
      {before.length > 0 && <details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">Earlier notices</summary><div className="mt-2"><List items={before} /></div></details>}
    </section>
  );
}

function List({ items }: { items: Notification[] }) {
  return (
    <ul className="prism-panel divide-y rounded-xl border">
      {items.map((n) => {
        const broken = n.kind === "broken", [, show] = deskSpot(n.link ?? "").split("?show=");
        return (
          <li key={n.id} className="space-y-2 px-4 py-3 text-sm">
            <div>
              <p className="font-medium">{n.title}</p>
              {n.body && <p className={`mt-0.5 text-muted-foreground ${broken ? "whitespace-pre-wrap break-words" : "line-clamp-3"}`}>{n.body}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString()}</p>
            </div>
            {broken ? <PromptButtons label="Copy a prompt to fix it" text={() => `The daily check of Prism Chess found something broken. Find the cause, fix it, and check that it works.\n\n${n.body ?? ""}`} />
              : show && <Link to="/admin" search={{ show: show as "requests" }} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">See these on your desk</Link>}
          </li>
        );
      })}
    </ul>
  );
}
