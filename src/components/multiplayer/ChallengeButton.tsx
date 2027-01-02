import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Swords } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { getAccountUser } from "@/lib/guest";
import { LIVE_TIMES, SLOW_TIME, type ChallengeTime } from "@/lib/maker-challenge";
import { makerHere, makerOf, playSomeone } from "@/lib/maker-challenge.functions";
import { joinMatch } from "@/lib/multiplayer.functions";
import { shortTimeControl } from "@/lib/time-control";

export interface ToPlay { kind: "game" | "builtin"; id: string }

/** Who to challenge at a shared game. Undefined while we look, null when there's nobody: it's one of
 *  ours, or their own. */
export function useMaker(game: ToPlay | null | undefined): { name: string } | null | undefined {
  const [maker, setMaker] = useState<{ name: string } | null | undefined>();
  const id = game?.kind === "game" ? game.id : null;
  useEffect(() => {
    setMaker(id ? undefined : null);
    if (!id) return;
    let alive = true;
    Promise.all([makerOf({ data: { game: id } }), getAccountUser().catch(() => null)])
      .then(([m, me]) => { if (alive) setMaker(m && m.id !== me?.id ? { name: m.name } : null); })
      .catch(() => { if (alive) setMaker(null); });
    return () => { alive = false; };
  }, [id]);
  return maker;
}

/** Who is signed in on this device, without asking the server. Only to leave out what isn't for them. */
export function useMyId(): string | null {
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setMe(data.session?.user.id ?? null); });
    return () => { alive = false; };
  }, []);
  return me;
}

/** Starts a game with a person and goes there. With `maker` it goes to whoever made the game first. */
function useChallenge(game: ToPlay, maker: boolean, from: string) {
  const navigate = useNavigate();
  const play = useServerFn(playSomeone), join = useServerFn(joinMatch);
  const [busy, setBusy] = useState<ChallengeTime | null>(null);

  const signIn = () => navigate({ to: "/auth", search: { redirect: from } as never });
  const go = async (time: ChallengeTime) => {
    setBusy(time);
    try {
      if (!(await getAccountUser())) {
        toast.message("Playing people needs a free account.");
        await signIn();
        return;
      }
      const skip: string[] = [];
      for (;;) {
        const { id, how } = await play({ data: { game, maker, time, skip } });
        // Someone else can sit down a moment earlier. Then there may be another one, or we post it.
        if (how === "join" && !(await join({ data: { matchId: id } }).then(() => true, () => false))) {
          if (skip.length >= 5) throw new Error("Those games were just taken. Try again.");
          skip.push(id); continue;
        }
        if (how === "join") toast.success("Someone was waiting to play this. Your game is on.");
        await navigate({ to: "/multiplayer/$matchId", params: { matchId: id } });
        return;
      }
    } catch (e) {
      toast.error(e instanceof Error && !/^\s*[[{]|Unauthorized/.test(e.message) ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  };
  return { go, busy, signIn };
}

interface Asking {
  game: ToPlay;
  /** What the game is called. */
  name: string;
  /** Where to come back to after making an account. */
  from: string;
}

/** With a maker it asks how fast to play them. Without one it's one tap to a game at 3 days a move. */
export function ChallengeButton({ game, name, maker, from, onAsk, compact, ...button }: Asking & {
  maker?: { name: string } | null;
  /** The page opens the question itself. */
  onAsk?: () => void;
  /** A compact caption for feed cards. The question still names the maker. */
  compact?: boolean;
} & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const [open, setOpen] = useState(false);
  const { go, busy } = useChallenge(game, false, from);
  return (
    <>
      <Button type="button" {...button} disabled={!!busy} onClick={() => (!maker ? void go(SLOW_TIME) : onAsk ? onAsk() : setOpen(true))}>
        <Swords /> <span className={compact ? "whitespace-normal text-center leading-tight" : "truncate"}>{busy ? "One moment…" : maker ? compact ? "Challenge the maker" : `Challenge ${maker.name}` : "Play a person"}</span>
      </Button>
      {maker && !onAsk && <ChallengeDialog open={open} onOpenChange={setOpen} game={game} name={name} maker={maker} from={from} />}
    </>
  );
}

/** How to play the maker: on the clock while they're online, or at 3 days a move. */
export function ChallengeDialog({ open, onOpenChange, ...asking }: Asking & { maker: { name: string }; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="break-words">Challenge {asking.maker.name}</DialogTitle>
          <DialogDescription className="break-words">They made {asking.name}.</DialogDescription>
        </DialogHeader>
        <HowFast {...asking} />
      </DialogContent>
    </Dialog>
  );
}

type Maker = "looking" | "here" | "away" | "unknown" | "visitor";

function HowFast({ game, maker, from }: Asking & { maker: { name: string } }) {
  const { go, busy, signIn } = useChallenge(game, true, from);
  const look = useServerFn(makerHere);
  const [is, setIs] = useState<Maker>("looking");
  useEffect(() => {
    let alive = true;
    (async (): Promise<Maker> => {
      if (!(await getAccountUser())) return "visitor";
      return (await look({ data: { game: game.id } })).here ? "here" : "away";
    })().catch((): Maker => "unknown").then((x) => { if (alive) setIs(x); });
    return () => { alive = false; };
  }, [look, game.id]);

  if (is === "looking") return <p role="status" className="flex min-h-28 items-center text-sm text-muted-foreground">Seeing if {maker.name} is online…</p>;
  if (is === "visitor") return (
    <div className="space-y-3">
      <p className="text-sm">Playing people needs a free account. It takes a minute, and brings you back to this game.</p>
      <Button className="min-h-12 w-full" onClick={() => void signIn()}>Make a free account</Button>
    </div>
  );
  const here = is === "here";
  return (
    <div className="space-y-4">
      {here ? (
        <section className="space-y-2">
          <p role="status" className="flex items-center gap-2 text-sm font-semibold"><span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-board-legal" /> {maker.name} is online now</p>
          <p className="text-sm text-muted-foreground">Play right now, with this long each:</p>
          <div className="grid grid-cols-3 gap-2">
            {LIVE_TIMES.map((t) => <Button key={t} className="min-h-12 px-1" disabled={!!busy} onClick={() => void go(t)}>{busy === t ? "One moment…" : shortTimeControl(t)}</Button>)}
          </div>
        </section>
      ) : (
        <p role="status" className="text-sm">
          {is === "away" ? `${maker.name} isn't online right now.` : `We couldn't see if ${maker.name} is online.`} Do you want to challenge them to a game at 3 days a move?
        </p>
      )}
      <section className="space-y-2">
        <p className="text-sm text-muted-foreground">{here ? "Or take your time: you" : "You"} each get up to 3 days for every move, so you don&rsquo;t have to be here together.</p>
        <Button variant={here ? "secondary" : "default"} className="min-h-12 w-full" disabled={!!busy} onClick={() => void go(SLOW_TIME)}>{busy === SLOW_TIME ? "One moment…" : here ? "3 days a move" : "Challenge at 3 days a move"}</Button>
      </section>
    </div>
  );
}
