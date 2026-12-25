import { useEffect, useState } from "react";
import { canShow3D } from "@/board3d/prefs";
import { NO_3D } from "@/components/chess/GameBoard";
import { Bot, Play, UserPlus, Users } from "@/components/icons";
import { InviteReady } from "@/components/multiplayer/InviteReady";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHESS_LEVELS, chessLevel } from "@/game/chess/levels";
import { DEFAULT_SETUP, loadSetup, saveSetup, type ChessSetup, type Opponent } from "@/lib/chess-setup";
import { LooksRow } from "./LooksRow";
import { Tiles } from "./Tiles";
import { useStartChess } from "./useStartChess";

const OPPONENTS: { value: Opponent; label: string; icon: typeof Bot }[] = [
  { value: "computer", label: "Computer", icon: Bot },
  { value: "friend", label: "Friend", icon: UserPlus },
  { value: "online", label: "Online", icon: Users },
];
const LEVELS = CHESS_LEVELS.map((l) => ({ value: l.id, label: l.name }));
const MINUTES = [1, 2, 3, 5, 10, 15, 20, 30, 45, 60, 90, 180];
const BONUS = [0, 1, 2, 3, 5, 10, 15, 20, 30, 60];
const withCurrent = (list: number[], n: number) => (list.includes(n) ? list : [...list, n].sort((a, b) => a - b));

type Speed = "blitz" | "rapid" | "none";
const speedOf = (s: ChessSetup): Speed | null =>
  s.minutes === null ? "none" : s.increment > 0 ? null : s.minutes === 5 ? "blitz" : s.minutes === 10 ? "rapid" : null;

const START_LABEL: Record<Opponent, string> = {
  computer: "Play",
  friend: "Get the invite link",
  online: "Find a game",
};

/** Everything to choose before a normal game of chess, on one page. deep: the game opens in 3D. */
export function ChessScreen({ deep = false }: { deep?: boolean }) {
  const [setup, setSetup] = useState<ChessSetup>(DEFAULT_SETUP);
  useEffect(() => setSetup(loadSetup()), []);
  const { start, busy, invite, closeInvite } = useStartChess(deep);
  // Only the browser knows, so the page starts out as if it can.
  const [flatOnly, setFlatOnly] = useState(false);
  useEffect(() => setFlatOnly(deep && !canShow3D()), [deep]);

  const change = (patch: Partial<ChessSetup>) => {
    const next = { ...setup, ...patch };
    setSetup(next);
    saveSetup(next);
  };
  const setSpeed = (v: Speed) =>
    change({ minutes: v === "none" ? null : v === "blitz" ? 5 : 10, increment: 0 });
  const person = setup.opponent !== "computer";

  return (
    <div className="space-y-5">
      {flatOnly && (
        <p role="status" className="rounded-xl border bg-card px-4 py-3 text-sm">
          {NO_3D} Here the game opens on the flat board.
        </p>
      )}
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
            value={setup.level}
            onChange={(level) => change({ level })}
            options={LEVELS}
            columns={3}
          />
          <p aria-live="polite" className="px-1 text-sm text-muted-foreground">{chessLevel(setup.level).hint}</p>
        </div>
      )}

      <div className="space-y-2">
        <Tiles<Speed>
          title="How fast?"
          value={speedOf(setup)}
          onChange={setSpeed}
          options={[
            { value: "blitz", label: "Blitz", hint: "5 min each" },
            { value: "rapid", label: "Rapid", hint: "10 min each" },
            person
              ? { value: "none", label: "Daily", hint: "3 days a move" }
              : { value: "none", label: "No clock", hint: "Take your time" },
          ]}
        />
        {setup.minutes !== null && (
          <div className="grid grid-cols-2 gap-2">
            <Pick
              id="chess-minutes"
              label="Minutes each"
              value={setup.minutes}
              options={withCurrent(MINUTES, setup.minutes)}
              onChange={(minutes) => change({ minutes })}
              text={(n) => `${n} min`}
            />
            <Pick
              id="chess-bonus"
              label="Bonus time per move"
              value={setup.increment}
              options={withCurrent(BONUS, setup.increment)}
              onChange={(increment) => change({ increment })}
              text={(n) => (n === 0 ? "None" : `${n} sec`)}
            />
          </div>
        )}
      </div>

      <Tiles
        title="Which color?"
        value={setup.color}
        onChange={(color) => change({ color })}
        options={[
          { value: "w", label: "White" },
          { value: "random", label: "Either" },
          { value: "b", label: "Black" },
        ]}
      />
      {deep ? (
        <p className="px-1 text-sm text-muted-foreground">
          Crystal against dark marble. You can go back to the flat board at any time in the game.
        </p>
      ) : (
        <LooksRow />
      )}

      {setup.opponent === "online" && (
        <p className="px-1 text-sm text-muted-foreground">
          If nobody is waiting, your game goes in the public lobby so someone can join.
        </p>
      )}
      {/* Sits right on the tabs while there is more to scroll, like Play on Home. */}
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20">
        <Button onClick={() => start(setup)} disabled={busy} className="h-14 w-full text-base font-bold [&_svg]:size-5">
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

function Pick({ id, label, value, options, onChange, text }: {
  id: string;
  label: string;
  value: number;
  options: number[];
  onChange: (n: number) => void;
  text: (n: number) => string;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="px-1 text-xs text-muted-foreground">{label}</Label>
      <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id={id} className="bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((n) => <SelectItem key={n} value={String(n)}>{text(n)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
