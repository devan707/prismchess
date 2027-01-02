import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AdminMenu } from "@/components/admin/AdminMenu";
import { ForumShell } from "@/components/forum/ForumShell";
import { errorText } from "@/components/forum/parts";
import { ThreadRow } from "@/components/forum/ThreadRow";
import { ChevronDown, Pin, Search, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { adminDeleteForumTopic, adminSetTopicFlags } from "@/lib/admin.functions";
import { forumSections, listThreads, readThreads, type ForumThread, type ForumThreadList } from "@/lib/forum.functions";
import { FORUM_SECTIONS, FORUM_SORTS, startIn, type ForumSection, type ForumSort } from "@/lib/forum-sections";
import { useForumViewer } from "@/lib/forum-viewer";
import { canonical } from "@/lib/share";
import { SHOWCASE_CATEGORY } from "@/lib/updates";

const ONLY = [{ only: undefined, label: "All" }, { only: "here", label: "Playable here" }, { only: "test", label: "Wants testers" }] as const;
interface Asked { section?: ForumSection; only?: "here" | "test"; sort?: ForumSort; find?: string }

const EMPTY: Record<ForumSection | "latest", { title: string; line: string }> = {
  latest: { title: "No threads yet", line: "Ask a question, or show a game you made." },
  general: { title: "No threads yet", line: "Talk about chess, strategy, or anything else." },
  moments: { title: "No moments yet", line: "Play a game, then show a board from it here." },
  "dark-prism": { title: "No threads yet", line: "Talk about the quests, or what you would build with a quest maker." },
  help: { title: "No questions yet", line: "Ask how something works, or say what's broken. Questions here are answered first." },
  updates: { title: "No updates yet", line: "News about the game shows up here." },
  showcase: { title: "Nothing here yet", line: "Show a chess game or piece you made, here or anywhere else. An idea you want tested is welcome too." },
};

export const Route = createFileRoute("/forum/")({
  validateSearch: (s: Record<string, unknown>): Asked => {
    // Showcase had another address before players could post in it.
    const asked = s["section"] === "featured-showcase" ? SHOWCASE_CATEGORY : s["section"];
    const section = FORUM_SECTIONS.find((x) => x.value === asked)?.value;
    const only = section === SHOWCASE_CATEGORY ? ONLY.find((o) => o.only === s["only"])?.only : undefined;
    const sort = FORUM_SORTS.find((x) => x.value === s["sort"] && x.value !== "active")?.value;
    const find = typeof s["find"] === "string" ? s["find"].slice(0, 80) : typeof s["find"] === "number" ? String(s["find"]) : "";
    return { ...(section && { section }), ...(only && { only }), ...(sort && { sort }), ...(find && { find }) };
  },
  loaderDeps: ({ search }) => search,
  // The first page someone opens comes with its threads, so search engines and slow
  // phones get them. After that the page asks for itself, as a player or a visitor.
  loader: async ({ deps }) => {
    if (!import.meta.env.SSR) return null;
    const [list, counts] = await Promise.all([readThreads({ data: listOf(deps) }).catch(() => null), forumSections().catch(() => null)]);
    return { list, counts };
  },
  head: () => ({
    links: canonical("/forum"),
    meta: [
      { title: "Forum · Prism Chess" },
      { name: "description", content: "Talk strategy, share games and pieces, and get news about Prism Chess." },
    ],
  }),
  component: ForumPage,
});

/** What the list asks for. */
const listOf = ({ section, only, sort, find }: Asked) => ({ section: section === SHOWCASE_CATEGORY && only ? `${section}-${only}` : section, sort, find });

function ForumPage() {
  const search = Route.useSearch(), { section, only, sort = "active", find = "" } = search;
  const navigate = Route.useNavigate();
  const first = Route.useLoaderData();
  const about = FORUM_SECTIONS.find((s) => s.value === section);
  return (
    <ForumShell here={section ?? "latest"} counts={first?.counts}>
      {about && <div className="mb-3 px-1 max-lg:sr-only"><h2 className="font-display text-xl font-bold leading-tight">{about.label}</h2><p className="text-sm text-muted-foreground">{about.line}</p></div>}
      <div className="mb-3 flex gap-2">
        <Finder key={section ?? "latest"} find={find} where={about?.label} onFind={(next) => void navigate({ to: ".", search: (was) => ({ ...was, find: next || undefined }), replace: true, resetScroll: false })} />
        <Select value={sort} onValueChange={(v) => void navigate({ to: ".", search: (was) => ({ ...was, sort: v === "active" ? undefined : v as ForumSort }), replace: true, resetScroll: false })}>
          <SelectTrigger aria-label="Sort threads" className="w-[9.75rem] shrink-0"><SelectValue /></SelectTrigger>
          <SelectContent>{FORUM_SORTS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {section === SHOWCASE_CATEGORY && (
        <nav aria-label="Filter Showcase" className="mb-3 grid grid-cols-3 gap-2 lg:max-w-xl">
          {ONLY.map((o) => (
            <Link key={o.label} to="/forum" search={(was) => ({ ...was, section: SHOWCASE_CATEGORY, only: o.only })} activeOptions={{ exact: true, includeSearch: true }} aria-current={only === o.only ? "page" : undefined} className="pick px-1">{o.label}</Link>
          ))}
        </nav>
      )}
      <ThreadList key={JSON.stringify(search)} asked={search} first={first?.list ?? null} />
    </ForumShell>
  );
}

/** Looks for words in titles and posts, a moment after they stop typing. */
function Finder({ find, where, onFind }: { find: string; where?: string; onFind: (find: string) => void }) {
  const [text, setText] = useState(find);
  const tell = useRef(onFind);
  tell.current = onFind;
  useEffect(() => {
    if (text.trim() === find) return;
    const t = setTimeout(() => tell.current(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text, find]);
  return (
    <form role="search" className="relative min-w-0 flex-1" onSubmit={(e) => { e.preventDefault(); onFind(text.trim()); }}>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" enterKeyHint="search" maxLength={80} aria-label={where ? `Search ${where}` : "Search the forum"} placeholder="Search" value={text} onChange={(e) => setText(e.target.value)} className="h-11 pl-9 pr-10 [&::-webkit-search-cancel-button]:hidden" />
      {text && <button type="button" aria-label="Clear search" onClick={() => { setText(""); onFind(""); }} className="absolute right-0 top-0 flex h-11 w-10 cursor-pointer items-center justify-center text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>}
    </form>
  );
}

const Waiting = () => (
  <ul role="status" aria-label="Loading" className="prism-panel divide-y rounded-xl border">
    {Array.from({ length: 6 }, (_, i) => (
      <li key={i} className="flex animate-pulse gap-3 p-3.5 motion-reduce:animate-none"><span className="h-9 w-9 rounded-full bg-muted" /><span className="flex-1 space-y-2 py-1"><span className="block h-3.5 w-2/3 rounded bg-muted" /><span className="block h-3 w-1/3 rounded bg-muted" /></span></li>
    ))}
  </ul>
);

function ThreadList({ asked, first }: { asked: Asked; first: ForumThreadList | null }) {
  const viewer = useForumViewer();
  const fetchAsPlayer = useServerFn(listThreads);
  const fetchAsVisitor = useServerFn(readThreads);
  const setFlags = useServerFn(adminSetTopicFlags);
  const remove = useServerFn(adminDeleteForumTopic);
  const { isModOrAdmin } = useIsAdmin();
  const [threads, setThreads] = useState<ForumThread[] | null>(first?.threads ?? null);
  const [more, setMore] = useState(first?.more ?? false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [pins, setPins] = useState(false);
  const page = useRef(0);
  const query = useRef(listOf(asked));

  const load = useCallback(async (next: number) => {
    setBusy(true);
    setFailed(null);
    try {
      const res = await (viewer === "player" ? fetchAsPlayer : fetchAsVisitor)({ data: { page: next, ...query.current } });
      page.current = next;
      setMore(res.more);
      // A thread can move between pages while someone reads, so never list one twice.
      setThreads((old) => {
        const seen = new Set(next ? (old ?? []).map((t) => t.id) : []);
        return [...(next ? (old ?? []) : []), ...res.threads.filter((t) => !seen.has(t.id))];
      });
    } catch (e) {
      setFailed(errorText(e, "Couldn't load the forum."));
    } finally {
      setBusy(false);
    }
  }, [fetchAsPlayer, fetchAsVisitor, viewer]);
  // A visitor already has the first page when it came with the site.
  const ready = !!first && viewer !== "player";
  useEffect(() => { if (viewer && !ready) void load(0); }, [viewer, ready, load]);

  if (!threads) {
    return failed ? (
      <EmptyState art="offline" title="Couldn't load the forum" line={failed}>
        <Button variant="outline" onClick={() => void load(0)}>Try again</Button>
      </EmptyState>
    ) : <Waiting />;
  }
  const { section, find, only, sort } = asked, all = !section && !find;
  if (!threads.length) {
    return find ? <EmptyState art="nothing" title="Nothing found" line={`No thread has all of these words: ${find}`}>{section && <Button asChild variant="outline"><Link to="/forum" search={{ find }}>Search the whole forum</Link></Button>}</EmptyState>
      : only || sort === "open" ? <EmptyState art="nothing" title="None right now" line={only ? "Look under All, or show yours." : "Every thread here has an answer."} />
      : <EmptyState art="messages" {...EMPTY[section ?? "latest"]}>{section !== "updates" && <Button asChild><Link to="/forum/new" search={startIn(section)}>Start the first one</Link></Button>}</EmptyState>;
  }

  // In the latest of everything the pinned ones fold into one line, so what people say comes first.
  const folded = all && !sort ? threads.filter((t) => t.is_pinned) : [], list = folded.length ? threads.filter((t) => !t.is_pinned) : threads;
  const staff = (t: ForumThread) => isModOrAdmin && (
    <AdminMenu
      show
      quiet
      actions={[
        { label: t.is_pinned ? "Unpin" : "Pin", onClick: async () => { await setFlags({ data: { topicId: t.id, isPinned: !t.is_pinned } }); await load(0); } },
        { label: t.is_featured ? "Unfeature" : "Feature", onClick: async () => { await setFlags({ data: { topicId: t.id, isFeatured: !t.is_featured } }); await load(0); } },
        { label: "Delete thread", destructive: true, confirm: `Delete "${t.title}" and all replies?`, onClick: async () => { await remove({ data: { topicId: t.id } }); await load(0); } },
      ]}
    />
  );
  return (
    <section aria-label="Threads" className="space-y-3">
      {folded.length > 0 && (
        <div className="prism-panel overflow-hidden rounded-xl border">
          <button type="button" aria-expanded={pins} onClick={() => setPins(!pins)} className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-4 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            <Pin aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="flex-1">Pinned <span className="font-normal text-muted-foreground">{folded.length}</span></span>
            <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 text-muted-foreground transition ${pins ? "rotate-180" : ""}`} />
          </button>
          {pins && <ul className="divide-y border-t">{folded.map((t) => <ThreadRow key={t.id} t={t} topic staff={staff(t)} />)}</ul>}
        </div>
      )}
      <ul className="prism-panel divide-y overflow-hidden rounded-xl border">{list.map((t) => <ThreadRow key={t.id} t={t} topic={!section} staff={staff(t)} />)}</ul>
      {failed && <p role="alert" className="px-1 text-sm text-destructive">{failed}</p>}
      {more && <Button variant="outline" className="w-full" disabled={busy} onClick={() => void load(page.current + 1)}>{busy ? "Loading…" : "Show more"}</Button>}
    </section>
  );
}
