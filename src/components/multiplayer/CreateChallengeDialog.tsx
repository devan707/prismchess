import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { InviteReady, type CreatedGame } from "@/components/multiplayer/InviteReady";
import { createChallenge } from "@/lib/multiplayer.functions";
import { drawColor, timeControlOf, type ChessSetup } from "@/lib/chess-setup";
import { GameCover } from "@/components/GameCover";
import { GameDetails } from "@/components/play/GameDetails";
import { BUILTIN_PICKS, GamePicker } from "@/components/play/GamePicker";
import { ColorPick, SpeedPick } from "@/components/play/SpeedPick";
import { Tiles } from "@/components/play/Tiles";
import { ensurePlayer, GuestsOffError, isGuestUser } from "@/lib/guest";
import type { Design } from "@/game/types";
import type { GamePick } from "@/lib/game-picks";
import { useSendPictures } from "@/lib/own-pictures";
import { findPlayable } from "@/lib/playable";
import { useShareToo } from "@/components/designer/ShareAsk";
import { loadSavedGames } from "@/game/library";
import { mineWithBoard, noteHosted, savedAsMine } from "@/lib/share-ask";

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
  const [game, setGame] = useState<GamePick>(BUILTIN_PICKS[0]);
  /** What lies over the box: all the games, or a look at the chosen one. */
  const [step, setStep] = useState<"pick" | "look" | null>(null);
  /** Anyone can take a game at 3 days a move, whenever they come by. A friend with the link is there now. */
  const [picked, setPicked] = useState<Pick<ChessSetup, "minutes" | "increment"> | null>(null);
  const [side, setSide] = useState<ChessSetup["color"]>("random");
  const [visibility, setVisibility] = useState<"public" | "link">(defaultVisibility);
  const time = picked ?? { minutes: visibility === "public" ? null : 10, increment: 0 };
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreatedGame | null>(null);

  useEffect(() => {
    if (!open) return;
    setCreated(null);
    setVisibility(defaultVisibility);
  }, [open, defaultVisibility]);

  // A game they made themselves can go to everyone with it.
  const mine = useMemo(() => {
    if (!open) return null;
    if (presetDesign) return mineWithBoard(presetDesign.design);
    const saved = loadSavedGames().find((g) => `saved:${g.id}` === game.id);
    return saved ? savedAsMine(saved) : null;
  }, [open, presetDesign, game.id]);
  const shareToo = useShareToo(mine, open && visibility === "public");

  const inviteOnly = !!lockVisibility && defaultVisibility === "link";

  const chosen = async (): Promise<{ design: Design; name: string }> => {
    const found = presetDesign ?? (await findPlayable(game.id));
    if (!found) throw new Error("That game isn't here any more. Pick another one.");
    return found;
  };

  const submit = async () => {
    setBusy(true);
    try {
      const { design, name } = await chosen();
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
      if (mine) noteHosted(res.id, mine);
      shareToo.posted();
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
    ? created.public ? "Your game is in the lobby" : "Your invite is ready"
    : presetDesign ? `Play ${presetDesign.name} ${lockVisibility ? "with a friend" : "online"}` : inviteOnly ? "Invite a friend" : "New game";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{title}</DialogTitle>
          <DialogDescription>
            {created
              ? created.public ? "Anyone can take it now. We'll tell you when someone does." : "Send the link. Your friend taps it and plays, no account needed."
              : visibility === "link"
                ? "You get a link to send. Your friend taps it and plays."
                : "Anyone in the lobby can take this game."}
          </DialogDescription>
        </DialogHeader>

        {created ? (
          <InviteReady created={created} onLeave={() => onOpenChange(false)} />
        ) : (
          <div className="space-y-4">
            {!presetDesign && <GameRow game={game} onLook={() => setStep("look")} onChange={() => setStep("pick")} />}

            <SpeedPick value={time} onChange={setPicked} person />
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

            {shareToo.box}
            <Button className="w-full h-11" onClick={submit} disabled={busy}>
              {busy ? "One moment…" : visibility === "link" ? "Get the invite link" : "Post to the lobby"}
            </Button>
          </div>
        )}
        {step === "pick" && (
          <GamePicker chosen={game.id} onClose={() => setStep(null)} onPick={(g) => { setGame(g); setStep(null); }} />
        )}
        {step === "look" && (
          <GameDetails
            name={game.name}
            find={() => findPlayable(game.id)}
            gone="It may have been taken down. Pick another one."
            onClose={() => setStep(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The game this challenge is for, with a look inside it and a way to pick another. */
function GameRow({ game, onLook, onChange }: { game: GamePick; onLook: () => void; onChange: () => void }) {
  return (
    <section>
      <h2 className="sr-only">Game</h2>
      <Card className="flex overflow-hidden">
        <GameCover as="p" name={game.name} id={game.id} src={game.cover} className="w-28 shrink-0" lines={3} />
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
          <p className="line-clamp-2 text-sm text-muted-foreground">{game.line || (game.by ? `by ${game.by}` : `A ${game.rows}×${game.cols} board.`)}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="px-1" onClick={onLook} aria-label={`Details of ${game.name}`}>Details</Button>
            <Button variant="secondary" className="px-1" onClick={onChange}>Change</Button>
          </div>
        </div>
      </Card>
    </section>
  );
}
