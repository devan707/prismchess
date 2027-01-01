// Server-only. Reads the leaderboards. Who may be on them is decided in the database, in on_boards().
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { badgesByPlayer, levelsByPlayer } from "@/lib/badges.functions";
import { RANKED_REALM, SHOWS_AT, STAFF_TOO, type BoardId, type Fastest, type Leader } from "@/lib/leaders";
import { uploadedPictures, publicProfiles } from "@/lib/public-profiles.server";
import { chestId, levelsOf, type Level } from "@/quests/quests";
import { questsIn, realmOf } from "@/quests/realms";

interface Ranked { place: number; user_id: string; score: number; more: number | null; total?: number }

/** One badge for each level of each quest in the realm. */
const prizes = () => questsIn(realmOf(RANKED_REALM)!).flatMap((q) => levelsOf(q.id).map((l) => chestId(q.id, l)));

/** The names, and for a reader with an account their pictures, badges and levels. Somebody they blocked is left out. */
async function dressed(rows: Ranked[], me: string | null): Promise<Leader[]> {
  const ids = rows.map((r) => r.user_id);
  const [names, pictures, badges, levels, blocked] = await Promise.all([
    publicProfiles(ids),
    me ? uploadedPictures(ids) : new Map<string, string>(),
    me ? badgesByPlayer(db, ids) : ({} as Awaited<ReturnType<typeof badgesByPlayer>>),
    me ? levelsByPlayer(db, ids) : ({} as Awaited<ReturnType<typeof levelsByPlayer>>),
    me ? db.from("blocks").select("blocked_id").eq("blocker_id", me).then((r) => new Set((r.data ?? []).map((b) => b.blocked_id))) : new Set<string>(),
  ]);
  return rows.flatMap((r) => {
    const p = names.get(r.user_id);
    if (!p || blocked.has(r.user_id)) return [];
    const name = p.display_name || p.username;
    return [{
      place: r.place, score: r.score, more: r.more, me: r.user_id === me,
      player: me
        ? { id: p.id, username: p.username, name, avatar: p.avatar, avatar_url: pictures.get(p.id) ?? null, ...badges[p.id], level: levels[p.id] ?? 1 }
        : { id: null, username: null, name, avatar: null, avatar_url: null },
    }];
  });
}

async function ranked(board: BoardId, me: string | null, most: number): Promise<Ranked[]> {
  const { data, error } = await db.rpc("leaders", { _board: board, _badges: board === "quests" ? prizes() : [], _me: me as string, _most: most, _staff: STAFF_TOO });
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** The first of one board, and the reader wherever they stand. Undefined while it's too small to show. */
export async function readBoard(board: BoardId, me: string | null, most: number): Promise<Leader[] | undefined> {
  const rows = await ranked(board, me, most);
  return (rows[0]?.total ?? 0) >= SHOWS_AT[board] ? dressed(rows, me) : undefined;
}

export async function readFastest(quest: string, level: Level, by: Fastest, me: string | null): Promise<Leader[]> {
  if (((await ranked("quests", null, 1))[0]?.total ?? 0) < SHOWS_AT.quests || !prizes().includes(chestId(quest, level))) return [];
  const { data, error } = await db.rpc("quest_best", { _quest: quest, _level: level, _by: by, _me: me as string, _staff: STAFF_TOO });
  if (error) throw new Error(error.message);
  return dressed(data ?? [], me);
}

export async function playerCounts(): Promise<{ players: number; online: number }> {
  const { data, error } = await db.rpc("player_counts").single();
  if (error) throw new Error(error.message);
  return data;
}

/** For staff: every number, shown to players or not. */
export async function boardSizes(): Promise<Record<keyof typeof SHOWS_AT, number>> {
  const [points, makers, quests, counts] = await Promise.all([ranked("points", null, 1), ranked("makers", null, 1), ranked("quests", null, 1), playerCounts()]);
  const size = (rows: Ranked[]) => rows[0]?.total ?? 0;
  return { points: size(points), makers: size(makers), quests: size(quests), ...counts };
}

export async function hidesStats(me: string): Promise<boolean> {
  const { data } = await db.from("profiles").select("show_stats").eq("id", me).maybeSingle();
  return data?.show_stats === false;
}
