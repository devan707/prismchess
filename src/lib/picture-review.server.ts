// Server-only. What happens to a player's picture after the automatic check, or a person, has looked at it.
import { artTable, fileAt, purge, showPostPictures } from "./art.server";
import { artUrlForPath } from "./art-url";
import type { ArtKind, ArtStatus } from "./art.functions";
import { checkPicture } from "./picture-check.server";
import { KINDS, LOST_AFTER, nextTry, type Verdict } from "./picture-verdict";

const DAY = 86_400;
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;
const typeOf = (path: string) => (path.endsWith(".jpg") ? "image/jpeg" : "image/png") as "image/jpeg" | "image/png";

export type ArtRow = { id: string; owner_id: string; kind: ArtKind; target_id: string; path: string; failed_checks: number };

/** A new picture counts as unchecked until its check comes back, even if the server stops halfway. */
export const checkIsDue = () => new Date(Date.now() + LOST_AFTER * 60_000).toISOString();

const written = (v: Verdict) => ({ verdict: v.answer, verdict_kind: v.kind, verdict_reason: v.reason, looks_like: v.looksLike });

/** A cover just became visible: show it, and delete the one it replaces. */
export async function showCover(gameId: string, artId: string, path: string) {
  const { error } = await (await admin()).from("published_games").update({ cover_url: artUrlForPath(path) }).eq("id", gameId);
  if (error) throw new Error(error.message);
  const { data: old } = await (await artTable()).select("id, path").eq("kind", "cover").eq("target_id", gameId)
    .eq("status", "approved").neq("id", artId);
  await purge(old ?? []);
}

/** What the picture is for, in words, and where its owner can go from there. */
export async function whatFor(row: Pick<ArtRow, "kind" | "target_id">): Promise<{ name: string; link: string }> {
  const db = await admin();
  if (row.kind === "cover") {
    const { data } = await db.from("published_games").select("name").eq("id", row.target_id).maybeSingle();
    return { name: data ? `"${data.name}"` : "your game", link: "/create" };
  }
  if (row.kind === "piece") {
    const { data } = await db.from("custom_pieces").select("name").eq("id", row.target_id).maybeSingle();
    return { name: data ? `"${data.name}"` : "your piece", link: "/create" };
  }
  if (row.kind === "post") {
    const { data } = await db.from("forum_topics").select("id, title").eq("id", row.target_id).maybeSingle();
    return { name: data ? `"${data.title}"` : "your post", link: data ? `/forum/${data.id}` : "/create" };
  }
  return row.kind === "look" ? { name: "a piece in your game", link: "/create" } : { name: "your profile", link: "/profile" };
}

/** Where its owner can have the Wizard draw another one, or null where he doesn't draw. */
export async function drawAnother(row: Pick<ArtRow, "kind" | "target_id">): Promise<string | null> {
  const db = await admin();
  const at = row.kind === "piece" ? await db.from("custom_pieces").select("slug").eq("id", row.target_id).maybeSingle()
    : row.kind === "cover" ? await db.from("published_games").select("slug").eq("id", row.target_id).maybeSingle() : null;
  if (!at?.data?.slug) return null;
  return row.kind === "piece" ? `/pieces/${at.data.slug}/edit#look` : `/g/${at.data.slug}#cover`;
}

export async function tellPictureIsUp(row: Pick<ArtRow, "owner_id" | "kind" | "target_id">) {
  const { name, link } = await whatFor(row);
  await (await admin()).from("notifications").insert({
    user_id: row.owner_id, kind: "art_reviewed", title: "Your picture is up", body: `Everyone can now see your picture for ${name}.`, link,
  });
}

/** One note in each moderator's bell, not one for every picture. */
export async function tellModerators() {
  const db = await admin();
  const { data: mods } = await db.from("user_roles").select("user_id").in("role", ["admin", "moderator"]);
  for (const id of new Set((mods ?? []).map((m) => m.user_id))) {
    const { count } = await db.from("notifications").select("id", { count: "exact", head: true })
      .eq("user_id", id).eq("kind", "art_waiting").is("read_at", null);
    if (!count) {
      await db.from("notifications").insert({
        user_id: id, kind: "art_waiting", title: "Pictures to look at",
        body: "The automatic check left them for you, and says why. They stay hidden from other players unless you approve them.", link: "/admin/art",
      });
    }
  }
}

