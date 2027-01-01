import { createFileRoute, Link } from "@tanstack/react-router";
import { canonical } from "@/lib/share";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BookOpen, Crown, Play } from "@/components/icons";
import { lessonFor } from "@/game/lessons";
import {
  BUILTIN_GAMES,
  loadSavedGames,
  tutorialForBuiltin,
  tutorialForSaved,
  type GameType,
  type SavedGame,
} from "@/game/library";
import { startOf } from "@/lib/playable";
import { TutorialDialog } from "@/components/TutorialDialog";
import { INTRO_STEPS, IntroPicture } from "@/components/intro/Intro";
import { LookSheet } from "@/components/looks/LookSheet";
import { resetTutorialSeen } from "@/lib/tutorial-state";
import type { Design } from "@/game/types";
import type { GameTutorial } from "@/game/tutorials";
import { DeviceAnswerList } from "@/components/support/DeviceAnswers";
import { SupportForm } from "@/components/support/SupportForm";
import { HouseRulesLink } from "@/components/HouseRulesLink";

export const Route = createFileRoute("/help")({
  // The terms and the report box open the form on "Someone copied my work".
  validateSearch: (s: Record<string, unknown>): { topic?: "copyright" } => (s.topic === "copyright" ? { topic: "copyright" } : {}),
  head: () => ({
    links: canonical("/help"),
    meta: [
      { title: "Help · Prism Chess" },
      { name: "description", content: "Tutorials, game guides, and tips for every Prism Chess variant." },
    ],
  }),
  component: HelpPage,
});

interface Open {
  gameId: string;
  gameName: string;
  tutorial: GameTutorial;
  design: Design;
}

