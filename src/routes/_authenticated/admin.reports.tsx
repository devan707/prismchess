import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyRole } from "@/lib/profile.functions";
import {
  adminListReports,
  adminResolveReport,
  adminSettlePost,
  adminListAbilityRequests,
  adminResolveAbilityRequest,
} from "@/lib/admin.functions";
import { SUPPORT_TOPICS, adminListSupportMessages, adminSetSupportStatus } from "@/lib/support.functions";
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

type SupportMessage = Awaited<ReturnType<typeof adminListSupportMessages>>[number];

type Tab = "reports" | "abilities" | "support";

function ReportsPage() {
  const fetchRole = useServerFn(getMyRole);
  const list = useServerFn(adminListReports);
  const resolve = useServerFn(adminResolveReport);
  const settle = useServerFn(adminSettlePost);
  const listAbilities = useServerFn(adminListAbilityRequests);
  const resolveAbility = useServerFn(adminResolveAbilityRequest);
  const listSupport = useServerFn(adminListSupportMessages);
  const setSupportStatus = useServerFn(adminSetSupportStatus);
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
      toast.success(putBack ? "It's back. Reports can't hide it again." : "It stays hidden.");
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };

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
                {r.reason ? <p className="mt-1 whitespace-pre-wrap">{r.reason}</p> : null}
                {r.post?.hidden ? (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => decide(r, true)}>Put it back</Button>
                    {r.status === "open" ? <Button size="sm" variant="outline" onClick={() => decide(r, false)}>Keep it hidden</Button> : null}
                  </div>
                ) : r.status === "open" ? (
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" onClick={() => act(r.id, "resolved")}>Resolve</Button>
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
          <ul className="space-y-2">
            {support.map((m) => (
              <li key={m.id} className="prism-panel space-y-2 rounded-xl border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{SUPPORT_TOPICS.find((t) => t.value === m.topic)?.label ?? m.topic}</span>
                  <span className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString()}</span>
                </div>
                <p className="whitespace-pre-wrap break-words">{m.message}</p>
                <p className="text-xs text-muted-foreground">
                  {m.username ? <Link to="/u/$username" params={{ username: m.username }} className="underline">@{m.username}</Link> : "Not signed in"}
                  {" · "}
                  {m.reply_email ? <a href={`mailto:${m.reply_email}`} className="underline">{m.reply_email}</a> : "No email left"}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      await setSupportStatus({ data: { id: m.id, status: m.status === "open" ? "closed" : "open" } });
                      reload();
                    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                  }}
                >
                  {m.status === "open" ? "Mark as done" : "Reopen"}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === "abilities" && (
        <>
          {!loading && abilities.length === 0 ? <EmptyState title="No requests" /> : null}
          <ul className="space-y-2">
            {abilities.map((r) => (
              <AbilityRow
                key={r.id}
                row={r}
                onResolve={async (status, note) => {
                  try {
                    await resolveAbility({ data: { requestId: r.id, status, adminNote: note || undefined } });
                    toast.success(status === "pending" ? "Reply sent" : `Marked ${status}`);
                    reload();
                  } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
                }}
              />
            ))}
          </ul>
        </>
      )}
    </div></AppShell>
  );
}

function AbilityRow({ row, onResolve }: { row: AbilityReq; onResolve: (status: "pending" | "approved" | "declined", note: string) => void }) {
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
          }`}>{row.status}</span>
          <span className="font-medium">{r.piece?.name ?? (row.piece_id ? "(piece deleted)" : "Skin request")}</span>{" "}
          {r.piece?.slug && (
            <Link to="/pieces/$slug" params={{ slug: r.piece.slug }} className="text-xs underline text-muted-foreground">
              view piece
            </Link>
          )}
          {r.author && (
            <span className="ml-2 text-xs text-muted-foreground">by @{r.author.username}</span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</div>
      </div>
      <p className="whitespace-pre-wrap">{row.request_text}</p>
      {row.status === "pending" ? (
        <div className="space-y-2">
          <Textarea
            placeholder="Reply to the player. They get a message and a bell notice."
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 1000))}
            rows={2}
          />
          {row.admin_note ? (
            <p className="text-xs text-muted-foreground">Last reply: {row.admin_note}</p>
          ) : null}
          <div className="flex gap-2">
            <Button size="sm" disabled={!note.trim()} onClick={() => onResolve("pending", note)}>Send reply</Button>
            <Button size="sm" variant="outline" onClick={() => onResolve("approved", note)}>Approve</Button>
            <Button size="sm" variant="outline" onClick={() => onResolve("declined", note)}>Decline</Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Reviewed {row.reviewed_at ? new Date(row.reviewed_at).toLocaleString() : ""}
          {row.admin_note ? ` · ${row.admin_note}` : ""}
        </p>
      )}
    </li>
  );
}
