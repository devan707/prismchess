import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import wizard from "@/assets/wizard/card.webp";
import { Hammer, MessageSquare, Sparkles, Trophy } from "@/components/icons";
import { Plays } from "@/components/leaders/LeaderList";
import { Section } from "@/components/home/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { carryWords } from "@/game/which-maker";
import { QUESTIONS, questionOf } from "@/lib/feed-questions";
import type { Invite } from "@/lib/home-feed";
import type { Leader } from "@/lib/leaders";
import { showcaseSpecial } from "@/lib/outside.functions";
import { specialOn } from "@/lib/showcase";

/** A card of ours that asks for something. It can be put away for two weeks. */
function Frame({ icon, picture, title, line, onAway, children }: { icon?: ReactNode; picture?: string; title: string; line: string; onAway: () => void; children: ReactNode }) {
  return (
    <article aria-label={title} className="prism-panel prism-edge space-y-3 rounded-xl border p-4">
      <div className="flex items-start gap-3">
        {picture ? <img src={picture} alt="" width={64} height={64} loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover object-top" />
          : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary [&_svg]:h-5 [&_svg]:w-5" aria-hidden>{icon}</span>}
        <div className="min-w-0"><h3 className="title-card break-words text-base">{title}</h3><p className="mt-0.5 text-sm text-muted-foreground">{line}</p></div>
      </div>
      {children}
      <Button variant="ghost" size="sm" data-quiet className="-mb-2 -ml-2 h-11 text-muted-foreground" onClick={onAway}>Not now</Button>
    </article>
  );
}

export function InviteCard({ kind, onAway }: { kind: Invite; onAway: () => void }) {
  switch (kind) {
    case "make-piece": return <MakePiece onAway={onAway} />;
    case "make-game": return (
      <Frame icon={<Hammer />} title="What would your chess game look like?" line="Start with a board you know. Change the pieces or rules, then try your variant." onAway={onAway}>
        <Button asChild className="min-h-11 w-full"><Link to="/create">Create a variant</Link></Button>
      </Frame>
    );
    case "talk": return <Talk onAway={onAway} />;
    case "show": return <Show onAway={onAway} />;
  }
}

function MakePiece({ onAway }: { onAway: () => void }) {
  const navigate = useNavigate();
  const [idea, setIdea] = useState("");
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (idea.trim()) carryWords("piece", idea.trim());
    void navigate({ to: "/pieces/new", search: { way: "wizard" } });
  };
  return (
    <Frame picture={wizard} title="Make your own piece" line="Got a new idea? Tell the Wizard, or start with a piece from the library and make it your own." onAway={onAway}>
      <form onSubmit={send} className="flex gap-2">
        <Input aria-label="Your idea for a piece" maxLength={400} placeholder="A piece that..." value={idea} onChange={(e) => setIdea(e.target.value)} className="h-11 min-w-0 flex-1" />
        <Button type="submit" className="h-11 shrink-0"><Sparkles /> Make it</Button>
      </form>
      <Button asChild variant="outline" className="min-h-11 w-full"><Link to="/create" search={{ make: "piece" }}>Start from a piece</Link></Button>
    </Frame>
  );
}

function Talk({ onAway }: { onAway: () => void }) {
  const [ask] = useState(() => questionOf());
  return (
    <Frame icon={<MessageSquare />} title={QUESTIONS[ask] ?? "What's on your mind?"} line="Start a post with your answer, or ask something of your own." onAway={onAway}>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="min-h-11 flex-1"><Link to="/forum/new" search={{ ask }}>Answer it</Link></Button>
        <Button asChild variant="outline" className="min-h-11 flex-1"><Link to="/forum/new">Write something else</Link></Button>
      </div>
    </Frame>
  );
}

function Show({ onAway }: { onAway: () => void }) {
  const [founding, setFounding] = useState(false);
  useEffect(() => { showcaseSpecial().then((s) => setFounding(specialOn(s))).catch(() => { /* the card works without it */ }); }, []);
  return (
    <Frame icon={<Trophy />} title={founding ? "Founding makers: show your chess game" : "Show your chess game"} onAway={onAway}
      line={founding ? "Made one on another site? For the first 60 days it goes straight into this feed with a picture or video." : "Made here or on another site, people here want to see it, try it and tell you what they think. It's free."}>
      <Button asChild className="min-h-11 w-full"><Link to="/forum/new" search={{ section: "showcase", stage: "elsewhere" }}>Show it</Link></Button>
    </Frame>
  );
}

/** Once there are enough makers for it. */
export function LeadersCard({ rows }: { rows: Leader[] }) {
  return <Section title="Top makers" to="/leaderboard" search={{ show: "makers" }}><Plays rows={rows} /></Section>;
}
