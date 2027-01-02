import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronRight, Pencil, Plus, X } from "@/components/icons";
import { GameCover } from "@/components/GameCover";
import { menuPicture, pictureOf } from "@/components/menuPicture";
import { Button } from "@/components/ui/button";
import type { SavedGame } from "@/game/library";
import { nameOf, opponentOf, type Match } from "@/lib/home";
import { startOf } from "@/lib/playable";
import { coversOf } from "@/lib/post.functions";
import { coverUrl, myPrivateGames, type PrivateGame } from "@/lib/private-games";
import type { RecentGame } from "@/lib/recent-games";
import { gamesOff, loadGamesOff, madeGames, playedGames, saveGamesOff, withGame, type Made, type Played } from "@/lib/your-games";
import type { MyGame } from "./MadeByYou";
import { Row } from "./Section";
import { useQuestProgress } from "@/quests/progress";
import { playedRealms, type Realm } from "@/quests/realms";

/** The covers of the shared games among these, by their id. */
function useCovers(games: RecentGame[]) {
  const [covers, setCovers] = useState<Record<string, string>>({});
  const ids = games.flatMap((g) => (g.id.startsWith("published:") ? [g.id.slice(10)] : [])).join();
  useEffect(() => {
    if (!ids) return;
    let alive = true;
    coversOf({ data: { ids: ids.split(",") } }).then((c) => { if (alive) setCovers(c); }).catch(() => { /* the plain board does */ });
    return () => { alive = false; };
  }, [ids]);
  return (id: string) => (id.startsWith("builtin:") ? menuPicture(id.slice(8)) : covers[id.slice(10)]);
}

/** Games with a page of their own that only this player can see. */
function usePrivateGames(signedIn: boolean) {
  const [games, setGames] = useState<(PrivateGame & { src?: string })[]>([]);
  const [known, setKnown] = useState(!signedIn);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const urls: string[] = [];
    (async () => {
      const mine = await myPrivateGames();
      if (!alive) return;
      setKnown(true);
      if (mine.length === 0) return;
      setGames(mine);
      for (const g of mine) {
        const src = await coverUrl(g).catch(() => null); // the plain cover does
        if (!src) continue;
        if (!alive) return URL.revokeObjectURL(src);
        urls.push(src);
        setGames((all) => all.map((x) => (x.id === g.id ? { ...x, src } : x)));
      }
    })().catch(() => { if (alive) setKnown(true); /* the rest of the page stands without them */ });
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [signedIn]);
  return { games, known };
}

/** Holds the place, so nothing jumps under a thumb when the games arrive. */
export const GamesPlace = () => <div role="status" aria-label="Loading your games" className="prism-panel h-60 animate-pulse rounded-xl border motion-reduce:animate-none" />;

type Tab = "recent" | "made";

