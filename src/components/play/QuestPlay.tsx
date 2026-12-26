import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { musicByItself, onSoundPrefs, SOUND_DEFAULTS, soundPrefs, toggleSound } from "@/audio/prefs";
import { SoundToggle } from "@/components/audio/SoundSettings";
import { BackArrow } from "@/components/shell/PageBar";
import { ShareGameButton } from "@/components/social/ShareGameButton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { animationsOn } from "@/fx/prefs";
import { useBackCloses } from "@/hooks/useBackCloses";
import { useStillPage } from "@/hooks/useStillPage";
import { openShare, useSocial } from "@/lib/social-store";
import type { QuestSound } from "@/quests/frame/page";
import { keepWin, myBadges, standing } from "@/quests/keep";
import { bringOldRaid, chestOf, LEVELS, levelsWon, sharingOf, savedAt, type Level, type Quest } from "@/quests/quests";
import { chestOfWin, MOST_MOVES, setWaitingWin, waitingWins, type Win } from "@/quests/wins";

/** What the quest's page may say. It only says it: what's true is checked here and on the server. */
interface Said {
  quest?: string;
  /** A sheet opened or closed. */
  open?: boolean;
  won?: { level: Level; moves: number[] };
  /** Try once more to keep the chest. */
  again?: boolean;
  /** Tapped "See my page", "Sign in or join" or "Finish my account". */
  badge?: boolean;
  /** Tapped the sound switch. */
  sound?: boolean;
  /** Tapped Share after winning this level. */
  share?: Level;
}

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
  const [glow, setGlow] = useState("blue");
  const [tries, setTries] = useState(0);
  const [sheet, setSheet] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const win = useRef<Win | null>(null);
  const tell = (message: object) => frame.current?.contentWindow?.postMessage(message, window.location.origin);
  useStillPage(true);
  // The share box lies over the quest, so its clock waits.
  const sharing = !!useSocial().sharing;
  useEffect(() => tell({ hold: sharing }), [sharing]);
  useBackCloses(sheet, () => { setSheet(false); tell({ close: true }); });

  useEffect(() => {
    let alive = true;
    setFailed(false);
    musicByItself(true); // the quest brings its own, unless music or sound is switched off
    (async () => {
      bringOldRaid(quest.id);
      // Which chests someone has is nice to know, not worth waiting long for.
      const [{ questPage }, badges] = await Promise.all([
        import("@/quests/frame/page"),
        Promise.race([myBadges().catch(() => []), new Promise<string[]>((r) => setTimeout(r, 1500, []))]),
      ]);
      const waiting = waitingWins().map((w) => chestOfWin(w).id);
      const html = questPage({
        quest: quest.id,
        save: savedAt(quest.id),
        sound: sound(),
        calm: !animationsOn(),
        won: levelsWon(quest.id, [...badges, ...waiting]),
        chests: Object.fromEntries(LEVELS.map((l) => [l, chestOf(quest.id, l).picture])),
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
        prize(await keepWin(w), w.level);
      } catch {
        prize("failed", w.level);
      }
    }

    const hear = (e: MessageEvent<Said>) => {
      if (!e.source || e.source !== frame.current?.contentWindow || e.data?.quest !== quest.id) return;
      const { open, won, again, badge, sound: flip, share } = e.data;
      if (typeof open === "boolean") setSheet(open);
      if (flip) toggleSound();
      if (share && LEVELS.includes(share)) openShare(sharingOf(quest, share));
      if (badge) void navigate({ to: "/badge" });
      if (won && LEVELS.includes(won.level) && Array.isArray(won.moves)) {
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
          <div className="flex items-center">
            {/* TEST COPY ONLY: compare the two glow colors. */}
            <Button variant="outline" size="sm" className="mr-1" onClick={() => { const n = glow === "blue" ? "green" : "blue"; setGlow(n); tell({ glow: n }); }}>Glow: {glow === "blue" ? "blue" : "green"}</Button>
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
          onLoad={() => tell({ hold: sharing, glow })}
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
