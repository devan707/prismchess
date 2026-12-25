import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { InviteReady, type CreatedGame } from "@/components/multiplayer/InviteReady";
import { createChallenge } from "@/lib/multiplayer.functions";
import { timeControlOf } from "@/lib/chess-setup";
import { ensurePlayer, GuestsOffError, isGuestUser } from "@/lib/guest";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import type { Color, Design } from "@/game/types";

export interface CreateChallengeDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Pre-filled design + name (e.g. the variant the user is currently playing). */
  presetDesign?: { design: Design; name: string } | null;
  /** Default visibility. */
  defaultVisibility?: "public" | "link";
  /** Only offer the default: "link" makes this a plain "Invite a friend" box. */
  lockVisibility?: boolean;
  onCreated?: () => void;
}

type Pace = "10min" | "3day" | "2min" | "30min" | "custom";
type Side = Color | "random";

/** Pick a game, a pace and a side, get a link. No account needed for links. */
export function CreateChallengeDialog({
  open, onOpenChange, presetDesign, defaultVisibility = "public", lockVisibility, onCreated,
}: CreateChallengeDialogProps) {
  const navigate = useNavigate();
  const create = useServerFn(createChallenge);
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>("builtin:classic-8");
  const [pace, setPace] = useState<Pace>("10min");
  const [customMinutes, setCustomMinutes] = useState<number>(5);
  const [bonus, setBonus] = useState(0);
  const [side, setSide] = useState<Side>("random");
  const [visibility, setVisibility] = useState<"public" | "link">(defaultVisibility);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedGame | null>(null);

  useEffect(() => {
    if (!open) return;
    setSaved(loadSavedGames());
    setCreated(null);
    setVisibility(defaultVisibility);
  }, [open, defaultVisibility]);

  const inviteOnly = !!lockVisibility && defaultVisibility === "link";

  const chosen = (): { design: Design; name: string } => {
    if (presetDesign) return presetDesign;
    if (selectedKey.startsWith("builtin:")) {
      const g = BUILTIN_GAMES.find((x) => x.id === selectedKey.slice("builtin:".length)) ?? BUILTIN_GAMES[0];
      return { design: g.build(), name: g.name };
    }
    const s = saved.find((x) => x.id === selectedKey.slice("saved:".length));
    if (!s) throw new Error("That saved game is gone.");
    return { design: s.design, name: s.name };
  };

  const submit = async () => {
    setBusy(true);
    try {
      const { design, name } = chosen();
      const player = await ensurePlayer();
      const guest = isGuestUser(player);
      if (guest && visibility === "public") {
        toast.message("The public lobby needs a free account. You can still send a link to a friend.");
        setVisibility("link");
        return;
      }
      const res = await create({
        data: {
          design: design as unknown as Record<string, unknown>,
          designName: name.trim().slice(0, 80) || "Custom game",
          timeControl: timeControlOf({
            minutes: pace === "3day" ? null : pace === "custom" ? Math.max(1, Math.min(180, Math.floor(customMinutes || 1))) : parseInt(pace, 10),
            increment: bonus,
          }),
          hostColor: side === "random" ? (Math.random() < 0.5 ? "w" : "b") : side,
          visibility,
        },
      });
      setCreated({
        id: res.id,
        url: `${window.location.origin}/multiplayer/join/${encodeURIComponent(res.shareToken)}`,
        name,
        public: visibility === "public",
        guest,
      });
      onCreated?.();
    } catch (e) {
      if (e instanceof GuestsOffError) {
        toast.message("Make a free account to invite a friend.");
        navigate({ to: "/auth", search: { redirect: window.location.pathname } as never });
        return;
      }
      toast.error(e instanceof Error ? e.message : "Couldn't make the invite");
    } finally {
      setBusy(false);
    }
  };

  const title = created
    ? "Your invite is ready"
    : presetDesign ? `Play ${presetDesign.name} ${lockVisibility ? "with a friend" : "online"}` : inviteOnly ? "Invite a friend" : "New game";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>
            {created
              ? "Send the link. Your friend taps it and plays, no account needed."
              : visibility === "link"
                ? "You get a link to send. Your friend taps it and plays."
                : "Anyone in the lobby can take this game."}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <InviteReady created={created} onLeave={() => onOpenChange(false)} />
        ) : (
          <div className="space-y-4">
            {!presetDesign && (
              <div className="space-y-1.5">
                <Label htmlFor="invite-game">Game</Label>
                <Select value={selectedKey} onValueChange={setSelectedKey}>
                  <SelectTrigger id="invite-game" className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {saved.length > 0 && (
                      <>
                        <div className="px-2 py-1 text-xs text-muted-foreground">Saved on this device</div>
                        {saved.map((s) => (
                          <SelectItem key={s.id} value={`saved:${s.id}`}>{s.name}</SelectItem>
                        ))}
                      </>
                    )}
                    <div className="px-2 py-1 text-xs text-muted-foreground">Built in</div>
                    {BUILTIN_GAMES.map((g) => (
                      <SelectItem key={g.id} value={`builtin:${g.id}`}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Choice
              legend="How fast?"
              value={pace === "10min" || pace === "3day" ? pace : "more"}
              onChange={(v) => setPace(v === "more" ? "2min" : (v as Pace))}
              options={[
                { value: "10min", label: "Play now", hint: "10 minutes each" },
                { value: "3day", label: "Take your time", hint: "3 days per move" },
                { value: "more", label: "Other", hint: "Pick the minutes" },
              ]}
            />
            {pace !== "10min" && pace !== "3day" && (
              <div className="flex items-center gap-2">
                <Select value={pace} onValueChange={(v) => setPace(v as Pace)}>
                  <SelectTrigger className="h-11" aria-label="Minutes"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2min">2 minutes each</SelectItem>
                    <SelectItem value="30min">30 minutes each</SelectItem>
                    <SelectItem value="custom">My own time</SelectItem>
                  </SelectContent>
                </Select>
                {pace === "custom" && (
                  <input
                    type="number" min={1} max={180}
                    aria-label="Minutes per player"
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(Number(e.target.value))}
                    className="h-11 w-24 rounded-md border bg-background px-2 text-base"
                  />
                )}
              </div>
            )}

            {pace !== "3day" && (
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="invite-bonus" className="text-sm font-normal text-muted-foreground">Bonus time for every move</Label>
                <Select value={String(bonus)} onValueChange={(v) => setBonus(Number(v))}>
                  <SelectTrigger id="invite-bonus" className="h-11 w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">None</SelectItem>
                    {[2, 5, 10, 30].map((n) => <SelectItem key={n} value={String(n)}>{n} seconds</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            <Choice
              legend="You play"
              value={side}
              onChange={(v) => setSide(v as Side)}
              options={[
                { value: "random", label: "Either" },
                { value: "w", label: "White" },
                { value: "b", label: "Black" },
              ]}
            />

            {!lockVisibility && (
              <Choice
                legend="Who can join?"
                value={visibility}
                onChange={(v) => setVisibility(v as "public" | "link")}
                options={[
                  { value: "link", label: "A friend", hint: "With your link" },
                  { value: "public", label: "Anyone", hint: "Public lobby" },
                ]}
              />
            )}

            <Button className="w-full h-11" onClick={submit} disabled={busy}>
              {busy ? "One moment…" : visibility === "link" ? "Get the invite link" : "Post to the lobby"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Choice({ legend, value, onChange, options }: {
  legend: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; hint?: string }[];
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`min-h-11 rounded-md border px-2 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              value === o.value ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent"
            }`}
          >
            {o.label}
            {o.hint && <span className="block text-xs font-normal opacity-80">{o.hint}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
