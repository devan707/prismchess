import { Link } from "@tanstack/react-router";
import { ChevronRight } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { useQuestProgress } from "@/quests/progress";
import { questsIn, type Realm } from "@/quests/realms";

/** The way to a realm's map, on the Play page. */
export function RealmCard({ realm }: { realm: Realm }) {
  const progress = useQuestProgress();
  const quests = questsIn(realm);
  const won = quests.filter((q) => progress?.won[q.id]?.length).length;
  return (
    <Card className="overflow-hidden transition hover:border-foreground/40 sm:col-span-2">
      <Link to="/realms/$id" params={{ id: realm.id }} className="flex items-center gap-3 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <img src={realm.cover} alt="" loading="lazy" className="aspect-[4/3] w-24 shrink-0 rounded-sm object-cover" />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{realm.name}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {won ? `${won} of ${quests.length} quests won. See the map.` : "The map of the whole story, quest by quest."}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </Card>
  );
}
