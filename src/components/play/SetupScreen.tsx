import { useEffect, useState } from "react";
import { Bot, Play, UserPlus, Users } from "@/components/icons";
import { HelpSwitches } from "@/components/chess/PlayPrefsForm";
import { InviteReady } from "@/components/multiplayer/InviteReady";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CHESS_LEVELS, chessLevel, variantLevel } from "@/game/chess/levels";
import { isStandardChess } from "@/game/standard";
import { cleanSetup, loadSetup, saveSetup, withUsualClock, type ChessSetup, type Kind, type Opponent } from "@/lib/chess-setup";
import { DEFAULT_PREFS, loadDefaultPrefs, saveDefaultPrefs, type PlayPrefs } from "@/lib/play-prefs";
import type { PlayableGame } from "@/lib/playable";
import { AlreadyWaiting } from "./AlreadyWaiting";
import { LooksRow } from "./LooksRow";
import { OpponentCard } from "./OpponentCard";
import { ColorPick, SpeedPick } from "./SpeedPick";
import { Tiles } from "./Tiles";
import { useStartGame } from "./useStartGame";

const OPPONENTS: { value: Opponent; label: string; icon: typeof Bot }[] = [
  { value: "computer", label: "Computer", icon: Bot },
  { value: "friend", label: "Friend", icon: UserPlus },
  { value: "online", label: "Online", icon: Users },
];
const LEVELS: Record<Kind, { value: (typeof CHESS_LEVELS)[number]["id"]; label: string }[]> = {
  chess: CHESS_LEVELS.map((l) => ({ value: l.id, label: l.name })),
  // The game's own engine has three.
  variant: CHESS_LEVELS.filter((l) => variantLevel(l.id) === l.id).map((l) => ({ value: l.id, label: l.name })),
};

const START_LABEL: Record<Opponent, string> = {
  computer: "Play",
  friend: "Get the invite link",
  online: "Find a game",
};

/** Everything to choose before a game, on one page. The same for every game. */
export function SetupScreen({ game }: { game: PlayableGame }) {
  const kind: Kind = isStandardChess(game.design) ? "chess" : "variant";
  const [setup, setSetup] = useState<ChessSetup>(() => withUsualClock(cleanSetup(null), kind));
  // Variants use the level and the helpers from the player's profile.
  const [prefs, setPrefs] = useState<PlayPrefs>(DEFAULT_PREFS);
  useEffect(() => {
    setSetup(loadSetup(kind));
    setPrefs(loadDefaultPrefs());
  }, [kind]);
  const { start, busy, invite, closeInvite } = useStartGame(game);

  const change = (patch: Partial<ChessSetup>) => {
    const next = withUsualClock({ ...setup, ...patch }, kind);
    setSetup(next);
    saveSetup(next, kind);
  };
  const changePrefs = (next: PlayPrefs) => {
    setPrefs(next);
    saveDefaultPrefs(next);
  };
  const person = setup.opponent !== "computer";
  const level = kind === "chess" ? setup.level : variantLevel(prefs.difficulty);

  return (
    <div className="space-y-5">
      <AlreadyWaiting game={game} />
      <Tiles
        title="Who do you play?"
        value={setup.opponent}
        onChange={(opponent) => change({ opponent })}
        options={OPPONENTS.map(({ icon: Icon, ...o }) => ({ ...o, icon: <Icon aria-hidden className="h-6 w-6" /> }))}
      />
      {!person && (
        <div className="space-y-2">
          <Tiles
            title="How strong?"
            value={level}
            onChange={(v) => (kind === "chess" ? change({ level: v }) : changePrefs({ ...prefs, difficulty: v }))}
            options={LEVELS[kind]}
            columns={3}
          />
          {kind === "chess" && <p aria-live="polite" className="px-1 text-sm text-muted-foreground">{chessLevel(level).hint}</p>}
        </div>
      )}
      {kind === "variant" && !person && <OpponentCard game={game} />}
      <SpeedPick value={setup} person={person} onChange={(t) => change({ ...t, timed: true })} />
      <ColorPick value={setup.color} onChange={(color) => change({ color })} />
      <LooksRow design={game.design} />
      {kind === "variant" && !person && (
        <section className="space-y-2">
          <h2 className="title-section">Help on the board</h2>
          <HelpSwitches value={prefs} onChange={changePrefs} />
        </section>
      )}

      {setup.opponent === "online" && (
        <p className="px-1 text-sm text-muted-foreground">
          If nobody is waiting, your game goes in the public lobby so someone can join.
        </p>
      )}
      {/* Sits right on the tabs while there is more to scroll, like Play on Home. */}
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20">
        <Button onClick={() => start({ ...setup, level })} disabled={busy} className="h-14 w-full text-base font-bold [&_svg]:size-5">
          {setup.opponent === "computer" && <Play aria-hidden />}
          {busy ? "One moment…" : START_LABEL[setup.opponent]}
        </Button>
      </div>

      <Dialog open={!!invite} onOpenChange={(open) => !open && closeInvite()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your invite is ready</DialogTitle>
            <DialogDescription>Send the link. Your friend taps it and plays, no account needed.</DialogDescription>
          </DialogHeader>
          {invite && <InviteReady created={invite} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
