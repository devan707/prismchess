import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { musicByItself, onSoundPrefs, SOUND_DEFAULTS, soundPrefs, toggleSound } from "@/audio/prefs";
import { SoundToggle } from "@/components/audio/SoundSettings";
import { MessageSquare } from "@/components/icons";
import { Shard } from "@/components/levels/Shards";
import { BackArrow } from "@/components/shell/PageBar";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { HeartButton } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { useStillPage } from "@/hooks/useStillPage";
import { builtinPost, postKey, short } from "@/lib/post";
import { RAID_SHARDS } from "@/lib/shards";
import { recordCreationPlays } from "@/lib/player-email.functions";
import { like, openComments, openRating, openShare, usePost, useSocial } from "@/lib/social-store";
import type { QuestSound } from "@/quests/frame/page";
import { keepWin, myBadges, standing } from "@/quests/keep";
import { badgesHere, bringOldRaid, chestOf, levelsOf, levelsWon, questOf, rememberWon, sharingOf, savedAt, taleTold, type Level, type Quest } from "@/quests/quests";
import { realmWith } from "@/quests/realms";
import { chestOfWin, MOST_MOVES, setWaitingWin, waitingWins, type Win } from "@/quests/wins";

/** What the quest's page may say. It only says it: what's true is checked here and on the server. */
interface Said {
  quest?: string;
  /** A sheet opened or closed. */
  open?: boolean;
  /** The first move of a new raid. Not said again for one that's carried on. */
  begun?: boolean;
  won?: { level: Level; moves: number[] };
  /** Try once more to keep the chest. */
  again?: boolean;
  /** Tapped "Go on with the story" after a win. */
  on?: boolean;
  /** Goes on to the next stop of the castle. */
  next?: string;
  /** Tapped "See my page", "Sign in or join" or "Finish my account". */
  badge?: boolean;
  /** Tapped the sound switch. */
  sound?: boolean;
  /** Tapped Share after winning this level. */
  share?: Level;
  /** Tapped the heart or Comment at the end of a raid. */
  like?: boolean;
  talk?: boolean;
  /** Tapped this many prisms there. */
  rate?: number;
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

/** A quest fills the screen below its bar. The quest itself is a page in a frame, see src/quests/frame. */
export function QuestPlay({ quest }: { quest: Quest }) {
  const navigate = useNavigate();
  const [page, setPage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [sheet, setSheet] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const win = useRef<Win | null>(null);
  const tell = (message: object) => frame.current?.contentWindow?.postMessage(message, window.location.origin);
  useStillPage(true);
  // What lies over the quest: the share box, the comments, or the ask to sign in. Its clock waits.
  const social = useSocial();
  const over = !!(social.sharing || social.sheet || social.join || social.rating);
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

  useEffect(() => {
    let alive = true;
    setFailed(false);
    musicByItself(true); // the quest brings its own, unless music or sound is switched off
    (async () => {
      bringOldRaid(quest.id);
      // Which chests someone has is nice to know, not worth waiting long for.
      const [questPage, badges] = await Promise.all([
        IN_CASTLE.includes(quest.id) ? import("@/quests/castle/page").then((m) => m.castlePage) : import("@/quests/frame/page").then((m) => m.questPage),
        Promise.race([myBadges().catch(badgesHere), new Promise<string[]>((r) => setTimeout(() => r(badgesHere()), 1500))]),
      ]);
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
        chests: Object.fromEntries(levelsOf(quest.id).map((l) => [l, chestOf(quest.id, l).picture])),
      });
      if (alive) setPage(html);
    })().catch(() => { if (alive) setFailed(true); });
    const off = onSoundPrefs(() => tell({ sound: sound() }));
    return () => { alive = false; off(); musicByItself(false); };
  }, [quest.id, tries]);

  useEffect(() => {
    let alive = true;
    const prize = (state: string, level: Level) => { if (alive) tell({ prize: { state, level } }); };

    /** Keeps the chest if there's an account to keep it on. The win stays on this device until then. */
    async function keepIt(w: Win, stored: boolean) {
      try {
        const now = await standing();
        if (now !== "ready") return prize(stored ? now : "blocked", w.level);
        const kept = await keepWin(w);
        prize(kept, w.level);
        const inside = RAID_SHARDS.find((r) => r.badge === chestOf(w.quest, w.level).id)?.shards;
        if (alive && kept === "kept" && inside) toast.message(<><Shard className="mr-1.5" />{inside} shards were inside</>, { description: "They're for the Wizard. He makes chess pieces from your words." });
      } catch {
        prize("failed", w.level);
      }
    }

    const hear = (e: MessageEvent<Said>) => {
      if (!e.source || e.source !== frame.current?.contentWindow || e.data?.quest !== quest.id) return;
      const { open, begun, won, next, again, on, badge, sound: flip, share, like: heart, talk, rate } = e.data;
      if (typeof open === "boolean") setSheet(open);
      if (begun) recordCreationPlays({ data: { pieceDefIds: [], gameId: null, builtinId: quest.id } }).catch(() => { /* best effort */ });
      if (flip) toggleSound();
      if (share && levelsOf(quest.id).includes(share)) openShare(sharingOf(quest, share));
      if (heart) void like(post, latest.current);
      if (talk) openComments(post);
      if (rate && [1, 2, 3, 4, 5].includes(rate)) void openRating(post, rate);
      if (badge) void navigate({ to: "/badge" });
      if (next && questOf(next) && realmWith(next)) void navigate({ to: "/quests/$id", params: { id: next } });
      const realm = on && realmWith(quest.id);
      if (realm) void navigate({ to: "/realms/$id", params: { id: realm.id } });
      if (won && levelsOf(quest.id).includes(won.level) && Array.isArray(won.moves)) {
        rememberWon(quest.id, won.level);
        win.current = { quest: quest.id, level: won.level, moves: won.moves };
        if (won.moves.length > MOST_MOVES) return prize("refused", won.level);
        void keepIt(win.current, setWaitingWin(win.current));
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
          <BackArrow to="/lobby" />
          <h1 className="sr-only">{quest.name}</h1>
          <div data-social={postKey(post)} className="flex items-center">
            <HeartButton post={post} />
            <Button variant="ghost" size="icon" className="w-auto min-w-11 gap-1.5 px-1.5 text-sm tabular-nums" onClick={() => openComments(post)}
              aria-label={`Comments on ${quest.name}${counts.comments ? `, ${counts.comments} so far` : ""}`}>
              <MessageSquare aria-hidden /> {counts.comments > 0 && short(counts.comments)}
            </Button>
            <ShareGameButton {...sharingOf(quest)} size="icon" variant="ghost" iconOnly />
            <SoundToggle />
          </div>
        </div>
      </header>
      {page ? (
        <iframe
          ref={frame}
          title={quest.name}
          srcDoc={page}
          onLoad={() => tell({ hold: over, liked })}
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
    </div>
  );
}
