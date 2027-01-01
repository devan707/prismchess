import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArtCard } from "@/components/admin/ArtCard";
import { AskCard } from "@/components/admin/desk/AskCard";
import { AskNote } from "@/components/admin/desk/AskNote";
import { AwaySwitch } from "@/components/admin/desk/AwaySwitch";
import { BuildQueue, type QueueItem } from "@/components/admin/desk/BuildQueue";
import { PromptButtons } from "@/components/admin/desk/PromptButtons";
import { SpecialSwitch } from "@/components/admin/FeedAdmin";
import { Held, Waiting } from "@/components/admin/NpcDrafts";
import { ReportCard } from "@/components/admin/ReportCard";
import { SupportTicket, type SupportMessage } from "@/components/admin/SupportTicket";
import { ChevronRight, RefreshCw } from "@/components/icons";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminGetStats, adminListReports } from "@/lib/admin.functions";
import { listArtForReview, recheckArt, reviewArt, type ArtReviewItem } from "@/lib/art.functions";
import { COVER_OFFER_END } from "@/lib/cover-offer";
import { agentPrompt, type AskKind, type DeskAsk } from "@/lib/desk";
import { approveForBuild, readDesk, sumUpAsk } from "@/lib/desk.functions";
import { FIRST_CHECKED, npcOf } from "@/lib/npcs";
import { readNpcDesk } from "@/lib/npcs.functions";
import { markLinkRead } from "@/lib/notifications.functions";
import { unreadDmCount } from "@/lib/social.functions";
import { adminListSupportMessages } from "@/lib/support.functions";
import { inbox } from "@/lib/support-inbox";

const SHOW = ["support", "reports", "pictures", "requests", "helpers"] as const;
type Show = (typeof SHOW)[number];
const NAMES: Record<Show, string> = { support: "Support", reports: "Reports", pictures: "Pictures", requests: "Requests", helpers: "Helpers" };

