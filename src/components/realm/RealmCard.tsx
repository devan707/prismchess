import { Link } from "@tanstack/react-router";
import { BadgePicture } from "@/components/badges/BadgePicture";
import { Section } from "@/components/home/Section";
import { Play } from "@/components/icons";
import { SocialRow } from "@/components/social/SocialRow";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { builtinPost } from "@/lib/post";
import { useQuestProgress } from "@/quests/progress";
import { chestOf, LEVEL_NAMES, levelsOf, underway } from "@/quests/quests";
import { questsIn, waitsFor, type Realm } from "@/quests/realms";
import { RealmTrailer } from "./RealmTrailer";

/** A realm's big card, on Home and on the Play page: its cover, what there is to win, and one button that
 *  goes on where somebody left off. Its quests are only on its map, so the story is played in order. */
export function RealmCard({ realm, heading }: { realm: Realm; heading: string }) {
  const progress = useQuestProgress();
  const quests = questsIn(realm), won = quests.filter((q) => progress?.won[q.id]?.length).map((q) => q.id);
  // In the middle of a level it leads straight back into it. Otherwise to the map, which tells the story in between.
  const next = progress && quests.find((q) => !won.includes(q.id) && !waitsFor(realm, q.id, won, progress.begun));
  const raid = progress && next && underway(next.id);
  const begun = won.length > 0 || !!raid, last = quests.at(-1)!;
  const map = { to: "/realms/$id", params: { id: realm.id } } as const;
  return (
    <Section title={heading}>
      <Card className="overflow-hidden p-0 lg:grid lg:grid-cols-[7fr_5fr]">
        <Link {...map} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          <img src={realm.title} alt={realm.subtitle ? `${realm.name}: ${realm.subtitle}` : realm.name} loading="lazy" width={1200} height={675} className="block h-auto w-full lg:h-full lg:object-cover" />
        </Link>
        <div className="flex flex-col gap-3 p-4 lg:justify-center lg:p-6">
          <p className="text-sm lg:text-base">The light is gone, and you wake up in a cell. {quests.length} levels, one story, from the dungeon to the castle roof.</p>
          <div className="flex items-center gap-3">
            <span className="flex shrink-0 -space-x-2">{levelsOf(last.id).map((l) => <BadgePicture key={l} badge={chestOf(last.id, l)} className="h-9 w-9" />)}</span>
            <p className="text-sm text-muted-foreground">Every win brings a prize for your page, and shards. Each difficulty has its own.</p>
          </div>
          <div className="grid gap-2 sm:flex">
            {raid
              ? <Button asChild className="sm:flex-1"><Link to="/quests/$id" params={{ id: next!.id }}><Play /> Continue {next!.name}</Link></Button>
              : <Button asChild className="sm:flex-1"><Link {...map}><Play /> {!begun ? "Begin the story" : next ? "Continue the story" : "Play a level again"}</Link></Button>}
            {begun && <Button asChild variant="outline"><Link {...map}>See the map</Link></Button>}
            {realm.id === "dark-prism" && <RealmTrailer />}
          </div>
          {begun && (
            <p className="text-sm text-muted-foreground">
              {raid ? `You're on ${LEVEL_NAMES[raid.level]}. ` : ""}{won.length} of {quests.length} levels won. Replay any of them on the map, on any difficulty.
            </p>
          )}
          <SocialRow post={builtinPost(realm)} className="-mx-2 -mb-2" />
        </div>
      </Card>
    </Section>
  );
}