/** Off until the limits table says how many it may turn down in a day. */
async function mayTurnDown(): Promise<boolean> {
  const { limitFor, withinLimit } = await import("./rate-limit.server");
  const most = await limitFor("pictures_turned_down", DAY);
  return !!most && (await withinLimit("pictures-turned-down", most, DAY));
}

/** Check a waiting picture, write down the answer, and act on it. `again` when it's a new
 *  try after a check that failed: the player isn't there to see it pass, so they get a note. */
export async function checkAndSettle(row: ArtRow, bytes: Uint8Array, again = false): Promise<{ status: ArtStatus; why: string | null }> {
  const v = await checkPicture(bytes, typeOf(row.path));
  // Only ever a picture that still waits: a newer one may have replaced it, or a person decided.
  const settle = async (fields: Record<string, unknown>) => {
    const { data, error } = await (await artTable()).update({ ...written(v), next_check_at: null, ...fields } as never)
      .eq("id", row.id).eq("status", "pending").select("id").maybeSingle();
    if (error) throw new Error(error.message);
    return !!data;
  };
  const why = v.answer === "failed" ? "failed" : v.kind;
  const now = new Date().toISOString();

  if (v.answer === "fine") {
    if (!(await settle({ status: "approved", reviewed_at: now }))) return { status: "pending", why: null };
    if (row.kind === "cover") await showCover(row.target_id, row.id, row.path);
    if (again) {
      if (row.kind === "post") await showPostPictures(row.target_id);
      await tellPictureIsUp(row);
    }
    return { status: "approved", why: null };
  }
  if (v.answer === "no" && (await mayTurnDown())) {
    if (!(await settle({ status: "rejected", reviewed_at: now }))) return { status: "pending", why };
    const { name } = await whatFor(row);
    await (await admin()).from("notifications").insert({
      user_id: row.owner_id, kind: "art_reviewed", title: "Your picture isn't up",
      body: `Our automatic check saw ${v.kind ? KINDS[v.kind].seen : "something we don't allow"} in your picture for ${name}. Did it get that wrong? Tap here and a person will look.`,
      link: `/house-rules?picture=${row.id}`,
    });
    return { status: "rejected", why };
  }
  const tries = row.failed_checks + (v.answer === "failed" ? 1 : 0);
  const next = v.answer === "failed" ? nextTry(tries) : null;
  if ((await settle({ failed_checks: tries, next_check_at: next })) && !next) await tellModerators();
  return { status: "pending", why };
}

/** Every few minutes: another go at checks that failed or never came back. */
export async function retryFailedChecks(): Promise<number> {
  const now = new Date().toISOString();
  const { data } = await (await artTable()).select("id, owner_id, kind, target_id, path, failed_checks, next_check_at")
    .eq("status", "pending").lte("next_check_at", now).order("next_check_at").limit(5);
  const done = await Promise.all((data ?? []).map(async (found) => {
    // Taken by moving its time on, so two runs at once don't check it twice.
    const { data: mine } = await (await artTable()).update({ next_check_at: checkIsDue() })
      .eq("id", found.id).eq("status", "pending").eq("next_check_at", found.next_check_at!).select("id").maybeSingle();
    if (!mine) return false;
    const bytes = await fileAt(found.path);
    if (!bytes) {
      await (await artTable()).update({ next_check_at: null }).eq("id", found.id);
      return false;
    }
    await checkAndSettle(found as ArtRow, bytes, true);
    return true;
  }));
  return done.filter(Boolean).length;
}

/** For staff: ask the check once more and write down what it says now. Nothing else changes. */
export async function askCheckAgain(id: string) {
  const { data: row } = await (await artTable()).select("path").eq("id", id).neq("status", "replaced").maybeSingle();
  const bytes = row && (await fileAt(row.path));
  if (!bytes) throw new Error("That picture is gone.");
  const v = await checkPicture(bytes, typeOf(row.path));
  // A failed try doesn't wipe out an earlier answer.
  if (v.answer === "failed") throw new Error(`The check didn't run: ${v.reason}.`);
  const { error } = await (await artTable()).update({ ...written(v), next_check_at: null }).eq("id", id);
  if (error) throw new Error(error.message);
  return v;
}