export const Route = createFileRoute("/_authenticated/admin/")({
  validateSearch: (search: Record<string, unknown>): { show?: Show } => {
    const show = SHOW.find((s) => s === search["show"]);
    return show ? { show } : {};
  },
  head: () => ({ meta: [{ title: "Your desk · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: DeskPage,
});

const MORE = [
  ["/admin/announcements", "Announcements"], ["/admin/content", "Games and pieces"], ["/admin/users", "Players"], ["/admin/stats", "All numbers"],
  ["/admin/npcs", "NPCs"], ["/admin/reports", "Old reports and messages"], ["/admin/art", "All pictures"], ["/admin/audit", "Staff log"],
] as const;
/** At most this many summaries are made while the page is open. The rest come by themselves. */
const SUMS_A_VISIT = 8;

/** A support message, the way the list to build and the prompt take it. */
const asAsk = (m: SupportMessage, kept: { note: DeskAsk["note"]; ownerNote: string | null } | undefined, place: DeskAsk["place"]): DeskAsk => ({
  kind: "support", id: m.id, place, bug: m.topic === "bug", asked: m.message, talk: [], by: m.username, at: m.created_at, piece: null, pieceNow: null, link: null, also: 0, lastReply: null, wroteBack: null,
  note: kept?.note ?? null, ownerNote: kept?.ownerNote ?? null,
});

function DeskPage() {
  const { isAdmin, isModOrAdmin } = useIsAdmin();
  const [slow, setSlow] = useState(false);
  // The role comes in a moment later. Nobody reads "not for you" before it does.
  useEffect(() => { const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t); }, []);
  if (isAdmin) return <Desk />;
  return <AppShell title="Your desk" back="/more"><p role="status" className="py-10 text-center text-sm text-muted-foreground">{isModOrAdmin || slow ? "This page is for admins." : "Loading…"}</p></AppShell>;
}

function Desk() {
  const { show } = Route.useSearch();
  const client = useQueryClient();
  const getAsks = useServerFn(readDesk), getNpcs = useServerFn(readNpcDesk), getReports = useServerFn(adminListReports), getSupport = useServerFn(adminListSupportMessages), getArt = useServerFn(listArtForReview), getStats = useServerFn(adminGetStats), getUnread = useServerFn(unreadDmCount);
  const asks = useQuery({ queryKey: ["desk", "asks"], queryFn: () => getAsks() });
  const npcs = useQuery({ queryKey: ["desk", "npcs"], queryFn: () => getNpcs() });
  const reports = useQuery({ queryKey: ["desk", "reports"], queryFn: () => getReports() });
  const support = useQuery({ queryKey: ["desk", "support"], queryFn: () => getSupport() });
  const art = useQuery({ queryKey: ["desk", "art"], queryFn: () => getArt({ data: { status: "pending" } }) });
  const stats = useQuery({ queryKey: ["desk", "stats"], queryFn: () => getStats() });
  const unread = useQuery({ queryKey: ["desk", "unread"], queryFn: () => getUnread() });
  const lists = [asks, npcs, reports, support, art];
  const reload = () => client.invalidateQueries({ queryKey: ["desk"] });
  useEffect(() => { markLinkRead({ data: { link: "/admin/npcs" } }).catch(() => {}); }, []);

  const kept = asks.data?.support ?? {}, drafted = new Set(asks.data?.drafted ?? []);
  const tickets = inbox(support.data ?? []);
  const openSupport = tickets.needs.filter((m) => !kept[m.id]?.approved && !drafted.has(m.id));
  const needs = (asks.data?.asks ?? []).filter((a) => a.place === "needs" && !drafted.has(a.id));
  const waiting = (asks.data?.asks ?? []).filter((a) => a.place === "waiting");
  const openReports = (reports.data ?? []).filter((r) => r.status === "open");
  const drafts = npcs.data?.waiting ?? [], held = (npcs.data?.gate ?? []).filter((g) => g.held);
  const queue: QueueItem[] = [
    ...(asks.data?.asks ?? []).filter((a) => a.place === "building").map((ask) => ({ ask, reachable: true })),
    ...(support.data ?? []).filter((m) => m.status === "open" && kept[m.id]?.approved).map((m) => ({ ask: asAsk(m, kept[m.id], "building"), reachable: m.reach === "account" || m.reach === "device" })),
  ];
  const counts: Record<Show, number> = { support: openSupport.length, reports: openReports.length, pictures: art.data?.waiting ?? 0, requests: needs.length, helpers: drafts.length };
  const total = SHOW.reduce((n, s) => n + counts[s], 0), ready = lists.every((l) => !l.isPending), broken = lists.some((l) => l.isError);
  useEffect(() => { if (ready && !broken) client.setQueryData(["desk-count"], { count: total }); }, [client, ready, broken, total]);

  // Whatever has no summary yet gets one, one after another.
  const sum = useServerFn(sumUpAsk);
  const [summing, setSumming] = useState<string | null>(null);
  const tried = useRef(new Set<string>());
  const sumOne = async (kind: AskKind, id: string, byHand = false) => {
    tried.current.add(id);
    setSumming(id);
    try { const { note } = await sum({ data: { kind, id } }); if (byHand && !note) toast.error("Couldn't put that in plain words. Try again in a moment."); }
    catch (e) { if (byHand) toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await client.invalidateQueries({ queryKey: ["desk", "asks"] });
    setSumming(null);
  };
  const next = asks.data && support.data ? [
    ...openSupport.filter((m) => !kept[m.id]?.note).map((m) => ["support", m.id] as const),
    ...[...needs, ...waiting].filter((a) => !a.note).map((a) => ["request", a.id] as const),
  ].find(([, id]) => !tried.current.has(id)) : undefined;
  const nextId = next?.[1];
  useEffect(() => {
    if (next && !summing && tried.current.size < SUMS_A_VISIT) void sumOne(next[0], next[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextId, summing]);

  const on = (s: Show) => counts[s] > 0 && (!show || show === s);
  return (
    <AppShell title="Your desk" back="/more" actions={<Button variant="ghost" size="icon" aria-label="Load again" onClick={() => void reload()}><RefreshCw /></Button>}>
      <div className="space-y-8 py-2">
        <Numbers s={stats.data} failed={stats.isError} />

        <section aria-labelledby="needs-you" className="space-y-4">
          <h2 id="needs-you" className="title-section">{!ready ? "Looking…" : total ? `${total} ${total === 1 ? "thing needs" : "things need"} you` : "Nothing needs you"}</h2>
          {broken && <div role="alert" className="prism-panel flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">Part of your desk didn&rsquo;t load, so something may be missing. <Button variant="outline" className="min-h-11" onClick={() => void reload()}>Try again</Button></div>}
          {ready && total > 0 && (
            <nav aria-label="What to show" className="flex flex-wrap gap-1.5">
              <Link to="/admin" search={{}} replace resetScroll={false} className="pick px-3" activeOptions={{ exact: true, includeSearch: true }}>All</Link>
              {SHOW.filter((s) => counts[s] > 0).map((s) => <Link key={s} to="/admin" search={{ show: s }} replace resetScroll={false} className="pick px-3" activeOptions={{ exact: true, includeSearch: true }}>{NAMES[s]} {counts[s]}</Link>)}
            </nav>
          )}
          {ready && !broken && total === 0 && <EmptyState art="games" title="All caught up" line="The helpers keep an eye on things. Come back tomorrow." />}
          {ready && show && counts[show] === 0 && total > 0 && <p className="text-sm text-muted-foreground">Nothing left here. <Link to="/admin" search={{}} className="font-medium text-foreground underline underline-offset-2">Show the rest</Link></p>}

          {on("support") && <Part name="Support messages"><ul className="space-y-3">{openSupport.map((m) => (
            <SupportItem key={m.id} message={m} kept={kept[m.id]} summing={summing === m.id} onSumUp={() => void sumOne("support", m.id, true)} onChange={reload} />
          ))}</ul></Part>}
          {on("reports") && <Part name="Reports"><ul className="space-y-3">{openReports.map((r) => <ReportCard key={r.id} report={r} onChange={() => void reload()} />)}</ul></Part>}
          {on("pictures") && <Part name="Pictures to approve"><ul className="grid gap-4 sm:grid-cols-2">{art.data?.items.map((it) => <Picture key={it.id} item={it} onChange={reload} />)}</ul></Part>}
          {on("requests") && <Part name="What players ask for"><ul className="space-y-3">{needs.map((a) => <li key={a.id}><AskCard ask={a} summing={summing === a.id} onSumUp={() => void sumOne("request", a.id, true)} onChange={reload} /></li>)}</ul></Part>}
          {on("helpers") && <Part name="Helpers want to say"><ul className="space-y-3">{drafts.map((l) => <li key={l.id}><Waiting line={l} onDone={reload} /></li>)}</ul></Part>}
          {(unread.data?.count ?? 0) > 0 && <Link to="/messages" className="prism-panel flex min-h-14 items-center justify-between gap-3 rounded-xl border px-4 text-sm font-medium hover:bg-accent">{unread.data!.count === 1 ? "1 private message you haven't read" : `${unread.data!.count} private messages you haven't read`}<ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden /></Link>}
        </section>

        <section aria-labelledby="to-build" className="space-y-3">
          <h2 id="to-build" className="title-section">Approved to build{queue.length > 0 && ` (${queue.length})`}</h2>
          {asks.data && <BuildQueue items={queue} onChange={reload} />}
        </section>

        <section aria-labelledby="by-itself" className="space-y-3">
          <h2 id="by-itself" className="title-section">Runs by itself</h2>
          {asks.data && <AwaySwitch until={asks.data.awayUntil} onChange={reload} />}
          {npcs.data && <ul className="prism-panel divide-y rounded-xl border px-4 text-sm">{npcs.data.npcs.map((n) => (
            <li key={n.key} className="flex min-h-11 items-center justify-between gap-3 py-2"><span className="font-medium">{npcOf(n.key).name}</span>
              <span className="text-right text-muted-foreground">{!n.on ? "Off duty" : n.key === "gatekeeper" ? "On duty" : n.checked < FIRST_CHECKED ? `${n.checked} of ${FIRST_CHECKED} okayed, then posts alone` : "Posts without asking"}</span></li>
          ))}</ul>}
          {waiting.length > 0 && <Fold name={`Waiting for the player to answer (${waiting.length})`}><ul className="space-y-3">{waiting.map((a) => <li key={a.id}><AskCard ask={a} summing={summing === a.id} onSumUp={() => void sumOne("request", a.id, true)} onChange={reload} /></li>)}</ul></Fold>}
          {held.length > 0 && <Fold name={`Hidden until the maker fixes it (${held.length})`}><p className="mb-3 text-sm text-muted-foreground">Nothing to do. Each one shows again by itself after the fix.</p><ul className="space-y-3">{held.map((g) => <li key={g.id}><Held line={g} onDone={reload} /></li>)}</ul></Fold>}
        </section>

        <section aria-labelledby="coming-up" className="space-y-3">
          <h2 id="coming-up" className="title-section">Offers</h2>
          <CoverOffer />
          <SpecialSwitch />
        </section>

        <nav aria-labelledby="more-tools">
          <h2 id="more-tools" className="title-section mb-2">Everything else</h2>
          <ul className="prism-panel divide-y rounded-xl border">{MORE.map(([to, name]) => (
            <li key={to}><Link to={to} className="flex min-h-11 items-center justify-between gap-3 px-4 text-sm hover:bg-accent">{name}<ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden /></Link></li>
          ))}</ul>
        </nav>
      </div>
    </AppShell>
  );
}

const Part = ({ name, children }: { name: string; children: ReactNode }) => <section className="space-y-3"><h3 className="text-sm font-semibold">{name}</h3>{children}</section>;
const Fold = ({ name, children }: { name: string; children: ReactNode }) => <details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">{name}</summary><div className="mt-2">{children}</div></details>;

function CoverOffer() {
  const left = Math.ceil((Date.parse(COVER_OFFER_END) - Date.now()) / 86_400_000);
  if (left <= 0) return null;
  return <p className="prism-panel rounded-xl border p-3 text-sm"><b className="font-semibold">First cover free</b> <span className="text-muted-foreground">through January 14. {left} {left === 1 ? "day" : "days"} left, and it ends by itself.</span></p>;
}

function Numbers({ s, failed }: { s: Awaited<ReturnType<typeof adminGetStats>> | undefined; failed: boolean }) {
  if (failed) return <p className="text-sm text-muted-foreground">The numbers didn&rsquo;t load. The rest of your desk still works.</p>;
  const [right = 0, wrong = 0] = s?.wizard.week ?? [], said = right + wrong;
  const all = [["Players", s?.users], ["New this week", s?.signups7], ["Online now", s?.sizes.online], ["Games going on", s?.activeMatches], ["Games this week", s?.finished7], ["Wizard got it right", s && (said ? `${right} of ${said}` : "–")]] as const;
  return (
    <section aria-label="Numbers">
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">{all.map(([name, n]) => (
        <div key={name} className="prism-panel flex flex-col-reverse justify-end rounded-xl border p-3"><dt className="text-xs text-muted-foreground">{name}</dt><dd className="text-xl font-semibold tabular-nums">{n ?? "…"}</dd></div>
      ))}</dl>
    </section>
  );
}

function SupportItem({ message: m, kept, summing, onSumUp, onChange }: { message: SupportMessage; kept: { note: DeskAsk["note"]; ownerNote: string | null } | undefined; summing: boolean; onSumUp: () => void; onChange: () => Promise<unknown> }) {
  const approve = useServerFn(approveForBuild);
  const [busy, setBusy] = useState(false);
  const ask = asAsk(m, kept, "needs");
  const build = async () => {
    setBusy(true);
    try { await approve({ data: { kind: "support", id: m.id, on: true } }); toast.success("On the list to build"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); }
    await onChange();
    setBusy(false);
  };
  // Accounts, privacy and copied work are for a person, never for a prompt.
  const mayBuild = m.topic !== "account" && m.topic !== "copyright";
  return (
    <li className="space-y-2">
      <div className="space-y-3 px-1"><AskNote note={ask.note} busy={summing} onAgain={onSumUp} />
        {mayBuild && <div className="flex flex-wrap gap-2"><Button variant="secondary" className="min-h-11" disabled={busy} onClick={() => void build()}>Approve to build</Button><PromptButtons label="Copy a prompt to look into it" text={() => agentPrompt([ask], "look")} /></div>}
      </div>
      <ul><SupportTicket message={m} onChange={() => void onChange()} /></ul>
    </li>
  );
}

function Picture({ item, onChange }: { item: ArtReviewItem; onChange: () => Promise<unknown> }) {
  const review = useServerFn(reviewArt), recheck = useServerFn(recheckArt);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Partial<ArtReviewItem>>({});
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try { await work(); } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work."); }
    setBusy(false);
  };
  return <ArtCard item={{ ...item, ...said }} busy={busy}
    onDecide={(approve) => void run(async () => { await review({ data: { id: item.id, approve } }); toast.success(approve ? "Everyone can see it now." : "Hidden from other players."); await onChange(); })}
    onRecheck={() => void run(async () => setSaid(await recheck({ data: { id: item.id } })))} />;
}
