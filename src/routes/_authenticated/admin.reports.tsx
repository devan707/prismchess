import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import { inbox } from "@/lib/support-inbox";
import { firstToAnswer } from "@/lib/request-order";
import {
  adminListReports,
  adminResolveReport,
  adminSettlePost,
  adminListAbilityRequests,
  adminResolveAbilityRequest,
} from "@/lib/admin.functions";
import { SupportTicket, type SupportMessage } from "@/components/admin/SupportTicket";
import { MessageTranslation, ReplyTranslation } from "@/components/admin/MessageTranslation";
import { AssignNpc } from "@/components/admin/AssignNpc";
import { adminListSupportMessages } from "@/lib/support.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

import { EmptyState } from "@/components/ui/empty-state";
import { AppShell } from "@/components/shell/AppShell";
import { RefreshCw } from "@/components/icons";
export const Route = createFileRoute("/_authenticated/admin/reports")({
  validateSearch: (search: Record<string, unknown>): { tab?: "abilities" | "support" } => ({
    tab: search.tab === "abilities" || search.tab === "support" ? search.tab : undefined,
  }),
  head: () => ({ meta: [{ title: "Reports · Prism Chess" }] }),
  component: ReportsPage,
});

type Report = Awaited<ReturnType<typeof adminListReports>>[number];
type AbilityReq = Awaited<ReturnType<typeof adminListAbilityRequests>>[number];

type Tab = "reports" | "abilities" | "support";

function ReportsPage() {
  const fetchRole = useServerFn(getMyRole);
  const list = useServerFn(adminListReports);
  const resolve = useServerFn(adminResolveReport);
  const settle = useServerFn(adminSettlePost);
  const listAbilities = useServerFn(adminListAbilityRequests);
  const resolveAbility = useServerFn(adminResolveAbilityRequest);
  const listSupport = useServerFn(adminListSupportMessages);
  const [support, setSupport] = useState<SupportMessage[]>([]);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const { tab: initialTab } = Route.useSearch();
  const [tab, setTab] = useState<Tab>(initialTab ?? "reports");
  const [rows, setRows] = useState<Report[]>([]);
  const [abilities, setAbilities] = useState<AbilityReq[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRole({}).then((r) => setAllowed(r.isAdmin || r.isModerator)).catch(() => setAllowed(false));
  }, [fetchRole]);

  const reload = () => {
    setLoading(true);
    if (tab === "reports") {
      list({}).then((r) => setRows(r)).catch((e) => toast.error(String(e?.message ?? e))).finally(() => setLoading(false));
    } else if (tab === "support") {
      listSupport({}).then(setSupport).catch((e) => toast.error(String(e?.message ?? e))).finally(() => setLoading(false));
    } else {
      listAbilities({}).then((r) => setAbilities(r as AbilityReq[])).catch((e) => toast.error(String(e?.message ?? e))).finally(() => setLoading(false));
    }
  };
  useEffect(() => { if (allowed) reload(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [allowed, tab]);

  if (allowed === null) return <AppShell title="Reports and messages" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p></AppShell>;
  if (!allowed) return <AppShell title="Reports and messages" back="/more"><p className="py-10 text-center text-sm">This page is for staff.</p></AppShell>;

  const act = async (id: string, status: "resolved" | "dismissed") => {
    try {
      await resolve({ data: { reportId: id, status } });
      toast.success(`Marked ${status}`);
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const decide = async (r: Report, putBack: boolean) => {
    try {
      await settle({ data: { kind: r.target_type as "game", id: r.target_id, putBack } });
      toast.success(putBack ? "It's back. Reports can't hide it again." : "Hidden from other players.");
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

  const open = abilities.filter((r) => r.status === "pending").sort(firstToAnswer);
  // One with a reply waits for the player, not for the staff.
  const waiting = open.filter((r) => !r.admin_note), replied = open.filter((r) => r.admin_note);
  const tickets = inbox(support);
  const ticketList = (list: SupportMessage[]) => <ul className="space-y-2">{list.map((m) => <SupportTicket key={m.id} message={m} onChange={reload} />)}</ul>;
  const done = abilities.filter((r) => r.status !== "pending");
  const requestRow = (r: AbilityReq) => (
    <AbilityRow
      key={r.id}
      row={r}
      onChange={reload}
      onResolve={async (status, note) => {
        try {
          const { emailed } = await resolveAbility({ data: { requestId: r.id, status, adminNote: note || undefined } });
          if (emailed === "failed") toast.warning("They have it in the game, but the email didn't go out.");
          else toast.success(status !== "pending" ? `Marked ${status}` : note ? "Reply sent" : "Waiting again");
          reload();
        } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
      }}
    />
  );

  return (
    <AppShell
      title="Reports and messages"
      back="/more"
      actions={<Button variant="ghost" size="icon" aria-label="Load again" onClick={reload}><RefreshCw /></Button>}
    ><div className="space-y-3">
      <div className="grid grid-cols-3 gap-1.5">
        {([
          { key: "reports", label: "Reports" },
          { key: "abilities", label: "Requests" },
          { key: "support", label: "Support" },
        ] as const).map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)} className="pick px-2">{t.label}</button>
        ))}
      </div>

      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}

      {tab === "reports" && (
        <>
          {!loading && rows.length === 0 ? <EmptyState title="No reports" /> : null}
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className="prism-panel rounded-xl border p-3 text-sm">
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
                    <Button size="sm" variant={r.post ? "outline" : "default"} onClick={() => act(r.id, "resolved")}>Resolve</Button>
                    <Button size="sm" variant="outline" onClick={() => act(r.id, "dismissed")}>Dismiss</Button>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Handled {r.handled_at ? new Date(r.handled_at).toLocaleString() : ""}{r.resolution ? ` · ${r.resolution}` : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "support" && (
        <>
          {!loading && support.length === 0 ? <EmptyState title="No support messages" /> : null}
          {support.length > 0 && (
            <section aria-labelledby="needs-reply" className="space-y-2">
              <h2 id="needs-reply" className="title-section">Needs your reply ({tickets.needs.length})</h2>
              {tickets.needs.length ? ticketList(tickets.needs) : <p className="prism-panel rounded-xl border p-4 text-sm text-muted-foreground">Nobody is waiting for you.</p>}
            </section>
          )}
          {tickets.waiting.length > 0 && (
            <section aria-labelledby="no-reply-yet" className="space-y-2 pt-3">
              <h2 id="no-reply-yet" className="title-section">Answered, nothing to do for now ({tickets.waiting.length})</h2>
              <p className="text-sm text-muted-foreground">If they write back, it moves up.</p>
              {ticketList(tickets.waiting)}
            </section>
          )}
          {tickets.read.length > 0 && (
            <section aria-labelledby="just-read" className="space-y-2 pt-3">
              <h2 id="just-read" className="title-section">Just to read, no way to answer ({tickets.read.length})</h2>
              {ticketList(tickets.read)}
            </section>
          )}
          {tickets.done.length > 0 && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">Done ({tickets.done.length})</summary>
              <div className="mt-2">{ticketList(tickets.done)}</div>
            </details>
          )}
        </>
      )}

      {tab === "abilities" && (
        <>
          {!loading && waiting.length === 0 ? <EmptyState title={done.length ? "No requests waiting" : "No requests"} /> : null}
          <ul className="space-y-2">{waiting.map(requestRow)}</ul>
          {replied.length > 0 && (
            <section aria-labelledby="replied" className="space-y-2 pt-3">
              <h2 id="replied" className="text-sm font-semibold">Replied, waiting for the player ({replied.length})</h2>
              <ul className="space-y-2">{replied.map(requestRow)}</ul>
            </section>
          )}
          {done.length > 0 && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">Answered and closed ({done.length})</summary>
              <ul className="mt-2 space-y-2">{done.map(requestRow)}</ul>
            </details>
          )}
        </>
      )}
    </div></AppShell>
  );
}

