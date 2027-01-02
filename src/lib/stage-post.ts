import { LEVEL_NAMES, levelsOf, questOf, type Level } from "@/quests/quests";
import { bestLine } from "./leaders";

/** A stage link, not a claim about a score. Results stay in the post's ordinary text. */
export function stageIn(body: string) {
  const match = /(?:^|\n)\[stage:([a-z-]+):(easy|normal|hard|impossible)\](?:\n|$)/.exec(body);
  const quest = match && questOf(match[1]);
  const level = match?.[2] as Level | undefined;
  if (!quest || !level || !levelsOf(quest.id).includes(level)) return { words: body, stage: null };
  return { words: body.replace(match![0], "\n").trim(), stage: { quest, level } };
}
export function stageWords(
  quest: string,
  level: Level,
  best: { turns: number | null; ms: number | null },
) {
  const q = questOf(quest);
  if (!q || !levelsOf(quest).includes(level) || (!best.turns && !best.ms))
    throw new Error("Win this stage and save a record first.");
  return {
    title: `${q.name} · ${LEVEL_NAMES[level]} — beat my best!`,
    result: `My best on ${q.name} (${LEVEL_NAMES[level]}): ${bestLine(best)}.`,
    marker: `[stage:${quest}:${level}]`,
  };
}