/** What a player plays and what they made, with a pencil to take games off it. Taking one off hides it here only. */
export function YourGames({ matches, recent, made, drafts, signedIn }: {
  matches: Match[]; recent: RecentGame[]; /** The games they shared. */ made: MyGame[]; drafts: SavedGame[]; signedIn: boolean;
}) {
  const [off, setOff] = useState<string[]>(gamesOff);
  const [picked, setPicked] = useState<Tab | null>(null);
  const [editing, setEditing] = useState(false);
  const { games: own, known } = usePrivateGames(signedIn);
  const progress = useQuestProgress();
  const realms = playedRealms(progress);
  const realmsShown = realms.filter((r) => !off.includes(`realm:${r.id}`)), realmsHidden = realms.filter((r) => off.includes(`realm:${r.id}`));
  const played = playedGames(matches, recent, off), mine = madeGames(made, drafts, off);
  const ownShown = own.filter((g) => !off.includes(`own:${g.id}`)), ownHidden = own.filter((g) => off.includes(`own:${g.id}`));
  const coverOf = useCovers([...played.shown, ...(editing ? played.hidden : [])].flatMap((p) => (p.kind === "again" ? [p.game] : [])).slice(0, 12));
  // What the account knows counts. Until then it's what this device remembers.
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    loadGamesOff().then((list) => { if (alive && list) setOff(list); }).catch(() => { /* the device's list does */ });
    return () => { alive = false; };
  }, [signedIn]);

  const recentCount = played.shown.length + realmsShown.length;
  const madeCount = mine.shown.length + ownShown.length, all = played.shown.length + played.hidden.length + mine.shown.length + mine.hidden.length + own.length + realms.length;
  if (!known) return <GamesPlace />;
  if (all === 0) return null;
  const tab = picked ?? (recentCount || !madeCount ? "recent" : "made");
  const put = (key: string, show: boolean) => {
    const before = off, now = withGame(off, key, show);
    setOff(now);
    saveGamesOff(now).catch((e: Error) => { setOff(before); toast.error(e.message); });
  };
  const count = tab === "recent" ? recentCount : madeCount;
  const alone = count === 1 && !editing;
  const edit = (key: string, name: string, hidden = false, stays = false): Edit | undefined => (editing ? { name, hidden, stays, onPut: () => put(key, hidden) } : undefined);

  const playedTile = (p: Played, hidden = false) => {
    if (p.kind === "again") return <Again key={p.key} game={p.game} src={coverOf(p.game.id)} alone={alone} edit={edit(p.key, p.game.name, hidden)} />;
    const { m, line, mine: myMove } = p.going, who = nameOf(opponentOf(m));
    return (
      <Box key={p.key} alone={alone} edge={myMove} edit={edit(p.key, m.design_name, hidden, myMove)} link={{ to: "/multiplayer/$matchId", params: { matchId: m.id } }}>
        <Tile name={m.design_name} src={pictureOf(m.picture)} alone={alone} who={who ? `vs ${who}` : m.status === "open" ? "Tap to send the link" : "vs a guest"}>
          <span className="text-sm font-semibold">{line}</span>
        </Tile>
      </Box>
    );
  };
  const madeTile = (g: Made, hidden = false) => {
    const shared = g.kind === "shared", { name } = g.game;
    return (
      <Box key={g.key} alone={alone} edit={edit(g.key, name, hidden)}>
        <Tile name={name} src={shared ? g.game.cover_url ?? undefined : undefined} who={shared ? "Shared with everyone" : "Only on this device"} alone={alone}>
          {!editing && (
            <span className="flex max-w-56 gap-2">
              <Button asChild size="sm" variant="secondary" className="min-h-11 flex-1"><Link {...startOf(shared ? `published:${g.game.slug}` : `saved:${g.game.id}`)} aria-label={`Play ${name}`}>Play</Link></Button>
              {shared && <Button asChild size="sm" variant="outline" className="min-h-11 flex-1"><Link to="/g/$slug" params={{ slug: g.game.slug }} aria-label={`View ${name}`}>View</Link></Button>}
            </span>
          )}
        </Tile>
      </Box>
    );
  };
  const ownTile = (g: (typeof own)[number], hidden = false) => (
    <Box key={g.id} alone={alone} edit={edit(`own:${g.id}`, g.name, hidden)} link={{ to: "/own/$id", params: { id: g.id } }} label={`Play ${g.name}`}>
      <Tile name={g.name} src={g.src} who="Only you can see this" alone={alone}><span className="text-sm font-semibold">Play</span></Tile>
    </Box>
  );
  const realmTile = (r: Realm, hidden = false) => (
    <Box key={r.id} alone={alone} edit={edit(`realm:${r.id}`, r.name, hidden)} link={{ to: "/realms/$id", params: { id: r.id } }} label={`Continue ${r.name}`}>
      <Tile name={r.name} src={r.title} who="Your chess adventure" alone={alone}><span className="text-sm font-semibold">Continue the story</span></Tile>
    </Box>
  );

  const title = "title-section inline-flex min-h-11 items-center gap-0.5";
  return (
    <section className="space-y-2" aria-labelledby="your-games">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
        <div className="flex items-center">
          <h2 id="your-games" className="title-section">
            {signedIn ? <Link to="/multiplayer" className={title}>Your games <ChevronRight className="h-4 w-4 text-primary" aria-hidden /></Link> : <span className={title}>Your games</span>}
          </h2>
          {!editing && (
            <button type="button" aria-label="Edit your games" onClick={() => setEditing(true)} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Pencil className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
        <div role="group" aria-label="Which of your games to show" className="flex gap-1">
          <button type="button" className="pick px-2.5" aria-pressed={tab === "recent"} onClick={() => setPicked("recent")}>Recent</button>
          <button type="button" className="pick px-2.5" aria-pressed={tab === "made"} onClick={() => setPicked("made")}>Made by you</button>
        </div>
      </div>
      {editing && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 py-1 pl-3 pr-1">
          <p className="min-w-0 text-sm">Pick what shows here. Nothing gets deleted.</p>
          <Button size="sm" className="min-h-11 shrink-0" onClick={() => setEditing(false)}>Done</Button>
        </div>
      )}
      {count === 0 && !(editing && (tab === "recent" ? played.hidden.length + realmsHidden.length : mine.hidden.length + ownHidden.length)) ? (
        <div className="prism-panel flex items-center gap-3 rounded-xl border p-4">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            {tab === "recent" ? (played.hidden.length + realmsHidden.length ? "You took everything off. Tap the pencil to put games back." : "Games you play show up here.")
              : mine.hidden.length + ownHidden.length ? "You took everything off. Tap the pencil to put games back." : "You haven't made a game yet."}
          </p>
          {tab === "recent" ? <Button asChild variant="outline"><Link to="/lobby">Play</Link></Button> : <Button asChild variant="outline"><Link to="/create">Make a game</Link></Button>}
        </div>
      ) : (
        <Row key={tab} wide={alone ? undefined : "lg:grid-cols-6"}>
          {tab === "recent" ? (
            <>{played.shown.map((p) => playedTile(p))}{realmsShown.map((r) => realmTile(r))}{editing && <>{played.hidden.map((p) => playedTile(p, true))}{realmsHidden.map((r) => realmTile(r, true))}</>}</>
          ) : (
            <>
              {ownShown.map((g) => ownTile(g))}{mine.shown.map((g) => madeTile(g))}
              {editing && <>{ownHidden.map((g) => ownTile(g, true))}{mine.hidden.map((g) => madeTile(g, true))}</>}
            </>
          )}
        </Row>
      )}
    </section>
  );
}

