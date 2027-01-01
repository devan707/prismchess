import { artPathFromUrl, artUrlForPath, BLACK_ART, isBlackArt } from "@/lib/art-url";
import { MOST_POST_PICTURES } from "@/lib/post-media";

/**
 * Who may see a player's picture. Everyone sees approved ones. A picture that is
 * still waiting, or was turned down, shows only to its owner and to moderators,
 * who are recognised by a small signed cookie because <img> tags can't sign in.
 */
export const ART_BUCKET = "piece-images";
const COOKIE = "art_pass";
const DAYS = 30;

async function sign(text: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(`art-pass:${process.env.SUPABASE_SERVICE_ROLE_KEY}`),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Let this browser see the signed-in player's own waiting pictures. */
export async function giveArtPass(userId: string): Promise<void> {
  const { setCookie } = await import("@tanstack/react-start/server");
  const body = `${userId}.${Math.floor(Date.now() / 1000) + DAYS * 86400}`;
  setCookie(COOKIE, `${body}.${await sign(body)}`, {
    httpOnly: true, sameSite: "lax", secure: true, path: "/api/public/piece-img", maxAge: DAYS * 86400,
  });
}

/** Take the pass away at sign-out, so the next person on this device doesn't see those pictures. */
export async function dropArtPass(): Promise<void> {
  const { setCookie } = await import("@tanstack/react-start/server");
  setCookie(COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/api/public/piece-img", maxAge: 0 });
}

async function passHolder(cookieHeader: string | null): Promise<string | null> {
  const raw = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(cookieHeader ?? "")?.[1];
  const [userId, until, mac] = decodeURIComponent(raw ?? "").split(".");
  if (!userId || !until || !mac || Number(until) * 1000 < Date.now()) return null;
  const good = await sign(`${userId}.${until}`);
  let diff = good.length ^ mac.length;
  for (let i = 0; i < good.length; i++) diff |= good.charCodeAt(i) ^ (mac.charCodeAt(i) || 0);
  return diff === 0 ? userId : null;
}

export async function isModerator(userId: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [{ data }, { data: me }] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
    supabaseAdmin.from("profiles").select("suspended_until").eq("id", userId).maybeSingle(),
  ]);
  // The same as has_role in the database: no staff rights while suspended.
  if (me?.suspended_until && Date.parse(me.suspended_until) > Date.now()) return false;
  return (data ?? []).some((r) => r.role === "admin" || r.role === "moderator");
}

export async function fileAt(path: string): Promise<Uint8Array | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from(ART_BUCKET).download(path);
  return data ? new Uint8Array(await data.arrayBuffer()) : null;
}

export async function artTable() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin.from("art_uploads");
}

/** Delete the files for good. The records stay for a month, without a picture, so
 *  that uploading and deleting over and over still counts toward the daily limit. */
export async function purge(rows: { id: string; path: string }[]) {
  if (rows.length === 0) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.storage.from(ART_BUCKET).remove(rows.map((r) => r.path));
  await (await artTable()).update({ status: "replaced" }).in("id", rows.map((r) => r.id));
}

/** A deleted post takes its pictures along. */
export async function purgePostPictures(topicId: string) {
  const { data } = await (await artTable()).select("id, path").eq("kind", "post").eq("target_id", topicId).neq("status", "replaced");
  await purge(data ?? []);
}

/** Puts the pictures of a post that everyone may see into the post, in the order they were added. */
export async function showPostPictures(topicId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (await artTable()).select("path").eq("kind", "post").eq("target_id", topicId).eq("status", "approved").order("created_at").limit(MOST_POST_PICTURES);
  const pictures = (data ?? []).map((p, i) => ({ src: artUrlForPath(p.path), alt: `picture ${i + 1} in this post` }));
  const { error } = await supabaseAdmin.from("forum_topics").update({ pictures }).eq("id", topicId);
  if (error) throw new Error("Couldn't add the pictures. Try again.");
}

/** An approved picture's bytes, for drawing share pictures. */
export async function approvedArt(url: string): Promise<Uint8Array | null> {
  const at = artPathFromUrl(url);
  if (!at) return null;
  const { data } = await (await artTable()).select("status").eq("path", at.path).maybeSingle();
  return data?.status === "approved" ? fileAt(at.path) : null;
}

/** Answers the picture address itself. */
export async function serveArt(path: string, cookieHeader: string | null): Promise<Response> {
  const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const { data: row } = await (await artTable()).select("status, kind, owner_id, target_id").eq("path", path).maybeSingle();
  const viewer = row && row.status !== "approved" ? await passHolder(cookieHeader) : null;
  const allowed = row && row.status !== "replaced" && (row.status === "approved"
    || (viewer === row.owner_id && row.status === "pending")
    || (viewer && (await isModerator(viewer))));
  if (!allowed) {
    // Covers and profile pictures simply don't show. A piece has to show up on
    // other people's boards, so it gets its last approved picture or a pawn shape.
    if (row ? row.kind !== "piece" : !/\/(piece-(black-)?)?[0-9a-f-]{36}\.png$/.test(path)) return missing();
    const { data: older } = row
      ? await (await artTable()).select("path").eq("kind", "piece").eq("target_id", row.target_id).eq("status", "approved")
          // Never the White one in place of the Black one, or nobody could tell the sides apart.
          .filter("path", isBlackArt(path) ? "like" : "not.like", `%/${BLACK_ART}-%`)
          .order("created_at", { ascending: false }).limit(1).maybeSingle()
      : { data: null };
    const last = older ? await fileAt(older.path) : null;
    return picture(last ?? Uint8Array.from(atob(STAND_IN), (c) => c.charCodeAt(0)), "image/png", "no-store");
  }
  const bytes = await fileAt(path);
  if (!bytes) return missing();
  // Short, so hiding a picture works within minutes.
  return picture(bytes, path.endsWith(".jpg") ? "image/jpeg" : "image/png",
    row.status === "approved" ? "public, max-age=300" : "private, no-store");
}

function picture(bytes: Uint8Array, type: string, cache: string): Response {
  return new Response(bytes as BodyInit, {
    headers: { "Content-Type": type, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" },
  });
}

const STAND_IN = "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";
