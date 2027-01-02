import { useQueryClient } from "@tanstack/react-query";
import { useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { claimScore } from "@/audio/focus";
import { flipSound, musicByItself, musicChosen, onSoundPrefs, saveSound, SOUND_DEFAULTS, soundPrefs, type SoundPrefs } from "@/audio/prefs";
import { SoundToggle } from "@/components/audio/SoundSettings";
import { Menu, MessageSquare } from "@/components/icons";
import { Shard } from "@/components/levels/Shards";
import { BackArrow } from "@/components/shell/PageBar";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { HeartButton } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { useStillPage } from "@/hooks/useStillPage";
import { beaten, bestLine, placesLine, type StageTop } from "@/lib/leaders";
import { getMyPlaces, getStageTops } from "@/lib/leaders.functions";
import { builtinPost, postKey, short } from "@/lib/post";
import { RAID_SHARDS } from "@/lib/shards";
import { recordCreationPlays } from "@/lib/player-email.functions";
import { like, openComments, openRating, openShare, usePost, useSocial } from "@/lib/social-store";
import type { QuestSound } from "@/quests/frame/page";
import { keepWin, myBadges, standing } from "@/quests/keep";
import { badgesHere, bringOldRaid, chestOf, levelsOf, levelsWon, questOf, rememberWon, sharingOf, savedAt, taleTold, type Level, type Quest } from "@/quests/quests";
import { realmWith } from "@/quests/realms";
import { countIt, recordsOf, syncRecords, type QuestRecord } from "@/quests/records";
import { giveSave, keeper, syncSaves } from "@/quests/saves";
import { chestOfWin, MOST_MOVES, setWaitingWin, waitingWins, type Win } from "@/quests/wins";

const PostStage = lazy(() => import("./PostStage"));
const StageLeadersSheet = lazy(() => import("@/components/leaders/StageLeadersSheet"));

/** What the quest's page may say. It only says it: what's true is checked here and on the server. */
interface Said {
  quest?: string;
  /** A sheet opened or closed. */
  open?: boolean;
  /** The first move of a new raid. Not said again for one that's carried on. */
  begun?: boolean;
  /** The level that began. */
  level?: Level;
  won?: { level: Level; moves: number[]; turns?: number; ms?: number | null };
  /** The game was kept on this device. */
  kept?: boolean;
  /** Try once more to keep the chest. */
  again?: boolean;
  /** Tapped "Go on with the story" after a win, or "Back to the map" in the pause menu. */
  on?: boolean;
  /** Goes on to the next stop of the castle. */
  next?: string;
  /** Tapped "See my page", "Sign in or join" or "Finish my account". */
  badge?: boolean;
  /** Tapped one of the two sound switches. */
  flip?: keyof SoundPrefs;
  /** Tapped Share after winning this level. */
  share?: Level;
  /** Tapped the heart or Comment at the end of a raid. */
  like?: boolean;
  talk?: boolean;
  /** Tapped this many prisms there. */
  rate?: number;
  /** Tapped "Stage leaderboard" on this level. */
  leaders?: Level;
  postStage?: Level;
}

/** Pages of their own, see src/quests/castle/page.ts. */
const IN_CASTLE = ["the-locked-hall", "the-courtyard", "the-doorkeepers", "the-throne-room", "the-roof"];

/** The app's sliders, against where they usually stand. */
function sound(): QuestSound {
  const { effects, music } = soundPrefs();
  return {
    effects: effects.on ? effects.volume / SOUND_DEFAULTS.effects.volume : 0,
    music: music.on ? music.volume / SOUND_DEFAULTS.music.volume : 0,
  };
}

/** Music switched off once, in any game, stays off here too, while the speaker still shows sound. Said once on each device. */
function sayMusicIsOff() {
  const { effects, music } = soundPrefs(), key = "pc:questMusicOff";
  if (!effects.on || music.on || !musicChosen()) return;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { return; }
  toast.message("Music is switched off", { description: "You can change it in the menu too.", duration: 12000, action: { label: "Turn it on", onClick: () => saveSound("music", { on: true }) } });
}

/** A quest fills the screen below its bar. The quest itself is a page in a frame, see src/quests/frame. */
export function QuestPlay({ quest }: { quest: Quest }) {
  const navigate = useNavigate();
  const [page, setPage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [sheet, setSheet] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const playingWindow = useRef<Window | null>(null);
  const win = useRef<Win | null>(null);
  const tell = (message: object) => frame.current?.contentWindow?.postMessage(message, window.location.origin);
  useStillPage(true);
  // What lies over the quest: the share box, the comments, or the ask to sign in. Its clock waits.
  const social = useSocial();
  const [ranks, setRanks] = useState<Level | null>(null);
  const [sharingStage, setSharingStage] = useState<Level | null>(null);
  const over = !!(sharingStage || ranks || social.sharing || social.sheet || social.join || social.rating);
  useEffect(() => tell({ hold: over }), [over]);
  const post = useMemo(() => builtinPost(quest), [quest]);
  const { liked, ...counts } = usePost(post);
  const latest = useRef(counts);
  latest.current = counts;
  useEffect(() => tell({ liked }), [liked]);
  const tapped = social.rating?.prisms;
  useEffect(() => { if (tapped) tell({ rated: tapped }); }, [tapped]);
  // A notice about an answer leads here.
  const { hash } = useLocation();
  useEffect(() => { if (hash === "comments") openComments(post); }, [hash, post]);
  useBackCloses(sheet, () => { setSheet(false); tell({ close: true }); });

  /** The level and its music fade before the next page comes. */
  const here = useRef(true), leaving = useRef(false);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const leave = (go: () => void) => {
    if (leaving.current) return;
    leaving.current = true;
    tell({ sound: { effects: 0, music: 0 }, leaving: true });
    setTimeout(() => {
      if (!here.current) return;
      go();
      // Going back may lead to this same level. Then it opens again instead of staying dark.
      setTimeout(() => { if (here.current) { leaving.current = false; setTries((n) => n + 1); } }, 1500);
    }, frame.current ? 450 : 0);
  };
  const router = useRouter(), canGoBack = useCanGoBack();
  const goBack = () => leave(() => (canGoBack ? router.history.back() : void navigate({ to: "/lobby" })));

  const user = useRef<string | null>(null);
  const showRecords = () => tell({ records: recordsOf(quest.id, user.current) });
  /** Everyone's records here, by level. Null while the leaderboard doesn't show. */
  const tops = useRef<Partial<Record<Level, StageTop>> | null>(null);
  const readTops = () => getStageTops({ data: { quest: quest.id } }).then((all) => {
    tops.current = all && Object.fromEntries(all.map((t) => [t.level, t]));
    if (here.current) tell({ tops: tops.current });
  }).catch(() => { /* the level goes on without them */ });
  const queries = useQueryClient();

  useEffect(() => {
    let alive = true, opened = false;
    setFailed(false);
    void readTops();
    const releaseScore = claimScore();
    musicByItself(true); // the quest brings its own, unless music or sound is switched off
    (async () => {
      bringOldRaid(quest.id);
      // Which chests someone has is nice to know, not worth waiting long for.
      const [questPage, badges, who] = await Promise.all([
        IN_CASTLE.includes(quest.id) ? import("@/quests/castle/page").then((m) => m.castlePage) : import("@/quests/frame/page").then((m) => m.questPage),
        Promise.race([myBadges().catch(badgesHere), new Promise<string[]>((r) => setTimeout(() => r(badgesHere()), 1500))]),
        keeper().catch(() => null),
        // A game begun on another device goes on here. Once the quest is open nothing may replace its game.
        Promise.race([syncSaves(() => alive && !opened).catch(() => {}), new Promise((r) => setTimeout(r, 6000))]),
      ]);
      opened = true;
      user.current = who;
      const waiting = waitingWins().map((w) => chestOfWin(w).id);
      const html = questPage({
        quest: quest.id,
        name: quest.name,
        save: savedAt(quest.id),
        sound: sound(),
        calm: !animationsOn(),
        won: levelsWon(quest.id, [...badges, ...waiting]),
        tale: taleTold(quest, [...badges, ...waiting]),
        levels: levelsOf(quest.id),
        records: recordsOf(quest.id, who),
        chests: Object.fromEntries(levelsOf(quest.id).map((l) => [l, chestOf(quest.id, l).picture])),
      });
      if (alive) setPage(html);
      if (alive) sayMusicIsOff();
      await syncRecords().catch(() => { /* they wait here */ });
      if (alive) showRecords();
    })().catch(() => { if (alive) setFailed(true); });
    const off = onSoundPrefs(() => tell({ sound: sound() }));
    return () => { alive = false; off(); playingWindow.current?.postMessage({ dispose: true }, window.location.origin); playingWindow.current = null; musicByItself(false); releaseScore(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.id, tries]);

  // The account gets the game a few seconds after a move, and when somebody leaves. Coming back to a
  // quest that was played on elsewhere meanwhile opens it again where it is now.
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    let alive = true;
    const send = () => { clearTimeout(later.current); later.current = undefined; void giveSave(quest.id, true); };
    const look = () => {
      if (document.hidden) return send();
      syncSaves(() => alive && !document.hidden).then((taken) => { if (alive && taken.includes(quest.id)) setTries((n) => n + 1); }).catch(() => { /* goes on here */ });
    };
    document.addEventListener("visibilitychange", look);
    return () => { alive = false; document.removeEventListener("visibilitychange", look); send(); };
  }, [quest.id]);

  useEffect(() => {
    let alive = true;
    const prize = (state: string, level: Level) => { if (alive) tell({ prize: { state, level } }); };

    /** Keeps the chest if there's an account to keep it on. The win stays on this device until then. */
    async function keepIt(w: Win, stored: boolean): Promise<boolean> {
      try {
        const now = await standing();
        if (now !== "ready") { prize(stored ? now : "blocked", w.level); return false; }
        const kept = await keepWin(w);
        prize(kept, w.level);
        const inside = RAID_SHARDS.find((r) => r.badge === chestOf(w.quest, w.level).id)?.shards;
        if (alive && kept === "kept" && inside) toast.message(<><Shard className="mr-1.5" />{inside} shards were inside</>, { description: "They're for the Wizard. He makes chess pieces from your words." });
        return kept !== "refused";
      } catch {
        prize("failed", w.level);
        return false;
      }
    }

    const hear = (e: MessageEvent<Said>) => {
      if (!e.source || e.source !== frame.current?.contentWindow || e.data?.quest !== quest.id) return;
      const { open, begun, won, next, again, on, badge, flip, kept, level, share, like: heart, talk, rate, leaders, postStage } = e.data;
      if (typeof open === "boolean") setSheet(open);
      if (kept) later.current ??= setTimeout(() => { later.current = undefined; void giveSave(quest.id); }, 4000);
      const count = (l: Level, more: Partial<QuestRecord>) => { countIt(quest.id, l, more); showRecords(); void syncRecords().then(showRecords, () => { /* it waits here */ }); };
      if (begun && level && levelsOf(quest.id).includes(level)) count(level, { tries: 1 });
      if (begun) recordCreationPlays({ data: { pieceDefIds: [], gameId: null, builtinId: quest.id } }).catch(() => { /* best effort */ });
      if (flip === "effects" || flip === "music") flipSound(flip);
      if (share && levelsOf(quest.id).includes(share)) openShare(sharingOf(quest, share));
      if (heart) void like(post, latest.current);
      if (talk) openComments(post);
      if (rate && [1, 2, 3, 4, 5].includes(rate)) void openRating(post, rate);
      if (leaders && levelsOf(quest.id).includes(leaders)) setRanks(leaders);
      if (postStage && levelsOf(quest.id).includes(postStage)) setSharingStage(postStage);
      if (badge) void navigate({ to: "/badge" });
      if (next && questOf(next) && realmWith(next)) leave(() => void navigate({ to: "/quests/$id", params: { id: next } }));
      const realm = on && realmWith(quest.id);
      if (realm) leave(() => void navigate({ to: "/realms/$id", params: { id: realm.id } }));
      if (won && levelsOf(quest.id).includes(won.level) && Array.isArray(won.moves)) {
        rememberWon(quest.id, won.level);
        const good = (n?: number | null) => (Number.isInteger(n) && n! > 0 ? n! : null);
        const now = { turns: good(won.turns), ms: good(won.ms) };
        const beat = { now: bestLine(now), said: beaten(recordsOf(quest.id, user.current)[won.level], now) };
        tell({ beat });
        count(won.level, { wins: 1, ...now });
        win.current = { quest: quest.id, level: won.level, moves: won.moves, ms: now.ms };
        const mine = win.current;
        if (won.moves.length > MOST_MOVES) return prize("refused", won.level);
        // The place comes once the server has gone over the win, so it can't change a moment later.
        void keepIt(mine, setWaitingWin(mine)).then(async (kept) => {
          if (!kept) return;
          if (alive && win.current === mine) tell({ beat: { ...beat, canPost: true } });
          void queries.invalidateQueries({ queryKey: ["leaders"] });
          const [places] = await Promise.all([getMyPlaces({ data: { quest: quest.id, level: won.level } }), readTops()]);
          const place = places && placesLine(places);
          if (alive && win.current === mine && place) tell({ beat: { ...beat, place, canPost: true } });
        }).catch(() => { /* their own record shows all the same */ });
      }
      if (again && win.current) void keepIt(win.current, true);
    };
    window.addEventListener("message", hear);
    return () => { alive = false; window.removeEventListener("message", hear); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quest.id]);

  return (
    <div className="flex h-dvh flex-col text-foreground">
      {/* The quest brings its own name and buttons, so this holds only what's the app's. */}
      <header className="shrink-0 border-b border-foreground/10 bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-11 max-w-[640px] items-center justify-between pl-1 pr-1">
          <BackArrow onClick={goBack} />
          <h1 className="sr-only">{quest.name}</h1>
          <div data-social={postKey(post)} className="flex items-center">
            <HeartButton post={post} />
            <Button variant="ghost" size="icon" className="w-auto min-w-11 gap-1.5 px-1.5 text-sm tabular-nums" onClick={() => openComments(post)}
              aria-label={`Comments on ${quest.name}${counts.comments ? `, ${counts.comments} so far` : ""}`}>
              <MessageSquare aria-hidden /> {counts.comments > 0 && short(counts.comments)}
            </Button>
            <ShareGameButton {...sharingOf(quest)} size="icon" variant="ghost" iconOnly />
            <SoundToggle />
            {/* Here and not in the frame, so it's in the same place on every screen of every level. */}
            <Button variant="ghost" className="h-11 gap-1.5 px-2 text-sm font-semibold" disabled={!page} aria-haspopup="dialog" onClick={() => { frame.current?.focus(); tell({ menu: true }); }}>
              <Menu aria-hidden /> Menu
            </Button>
          </div>
        </div>
      </header>
      {page ? (
        <iframe
          key={`${quest.id}:${tries}`}
          ref={frame}
          title={quest.name}
          srcDoc={page}
          onLoad={() => { playingWindow.current = frame.current?.contentWindow ?? null; tell({ hold: over, liked, tops: tops.current }); }}
          allow="autoplay"
          className="block w-full min-h-0 flex-1 border-0 bg-black"
        />
      ) : failed ? (
        <EmptyState art="offline" title="The quest didn't load" line="Check your connection and try again.">
          <Button onClick={() => setTries((n) => n + 1)}>Try again</Button>
        </EmptyState>
      ) : (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">Opening {quest.name}…</p>
      )}
      {sharingStage && <Suspense><PostStage quest={quest} level={sharingStage} onClose={() => setSharingStage(null)} /></Suspense>}
      {ranks && <Suspense><StageLeadersSheet quest={quest.id} level={ranks} onClose={() => setRanks(null)} /></Suspense>}
    </div>
  );
}
