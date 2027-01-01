import { Row, Section } from "@/components/home/Section";
import { GameTile } from "@/components/play/GameTile";
import { RealmCard } from "@/components/realm/RealmCard";
import { builtinPost, pageOf } from "@/lib/post";
import { questsAlone, REALMS } from "@/quests/realms";

/** One player against the computer. A realm has one big card, and its quests are on its map, played in order.
 *  A quest in no realm has the same card as any other game. */
export function Quests() {
  const alone = questsAlone();
  return (
    <>
      {REALMS.map((r) => <RealmCard key={r.id} realm={r} heading="Chess Quests" />)}
      {alone.length > 0 && (
        <Section title="More quests">
          <Row>
            {alone.map((q) => (
              <div key={q.id} className="w-44 shrink-0 snap-start sm:w-52">
                <GameTile id={q.id} page={pageOf(builtinPost(q))} name={q.name} picture={q.cover} post={builtinPost(q)} line={q.line} />
              </div>
            ))}
          </Row>
        </Section>
      )}
    </>
  );
}