function HelpPage() {
  const { topic } = Route.useSearch();
  const [saved, setSaved] = useState<SavedGame[]>([]);
  const [open, setOpen] = useState<Open | null>(null);

  useEffect(() => { setSaved(loadSavedGames()); }, []);

  const builtins = useMemo(
    () => BUILTIN_GAMES.map((g) => ({ id: `builtin:${g.id}`, g })),
    [],
  );

  const viewBuiltin = (g: GameType) => {
    const id = `builtin:${g.id}`;
    resetTutorialSeen(id);
    setOpen({ gameId: id, gameName: g.name, tutorial: tutorialForBuiltin(g), design: g.build() });
  };
  const viewSaved = (g: SavedGame) => {
    const id = `saved:${g.id}`;
    resetTutorialSeen(id);
    setOpen({ gameId: id, gameName: g.name, tutorial: tutorialForSaved(g), design: g.design });
  };

  return (
    <AppShell title="Help" back="/more" intro="Learn how each game works, or write to us.">

      <div className="space-y-10 px-1">
        <section>
          <h2 className="title-section mb-3">Three things to try</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {INTRO_STEPS.map((step, i) => (
              <li key={step.id} className="flex flex-col gap-3 prism-panel rounded-xl border p-4">
                <IntroPicture step={step} />
                <div className="flex-1">
                  <h3 className="title-card">{i + 1}. {step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.line}</p>
                </div>
                {step.id === "play" && (
                  <Button asChild variant="outline"><Link to="/lobby">See the games</Link></Button>
                )}
                {step.id === "looks" && (
                  <LookSheet trigger={<Button variant="outline">Choose a look</Button>} />
                )}
                {step.id === "invent" && (
                  <Button asChild variant="outline"><Link to="/pieces/new">Make a piece</Link></Button>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="title-section mb-3">Getting started</h2>
          <div className="prism-panel rounded-xl border p-4 text-sm space-y-2 text-foreground/90">
            <p>
              Prism Chess lets you play chess variants: the built-in games, and ones you make yourself.
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>The first time you open a game, it shows you its pieces and rules.</li>
              <li>Tap any piece during a game to see where it can go and what it does. Moves, looks and sound are under <strong>Options</strong>.</li>
              <li>Tap <strong>Create</strong> to make your own game. Start from standard chess, change a piece or two, name it and play.</li>
              <li>You can replay any tutorial here at any time.</li>
              <li>Posting, sharing or playing with other people? Here are the <HouseRulesLink />.</li>
            </ul>
          </div>
        </section>

        <section>
          <h2 id="contact" className="title-section mb-3">Contact support</h2>
          <div className="prism-panel rounded-xl border p-4 text-sm space-y-3 text-foreground/90">
            <p>Found a bug, have an idea, or need help with your account? Write to us here. You don't need an account.</p>
            <p>
              A question others may have too? Look in, or ask in, the{" "}
              <Link to="/forum" search={{ section: "help" }} className="font-medium underline underline-offset-2">Help section of the forum</Link>. Questions there are answered first.
            </p>
            <DeviceAnswerList />
            <SupportForm about={topic} />
            <p className="text-xs text-muted-foreground">
              Want something new for a piece you made? Use the special request box in the piece builder. For a new board or chess set, open Looks and tap Request a skin.
            </p>
          </div>
        </section>

        <section>
          <h2 className="title-section mb-3">Classic Chess</h2>
          <div className="prism-panel space-y-3 rounded-xl border p-4 text-sm text-foreground/90">
            <p>
              Play the computer at six levels, from Beginner to Master, or play a friend. Pick how many
              minutes each side gets and the bonus seconds per move, or play without a clock. Against the
              clock, moves can't be taken back.
            </p>
            <p>
              When the game is over, choose Review the game to step through it. Each move gets a rating,
              from Brilliant to Blunder. You see who was ahead, how the move changed that, and what would
              have been better.
            </p>
            <p>
              The computer player and the review use Stockfish 19, free software under the GPL v3.{" "}
              <a className="underline underline-offset-2" href="/engine/README.txt" target="_blank" rel="noreferrer">
                License and source
              </a>
            </p>
          </div>
        </section>

        <section>
          <h2 className="title-section mb-3">Built-in games</h2>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            {builtins.map(({ g }) => (
              <div key={g.id} className="prism-panel rounded-xl border p-4">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="title-card">{g.name}</h3>
                  <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                    {g.rows}×{g.cols}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{g.description}</p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => viewBuiltin(g)}>
                    <BookOpen className="mr-1 h-4 w-4" /> Tutorial
                  </Button>
                  {lessonFor(`builtin:${g.id}`) && (
                    <Button asChild variant="outline"><Link to="/learn" search={{ game: g.id }}><Crown className="mr-1 h-4 w-4" /> Lesson</Link></Button>
                  )}
                  <Button asChild><Link {...startOf(`builtin:${g.id}`)}>
                    <Play className="mr-1 h-4 w-4" /> Play
                  </Link></Button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="title-section mb-3">Your saved games</h2>
          {saved.length === 0 ? (
            <EmptyState art="games" title="No saved games yet" line="Design one in the Sandbox and it gets its own tutorial here.">
              <Button asChild variant="outline"><Link to="/sandbox">Open the Sandbox</Link></Button>
            </EmptyState>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
              {saved.map((g) => (
                <div key={g.id} className="prism-panel min-w-0 rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="title-card min-w-0 [overflow-wrap:anywhere]">{g.name}</h3>
                    <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                      {g.design.rows}×{g.design.cols}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2 [overflow-wrap:anywhere]">
                    {g.description || "No description provided."}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => viewSaved(g)}>
                      <BookOpen className="mr-1 h-4 w-4" /> Tutorial
                    </Button>
                    <Button asChild><Link {...startOf(`saved:${g.id}`)}>
                      <Play className="mr-1 h-4 w-4" /> Play
                    </Link></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {open && (
        <TutorialDialog
          gameId={open.gameId}
          gameName={open.gameName}
          tutorial={open.tutorial}
          design={open.design}
          open={true}
          onOpenChange={(o) => { if (!o) setOpen(null); }}
        />
      )}
    </AppShell>
  );
}
