import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { GameLesson } from "@/components/learn/GameLesson";
import { BUILTIN_GAMES, tutorialForBuiltin } from "@/game/library";
import { lessonFor } from "@/game/lessons";
import { startOf } from "@/lib/playable";
import { markTutorialSeen } from "@/lib/tutorial-state";
import { VariantLooks } from "@/looks/context";

const lessonsOf = (game?: string) => {
  const ours = BUILTIN_GAMES.find((g) => g.id === game), id = `builtin:${game}`, lessons = ours && lessonFor(id);
  return ours && lessons ? { ours, id, lessons } : null;
};

/** The short lesson of one of our games. A first piece used to have lessons here too. Now that's a
 *  sentence to the Wizard, so an old link goes to where pieces are made. */
export const Route = createFileRoute("/learn")({
  validateSearch: (s: Record<string, unknown>): { game?: string } => (typeof s.game === "string" ? { game: s.game } : {}),
  beforeLoad: ({ search }) => { if (!lessonsOf(search.game)) throw redirect({ to: "/pieces/new", replace: true }); },
  head: () => ({ meta: [{ title: "Lesson · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  component: LearnPage,
});

function LearnPage() {
  const { game } = Route.useSearch();
  const navigate = useNavigate();
  const it = lessonsOf(game);
  if (!it) return null;
  const design = it.ours.build();
  return (
    <VariantLooks art={design.art}>
      <GameLesson id={it.id} name={it.ours.name} design={design} guide={tutorialForBuiltin(it.ours)} lessons={it.lessons}
        onStart={() => { markTutorialSeen(it.id); void navigate(startOf(it.id)); }} />
    </VariantLooks>
  );
}
