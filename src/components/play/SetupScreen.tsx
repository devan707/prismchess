import { useEffect, useState } from "react";
import { Bot, Play, SameDevice, UserPlus, Users } from "@/components/icons";
import { HelpSwitches } from "@/components/chess/PlayPrefsForm";
import { ChallengeButton, useMaker } from "@/components/multiplayer/ChallengeButton";
import { InviteReady } from "@/components/multiplayer/InviteReady";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CHESS_LEVELS, chessLevel, variantLevel } from "@/game/chess/levels";
import { isStandardChess } from "@/game/standard";
import { cleanSetup, isElsewhere, loadSetup, saveSetup, withOpponent, withUsualClock, type ChessSetup, type Kind, type Opponent } from "@/lib/chess-setup";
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
  { value: "same", label: "Same device", icon: SameDevice },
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
  same: "Play",
  friend: "Get the invite link",
  online: "Find a game",
};

const HALF = "contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5";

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
  const { start, busy, shareBox, invite, closeInvite } = useStartGame(game, setup.opponent);

  const change = (patch: Partial<ChessSetup>) => put(withUsualClock({ ...setup, ...patch }, kind));
  const put = (next: ChessSetup) => {
    setSetup(next);
    saveSetup(next, kind);
  };
  const changePrefs = (next: PlayPrefs) => {
    setPrefs(next);
    saveDefaultPrefs(next);
  };
  const shared = game.id.startsWith("published:") ? game.id.slice("published:".length) : null;
  const maker = useMaker(shared ? { kind: "game", id: shared } : null);
  const person = isElsewhere(setup.opponent);
  const same = setup.opponent === "same";
  const level = kind === "chess" ? setup.level : variantLevel(prefs.difficulty);

  return (
    // On a computer the choices are on the left, and how it looks and Play stay in view beside them.
    // On a phone both halves are `contents`, one column, so Play can stick to the tabs all the way down.
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-x-8">
      <div className={HALF}>
        <AlreadyWaiting game={game} />
        <Tiles
          title="Who do you play?"
          value={setup.opponent}
          onChange={(opponent) => put(withOpponent(setup, opponent, kind))}
          columns={2}
          options={OPPONENTS.map(({ icon: Icon, ...o }) => ({ ...o, icon: <Icon aria-hidden className="h-6 w-6" /> }))}
        />
        {shared && maker && (
          <ChallengeButton game={{ kind: "game", id: shared }} name={game.name} maker={maker} from={game.page ?? "/lobby"} variant="secondary" className="min-h-12 w-full min-w-0" />
        )}
        {same && (
          <div className="space-y-3">
            <p className="px-1 text-sm text-muted-foreground">
              Pass it back and forth with someone, or move both sides yourself to try things out.
            </p>
            <div className="flex min-h-14 items-center justify-between gap-3 rounded-md border bg-card px-3 py-2">
              <div className="min-w-0">
                <Label htmlFor="turn-board" className="text-sm">Turn the board after each move</Label>
                <p className="text-xs text-muted-foreground">The side to move is always at the bottom.</p>
              </div>
              <Switch id="turn-board" checked={!!setup.turnBoard} onCheckedChange={(turnBoard) => change({ turnBoard })} />
            </div>
          </div>
        )}
        {setup.opponent === "online" && (
          <div className="space-y-3">
            <p className="px-1 text-sm text-muted-foreground">
              If nobody is waiting, your game goes in the public lobby so someone can join.
            </p>
            {/* It comes ticked, so it sits where they see it before the button. */}
            {shareBox}
          </div>
        )}
        {setup.opponent === "computer" && (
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
        {kind === "variant" && !person && !same && <OpponentCard game={game} />}
        <SpeedPick value={setup} person={person} onChange={(t) => change({ ...t, timed: true })} />
        {!same && <ColorPick value={setup.color} onChange={(color) => change({ color })} />}
      </div>
      <div className={`${HALF} lg:sticky lg:top-18`}>
        <LooksRow design={game.design} />
        {kind === "variant" && !person && (
          <section className="space-y-2">
            <h2 className="title-section">Help on the board</h2>
            <HelpSwitches value={prefs} onChange={changePrefs} />
          </section>
        )}
        {/* Sits right on the tabs while there is more to scroll, like Play on Home. */}
        <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 lg:static">
          <Button onClick={() => start({ ...setup, level })} disabled={busy} className="h-14 w-full text-base font-bold [&_svg]:size-5">
            {!person && <Play aria-hidden />}
            {busy ? "One moment…" : START_LABEL[setup.opponent]}
          </Button>
        </div>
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
