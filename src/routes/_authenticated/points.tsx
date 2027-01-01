import { createFileRoute } from "@tanstack/react-router";
import { Bot, Hammer, Heart, MessageSquare, Play, Swords, type LucideIcon } from "@/components/icons";
import { Shard, Shards as Amount } from "@/components/levels/Shards";
import { LevelTag } from "@/components/levels/LevelTag";
import { AppShell } from "@/components/shell/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LEVEL_POINTS, POINTS } from "@/lib/levels";
import { useChest } from "@/components/pieces/maker/Chest";
import { chestPicture } from "@/components/give/chests";
import { useGiving } from "@/components/give/GiveLink";
import { CommunityChest } from "@/components/pieces/maker/CommunityChest";
import { TwoKinds } from "@/components/pieces/maker/TwoKinds";
import sharedChest from "@/assets/shards/community-chest.webp";
import wizardFace from "@/assets/wizard/face.webp";
import woodChest from "@/quests/frame/img/chest-easy.webp";
import { count, FREE, inChest, PRICES, SHARD_REWARDS, SHARDS, levelShards } from "@/lib/shards";

export const Route = createFileRoute("/_authenticated/points")({
  head: () => ({ meta: [{ title: "Points and shards · Prism Chess" }, { name: "robots", content: "noindex" }] }),
  // The address by itself opens the prices. That's the one players get to see in the forum.
  validateSearch: (s: Record<string, unknown>): { show?: "shards" | "points" } => (s.show === "shards" || s.show === "points" ? { show: s.show } : {}),
  component: PointsPage,
});

const WAYS: { title: string; limit: string; rows: [LucideIcon, string, number][] }[] = [
  { title: "From other players", limit: "no limit", rows: [[Play, "Someone plays your game or piece", POINTS.play], [Heart, "Someone likes your game or piece", POINTS.like]] },
  { title: "From you", limit: `up to ${POINTS.bigDay} a day`, rows: [[Hammer, "Share a piece or a game", POINTS.share], [Swords, "Finish a game with a person", POINTS.person]] },
  { title: "Small things", limit: `up to ${POINTS.smallDay} a day`, rows: [[Bot, "Finish a game with the computer", POINTS.computer], [MessageSquare, "Comment, reply or start a topic", POINTS.talk]] },
];

function PointsPage() {
  const { show } = Route.useSearch(), navigate = Route.useNavigate();
  return (
    <AppShell title="Points and shards" back="/more">
      <Tabs value={show ?? "shards"} onValueChange={(v) => void navigate({ search: { show: v === "shards" ? "shards" : "points" }, replace: true })} className="space-y-5">
        <TabsList><TabsTrigger value="points">Points</TabsTrigger><TabsTrigger value="shards">Shards</TabsTrigger></TabsList>
        <TabsContent value="points"><Points /></TabsContent>
        <TabsContent value="shards"><Shards /></TabsContent>
      </Tabs>
    </AppShell>
  );
}

const STEPS = [
  { picture: sharedChest, when: "On the 1st of each month", line: `We fill the community chest up to ${count(SHARDS.community)} shards. In between, players fill it.` },
  { picture: woodChest, when: "Every week", line: `It fills your own chest back up, ${SHARDS.days} days after you first use some.` },
  { picture: wizardFace, when: "Any time", line: "You use your shards when the AI makes something for you." },
];

function Shards() {
  const { chest } = useChest();
  return (
    <div className="space-y-6">
      {chest && (
        <div className="flex items-center gap-3 px-1">
          <img src={chestPicture(chest.size)} alt="" width={56} height={56} className="h-14 w-14 shrink-0" />
          <p className="text-[0.95rem] tabular-nums"><b className="block font-display text-xl leading-tight"><Shard className="mr-1.5" />{count(inChest(chest))} shards</b>in your chest now</p>
        </div>
      )}
      {chest && <TwoKinds chest={chest} />}
      <p className="px-1 text-sm text-muted-foreground">Shards of light pay for what the AI makes for you. {FREE}</p>
      {chest && <CommunityChest shards={chest.community} mine title="h2" />}
      <section>
        <h2 className="title-section mb-2">How it works</h2>
        <ol className="prism-panel divide-y rounded-xl border">
          {STEPS.map(({ picture, when, line }) => (
            <li key={when} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <img src={picture} alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
              <span className="min-w-0 flex-1"><b className="block font-semibold">{when}</b>{line}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 px-1 text-sm text-muted-foreground">The AI costs us money each time, so all players share one chest.</p>
      </section>
      <List title="What they're for" rows={[...PRICES]} />
      <List title="How to get them" rows={SHARD_REWARDS.map((r) => ({ ...r, plus: true }))} />
    </div>
  );
}

function List({ title, rows }: { title: string; rows: { what: string; n?: number; line?: string; plus?: boolean }[] }) {
  return (
    <section>
      <h2 className="title-section mb-2">{title}</h2>
      <ul className="prism-panel divide-y rounded-xl border">
        {rows.map((r) => (
          <li key={r.what} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm">
            <span className="min-w-0 flex-1">{r.what}{r.line && <span className="block text-xs text-muted-foreground">{r.line}</span>}</span>
            {r.n !== undefined && <b className="text-base font-semibold"><Amount n={r.n} plus={r.plus} /></b>}
          </li>
        ))}
      </ul>
    </section>
  );
}

const GIVING: (typeof WAYS)[number] = { title: "For everyone", limit: "once a week", rows: [[Heart, "Give to the community chest", POINTS.give]] };

function Points() {
  const { giving } = useGiving();
  return (
      <div className="space-y-6">
        {(giving?.on ? [...WAYS, GIVING] : WAYS).map(({ title, limit, rows }) => (
          <section key={title}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="title-section">{title}</h2>
              <span className="shrink-0 px-1 text-sm text-muted-foreground">{limit}</span>
            </div>
            <ul className="prism-panel divide-y rounded-xl border">
              {rows.map(([Icon, what, points]) => (
                <li key={what} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm">
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1">{what}</span>
                  <b className="text-base font-semibold tabular-nums">{points}</b>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2 className="title-section mb-2">Points for each level</h2>
          <ul className="prism-panel grid grid-cols-2 gap-x-2 gap-y-4 rounded-xl border p-4 min-[380px]:grid-cols-3">
            {LEVEL_POINTS.slice(1).map((points, i) => (
              <li key={points} className="text-sm font-semibold tabular-nums"><span className="flex items-center gap-2"><LevelTag level={i + 2} /> {points.toLocaleString()}</span><span className="mt-1 block text-xs font-normal text-muted-foreground"><Amount n={levelShards(i + 2)} plus /></span></li>
            ))}
          </ul>
          <p className="mt-3 px-1 text-sm text-muted-foreground">Levels never go down, and losing a game costs nothing. Higher levels get their ideas looked at first.</p>
        </section>
      </div>
  );
}
