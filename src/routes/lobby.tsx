import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "@/components/icons";
import { menuPicture } from "@/components/menuPicture";
import { AppShell } from "@/components/shell/AppShell";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/lobby")({
  head: () => ({
    meta: [
      { title: "Play: Prism Chess" },
      { name: "description", content: "Play normal chess or a chess variant, against the computer, a friend or someone online." },
    ],
  }),
  component: PlayPage,
});

const DOORS = [
  { to: "/chess" as const, name: "Chess", line: "The game you know, at your speed.", picture: "classic-8" },
  { to: "/variants" as const, name: "Variants", line: "Menagerie, Mini Chess, your saved games.", picture: "menagerie-8" },
];

function PlayPage() {
  return (
    <AppShell>
      <div className="space-y-3">
        <h1 className="px-1 font-display text-2xl font-bold">New Game</h1>
        <div className="grid gap-3 sm:grid-cols-2">
          {DOORS.map((d) => (
            <Link
              key={d.to}
              to={d.to}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="overflow-hidden transition hover:border-foreground/40">
                <img src={menuPicture(d.picture)} alt="" width={600} height={450} className="h-[195px] w-full object-cover object-[50%_45%]" />
                <div className="flex items-center gap-3 border-t px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl font-bold">{d.name}</h2>
                    <p className="text-[13px] text-muted-foreground">{d.line}</p>
                  </div>
                  <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-muted-foreground" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
