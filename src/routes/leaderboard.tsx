import { createFileRoute, Link } from "@tanstack/react-router";
import { Count, LeaderList, Plays } from "@/components/leaders/LeaderList";
import { QuestLeaders } from "@/components/leaders/QuestLeaders";
import { useLeaders } from "@/components/leaders/useLeaders";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BOARD_NAMES, BOARDS, type BoardId, type Leader } from "@/lib/leaders";
import { canonical, DEFAULT_SHARE_IMAGE, shareMeta } from "@/lib/share";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    links: canonical("/leaderboard"),
    meta: shareMeta({
      title: "Leaderboard | Prism Chess",
      description: "The top players and game makers on Prism Chess, by points and by plays.",
      path: "/leaderboard", image: DEFAULT_SHARE_IMAGE, imageAlt: "Prism Chess",
    }),
  }),
  validateSearch: (s: Record<string, unknown>): { show?: BoardId } => { const show = BOARDS.find((b) => b === s["show"]); return show ? { show } : {}; },
  component: LeaderboardPage,
});

const NOTE = "px-1 text-sm text-muted-foreground";

function Board({ id, rows }: { id: BoardId; rows: Leader[] }) {
  if (id === "quests") return <QuestLeaders rows={rows} />;
  if (id === "makers") return (
    <div className="space-y-3">
      <Plays rows={rows} />
      <p className={NOTE}>Plays of all the games a player shared. You&rsquo;re on it from 10 plays, and likes decide a tie. <Link to="/create" className="underline hover:text-foreground">Make a game</Link></p>
    </div>
  );
  return (
    <div className="space-y-3">
      <LeaderList rows={rows} score={(l) => <Count n={l.score} one="point" many="points" />} />
      <p className={NOTE}>You get points for playing, making things, and when others play what you made. <Link to="/points" search={{ show: "points" }} className="underline hover:text-foreground">How points work</Link></p>
    </div>
  );
}

function LeaderboardPage() {
  const { show } = Route.useSearch(), navigate = Route.useNavigate();
  const { data, isError, refetch } = useLeaders();
  const open = data ? BOARDS.filter((b) => data.boards[b]) : [], at = open.find((b) => b === show) ?? open[0];
  const counts = data && [data.online && `${data.online.toLocaleString("en-US")} online now`, data.players && `${data.players.toLocaleString("en-US")} players`].filter(Boolean).join(" · ");
  return (
    <AppShell title="Leaderboard" back="/more">
      {counts && <p className="mb-3 px-1 text-sm font-medium tabular-nums">{counts}</p>}
      {data?.off && <p className="prism-panel mb-4 rounded-xl border p-3 text-sm">You&rsquo;re not on the leaderboards, because your stats are hidden. <Link to="/profile" className="font-semibold text-primary">Change it in your profile</Link></p>}
      {isError ? (
        <EmptyState art="offline" title="The leaderboard didn't load" line="Check your connection and try again."><Button onClick={() => void refetch()}>Try again</Button></EmptyState>
      ) : !data ? (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
      ) : !at ? (
        <EmptyState art="nothing" title="Nobody is here yet" line="It fills up as people play." />
      ) : (
        <Tabs value={at} onValueChange={(v) => void navigate({ search: { show: BOARDS.find((b) => b === v) }, replace: true })}>
          {open.length > 1 && <TabsList>{open.map((b) => <TabsTrigger key={b} value={b}>{BOARD_NAMES[b]}</TabsTrigger>)}</TabsList>}
          {open.map((b) => <TabsContent key={b} value={b}><Board id={b} rows={data.boards[b]!} /></TabsContent>)}
        </Tabs>
      )}
    </AppShell>
  );
}