interface Edit { name: string; hidden: boolean; /** It waits on the player, so it can't go. */ stays: boolean; onPut: () => void }

/** The card of one game. While editing it leads nowhere, and its button takes it off or puts it back. */
function Box({ alone, edge, edit, link, label, children }: {
  alone: boolean; edge?: boolean; edit?: Edit | undefined; link?: { to: string; params: Record<string, string> }; label?: string; children: ReactNode;
}) {
  const look = `${TILE(alone)} ${edge ? "prism-edge" : ""}`;
  if (edit) {
    return (
      <div className={`${look} relative`}>
        <div className={`flex flex-1 flex-col ${edit.hidden ? "opacity-45" : ""}`}>{children}</div>
        {edit.stays ? <p className="px-3 pb-3 text-xs text-muted-foreground">Stays while it&rsquo;s your turn</p> : (
          <div className="px-3 pb-3">
            <Button size="sm" variant={edit.hidden ? "secondary" : "outline"} className="min-h-11 w-full" onClick={edit.onPut} aria-label={`${edit.hidden ? "Put back" : "Take off"} ${edit.name}`}>
              {edit.hidden ? <><Plus aria-hidden /> Put back</> : <><X aria-hidden /> Take off</>}
            </Button>
          </div>
        )}
      </div>
    );
  }
  return link
    ? <Link to={link.to as never} params={link.params as never} aria-label={label} className={`${look} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}>{children}</Link>
    : <div className={look}>{children}</div>;
}

const TILE = (alone: boolean) =>
  `prism-panel flex shrink-0 snap-start overflow-hidden rounded-xl border transition hover:border-foreground/40 ${alone ? "w-full" : "w-44 flex-col"}`;

function Tile({ name, src, who, alone, children }: { name: string; src?: string; who: string; alone: boolean; children: React.ReactNode }) {
  return (
    <>
      <GameCover name={name} id={name} src={src} className={alone ? "aspect-[3/2] w-2/5 max-w-56 shrink-0" : "aspect-[3/2] w-full"} />
      <span className={`flex min-w-0 flex-1 flex-col gap-1 p-3 ${alone ? "justify-center" : "justify-between"}`}>
        <span className="truncate text-xs text-muted-foreground">{who}</span>
        {children}
      </span>
    </>
  );
}

function Again({ game, src, alone, edit }: { game: RecentGame; src?: string; alone: boolean; edit?: Edit | undefined }) {
  return (
    <Box alone={alone} edit={edit}>
      <Tile name={game.name} src={src} who={game.both ? "Both sides here" : "vs the computer"} alone={alone}>
        {!edit && (
          <Button asChild size="sm" variant="secondary" className="min-h-11 w-full max-w-48">
            <Link {...startOf(game.id)} aria-label={`Play ${game.name} again`}>Play again</Link>
          </Button>
        )}
      </Tile>
    </Box>
  );
}
