import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Avatar } from "@/components/forum/parts";
import { UserPlus } from "@/components/icons";
import { CreateChallengeDialog } from "@/components/multiplayer/CreateChallengeDialog";
import { Button } from "@/components/ui/button";
import { useGuestsOn } from "@/hooks/useGuestsOn";
import type { Person } from "@/lib/home";
import { offerRematch } from "@/lib/multiplayer.functions";
import { openOrCreateDmThread } from "@/lib/social.functions";
import { Row, Section } from "./Section";

const CARD = "prism-panel flex w-44 shrink-0 snap-start flex-col gap-3 rounded-xl border p-3";

/** People to play again, and a link for someone new. */
export function People({ people }: { people: Person[] }) {
  const [inviting, setInviting] = useState(false);
  const guestsOn = useGuestsOn();
  const box = <CreateChallengeDialog open={inviting} onOpenChange={setInviting} defaultVisibility="link" lockVisibility />;
  if (!people.length) {
    return (
      <Section title="Play a friend">
        <div className="prism-panel flex items-center justify-between gap-3 rounded-xl border p-4">
          <p className="text-sm text-muted-foreground">{guestsOn ? "Send a link. They don't need an account." : "Send a link and play each other."}</p>
          <Button variant="outline" onClick={() => setInviting(true)}><UserPlus /> Invite</Button>
        </div>
        {box}
      </Section>
    );
  }
  return (
    <Section title="Players you know" to="/friends" more="Friends">
      <Row wide="lg:grid-cols-5">
        {people.slice(0, 8).map((p) => <PersonCard key={p.id} person={p} />)}
        <div className={CARD}>
          <Who name="Someone new" line={guestsOn ? "No account needed" : "Invite them by link"} face={<UserPlus className="h-4 w-4" />} />
          <Button variant="outline" className="mt-auto" onClick={() => setInviting(true)}>Send a link</Button>
        </div>
      </Row>
      {box}
    </Section>
  );
}

function Who({ name, line, face }: { name: string; line: string; face: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">{face}</span>
      <div className="min-w-0">
        <p className="title-card line-clamp-2 break-words text-sm">{name}</p>
        <p className="text-xs text-muted-foreground">{line}</p>
      </div>
    </div>
  );
}

function PersonCard({ person: p }: { person: Person }) {
  const navigate = useNavigate();
  const rematch = useServerFn(offerRematch);
  const openThread = useServerFn(openOrCreateDmThread);
  const [busy, setBusy] = useState(false);

  // The game's own page shows the offer, and moves on when they say yes.
  const playAgain = async (matchId: string) => {
    setBusy(true);
    const r = await rematch({ data: { matchId } }).catch(() => null); // already offered: the page shows that too
    navigate({ to: "/multiplayer/$matchId", params: { matchId: r?.newMatchId ?? matchId } });
  };
  const message = async () => {
    setBusy(true);
    try {
      const { threadId } = await openThread({ data: { otherId: p.id } });
      navigate({ to: "/messages/$threadId", params: { threadId } });
    } catch {
      toast.error("Couldn't open your messages. Try again.");
      setBusy(false);
    }
  };
  return (
    <div className={CARD}>
      <Who name={p.name} line={p.line} face={<Avatar author={{ id: null, username: null, avatar_url: p.avatar_url ?? null, name: p.name, avatar: p.avatar }} className="h-9 w-9 text-base" />} />
      {p.matchId
        ? <Button variant="secondary" className="mt-auto" disabled={busy} onClick={() => playAgain(p.matchId!)} aria-label={`Offer ${p.name} a rematch`}>Rematch</Button>
        : <Button variant="outline" className="mt-auto" disabled={busy} onClick={message} aria-label={`Message ${p.name}`}>Message</Button>}
    </div>
  );
}