function AbilityRow({ row, onResolve, onChange }: { row: AbilityReq; onResolve: (status: "pending" | "answered" | "approved" | "declined", note: string) => void; onChange: () => void }) {
  const [note, setNote] = useState("");
  const r = row as any;
  return (
    <li className="prism-panel space-y-2 rounded-xl border p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-xs first-letter:uppercase ${
            row.status === "pending" ? "bg-primary/15 text-foreground"
            : row.status === "approved" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
            : "bg-muted text-muted-foreground"
          }`}>{row.status === "pending" && row.admin_note ? "Replied" : row.status}</span>
          <span className="font-medium">{r.piece?.name ?? (row.piece_id ? "Private piece" : row.kind === "bug" ? "Bug with a piece" : row.kind === "wish" ? "The Wizard couldn't make it" : "Skin request")}</span>{" "}
          {r.piece?.slug && (
            <Link to="/pieces/$slug" params={{ slug: r.piece.slug }} className="text-xs underline text-muted-foreground">
              view piece
            </Link>
          )}
          {r.author && (
            <span className="ml-2 text-xs text-muted-foreground">by @{r.author.username}, level {row.level}</span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</div>
      </div>
      <p dir="auto" className="whitespace-pre-wrap break-words">{row.request_text}</p>
      <MessageTranslation source={{ kind: "request", id: row.id }} original={row.request_text} />
      {row.details && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-xs underline underline-offset-4">What came with it</summary>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 text-xs">{row.details}</pre>
        </details>
      )}
      {row.status === "pending" ? (
        <div className="space-y-2">
          <Textarea
            dir="auto"
            placeholder="Reply to the player. They get a message, a bell notice and an email."
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 1000))}
            rows={2}
          />
          <ReplyTranslation source={{ kind: "request", id: row.id }} draft={note} onChange={setNote} />
          {row.admin_note ? (
            <p className="text-xs text-muted-foreground">Last reply: {row.admin_note}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!note.trim()} onClick={() => onResolve("pending", note)}>Send reply</Button>
            <Button size="sm" variant="outline" onClick={() => onResolve("answered", note)}>{note.trim() ? "Send and mark answered" : "Mark answered"}</Button>
            <Button size="sm" variant="outline" onClick={() => onResolve("approved", note)}>Approve</Button>
            <Button size="sm" variant="outline" onClick={() => onResolve("declined", note)}>Decline</Button>
          </div>
          <AssignNpc kind="request" id={row.id} onSent={onChange} />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 break-words text-xs text-muted-foreground">
            Reviewed {row.reviewed_at ? new Date(row.reviewed_at).toLocaleString() : ""}
            {row.admin_note ? ` · ${row.admin_note}` : ""}
          </p>
          <Button size="sm" variant="ghost" className="shrink-0" onClick={() => onResolve("pending", "")}>Open again</Button>
        </div>
      )}
    </li>
  );
}
