import { BadgePicture } from "@/components/badges/BadgePicture";
import { Row, Section } from "@/components/home/Section";
import { Lock } from "@/components/icons";
import { GameTile } from "@/components/play/GameTile";
import { builtinPost, pageOf } from "@/lib/post";
import { useQuestProgress, type QuestProgress } from "@/quests/progress";
import { chestOf, LEVEL_NAMES, levelsOf, underway, type Quest } from "@/quests/quests";
import { cardsInOrder, closedBy, questsIn, type Realm } from "@/quests/realms";

/** One player against the computer, with something to win on each level. Every realm and every quest
 *  has the same card as any other game: its picture, a line, and what players did with it. */
export function Quests() {
  const progress = useQuestProgress();
  return (
    <Section title="Chess Quests">
      <Row>
        {cardsInOrder().map((it) => (
          <div key={it.id} className="w-44 shrink-0 snap-start sm:w-52">
            {"story" in it ? <RealmTile realm={it} progress={progress} /> : <QuestTile quest={it} progress={progress} />}
          </div>
        ))}
      </Row>
    </Section>
  );
}

function RealmTile({ realm, progress }: { realm: Realm; progress: QuestProgress | null }) {
  const quests = questsIn(realm);
  const won = quests.filter((q) => progress?.won[q.id]?.length).length;
  const post = builtinPost(realm);
  return (
    <GameTile id={realm.id} page={pageOf(post)} name={realm.name} picture={realm.cover} corner="Realm" post={post}
      line={won ? `${won} of ${quests.length} quests won. See the map.` : realm.line} />
  );
}

function QuestTile({ quest, progress }: { quest: Quest; progress: QuestProgress | null }) {
  const won = Object.entries(progress?.won ?? {}).flatMap(([id, levels]) => (levels.length ? [id] : []));
  const first = progress?.sure ? closedBy(quest.id, won, progress.begun)?.first : undefined;
  // What's on this device is known once the page is up, and so is the progress.
  const raid = progress && underway(quest.id);
  const got = levelsOf(quest.id).filter((l) => progress?.won[quest.id]?.includes(l));
  const post = builtinPost(quest);
  return (
    <GameTile id={quest.id} page={pageOf(post)} name={quest.name} picture={quest.cover} post={post} dim={!!first}
      corner={first && <Lock className="my-0.5 h-4 w-4" aria-hidden />}
      line={first ? `Win ${first.name} first.` : raid ? `Carry on: ${LEVEL_NAMES[raid.level]}, turn ${raid.turn}` : quest.line}>
      {got.length > 0 && (
        <span className="-mt-1 flex gap-1.5 px-3 pb-2">
          {got.map((l) => <BadgePicture key={l} badge={chestOf(quest.id, l)} className="h-6 w-6" />)}
        </span>
      )}
    </GameTile>
  );
}
