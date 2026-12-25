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
import { drawColor, timeControlOf, type ChessSetup } from "@/lib/chess-setup";
import { ColorPick, SpeedPick } from "@/components/play/SpeedPick";
import { Tiles } from "@/components/play/Tiles";
import { ensurePlayer, GuestsOffError, isGuestUser } from "@/lib/guest";
import { BUILTIN_GAMES, loadSavedGames, type SavedGame } from "@/game/library";
import type { Design } from "@/game/types";
import { useSendPictures } from "@/lib/own-pictures";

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

/** Pick a game, a pace and a side, get a link. No account needed for links. */
export function CreateChallengeDialog({
  open, onOpenChange, presetDesign, defaultVisibility = "public", lockVisibility, onCreated,
}: CreateChallengeDialogProps) {
  const navigate = useNavigate();
  const create = useServerFn(createChallenge);
  const sendPictures = useSendPictures();
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>("builtin:classic-8");
  const [time, setTime] = useState<Pick<ChessSetup, "minutes" | "increment">>({ minutes: 10, increment: 0 });
  const [side, setSide] = useState<ChessSetup["color"]>("random");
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
          design: (await sendPictures(design)) as unknown as Record<string, unknown>,
          designName: name.trim().slice(0, 80) || "Custom game",
          timeControl: timeControlOf(time),
          hostColor: drawColor(side),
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

            <SpeedPick value={time} onChange={setTime} person />
            <ColorPick value={side} onChange={setSide} />

            {!lockVisibility && (
              <Tiles
                title="Who can join?"
                value={visibility}
                onChange={setVisibility}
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
