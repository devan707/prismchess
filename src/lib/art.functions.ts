import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import type { PieceDef } from "@/game/types";
import { artPathFromUrl, artUrlForPath, isBlackArt } from "@/lib/art-url";
import { POST_PICTURE_SIZE } from "@/lib/post-media";
import { playerNote, staffLine, wizardDraws, type Answer } from "@/lib/picture-verdict";
import { helpNotNow, SHARDS } from "@/lib/shards";
import { firstCoverFree } from "@/lib/cover-offer";

/**
 * Players' own pictures: pieces, game covers, profile pictures, looks for a
 * normal piece in one of their games, and pictures in their forum posts.
 *
 * A new picture works for its owner straight away. Everyone else sees it once the
 * automatic check says it's fine, or a moderator approves it on /admin/art. Every
 * kind goes through uploadArt, so the same checks hold for all of them.
 */
const Kind = z.enum(["piece", "cover", "avatar", "look", "post"]);
export type ArtKind = z.infer<typeof Kind>;
export type ArtStatus = "pending" | "approved" | "rejected";
type Row = { id: string; owner_id: string; kind: ArtKind; target_id: string; path: string; status: ArtStatus; created_at: string };

const RULES: Record<ArtKind, { type: "image/png" | "image/jpeg"; width: number; height: number }> = {
  piece: { type: "image/png", width: 300, height: 300 },
  cover: { type: "image/jpeg", width: 1200, height: 630 },
  avatar: { type: "image/jpeg", width: 512, height: 512 },
  look: { type: "image/png", width: 300, height: 300 },
  // Any shape, up to this big.
  post: { type: "image/jpeg", width: POST_PICTURE_SIZE, height: POST_PICTURE_SIZE },
};
const MAX_BYTES = 1_000_000;
const MAX_A_DAY = 20;
/** Used when the limits table has no number for it. */
const MAX_WAITING = 10;

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

/** Two pictures of one piece stand as well as the worse of them. */
const BAD: ArtStatus[] = ["approved", "pending", "rejected"];
const worse = <T extends { status: ArtStatus }>(rows: T[]): T => rows.reduce((a, b) => (BAD.indexOf(b.status) > BAD.indexOf(a.status) ? b : a));

/** Put a picture on a piece (or take it off), also inside its maker's own
 *  published games, the same way editing the piece does. */
async function setPieceArt(pieceId: string, path: string | null, black?: string) {
  const db = await admin();
  const { data: piece } = await db.from("custom_pieces").select("author_id, def").eq("id", pieceId).maybeSingle();
  if (!piece) return;
  const { imageUrl: _url, look, ...plain } = (piece.def ?? {}) as unknown as PieceDef;
  const url = path ? artUrlForPath(path) : null;
  // A look from the library would win over the picture, so a picture replaces it. With one for each
  // side, the look holds both, and the White one is there for everything that shows a single picture.
  const def: PieceDef = !url ? { ...plain, ...(look && look.from !== "upload" ? { look } : {}) }
    : { ...plain, imageUrl: url, ...(black ? { look: { from: "upload" as const, white: url, black: artUrlForPath(black) } } : {}) };
  const { error } = await db.from("custom_pieces")
    .update({ def: def as unknown as NonNullable<Json>, image_path: path, image_url: url }).eq("id", pieceId);
  if (error) throw new Error(error.message);
  const { data: games } = await db.from("published_games").select("id, design").eq("author_id", piece.author_id);
  for (const g of games ?? []) {
    const design = g.design as unknown as { customPieces?: PieceDef[] } | null;
    if (!design?.customPieces?.some((c) => c.id === def.id)) continue;
    const customPieces = design.customPieces.map((c) => (c.id === def.id ? def : c));
    await db.from("published_games").update({ design: { ...design, customPieces } as unknown as NonNullable<Json> }).eq("id", g.id);
  }
}

export const uploadArt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("No picture was sent.");
    const meta = z.object({
      kind: Kind,
      targetId: z.string().uuid().nullable(),
    }).parse({ kind: input.get("kind"), targetId: input.get("targetId") || null });
    // Ticked under the picture, see OwnWork. A page opened before there was a tick box doesn't send it.
    if (input.get("own") !== "yes") throw new Error("Reload this page, then tick that you made the picture or may use it.");
    const file = input.get("file");
    if (!(file instanceof File)) throw new Error("No picture was sent.");
    // The same piece for Black, when it has a picture of its own.
    const black = meta.kind === "piece" || meta.kind === "look" ? input.get("black") : null;
    // The price of a drawing holds its check already.
    return { ...meta, files: [file, ...(black instanceof File ? [black] : [])], drawn: input.get("drawn") === "1" };
  })
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { artTable, ART_BUCKET, giveArtPass, isModerator, purge } = await import("@/lib/art.server");
    const db = await admin();

    const { data: me } = await db.from("profiles")
      .select("username, onboarded, age_confirmed, suspended_until").eq("id", userId).maybeSingle();
    // While someone sets up a new account the 13+ box is ticked but not saved yet,
    // so a profile picture may come before it. It still needs approval to show.
    if (context.claims?.is_anonymous || !me || (data.kind !== "avatar" && !(me.onboarded && me.age_confirmed))) {
      throw new Error("Finish setting up your account to add pictures.");
    }
    if (me.suspended_until && new Date(me.suspended_until).getTime() > Date.now()) {
      throw new Error("Your account can't add pictures right now.");
    }
    const mod = await isModerator(userId);

    // It has to be theirs. One for a post stays with its owner until the post is there.
    const personal = data.kind === "avatar" || data.kind === "look" || data.kind === "post";
    const targetId = personal ? userId : data.targetId;
    if (!targetId) throw new Error("Nothing to put the picture on.");
    if (!personal) {
      const { data: target } = await db.from(data.kind === "piece" ? "custom_pieces" : "published_games")
        .select("author_id").eq("id", targetId).maybeSingle();
      if (!target || (target.author_id !== userId && !mod)) throw new Error("You can only change your own pictures.");
    }

    const table = await artTable();
    if (!mod) {
      const since = new Date(Date.now() - 86_400_000).toISOString();
      const [{ count: today }, { count: waiting }] = await Promise.all([
        table.select("id", { count: "exact", head: true }).eq("owner_id", userId).gte("created_at", since),
        (await artTable()).select("id", { count: "exact", head: true }).eq("owner_id", userId).eq("status", "pending"),
      ]);
      if ((today ?? 0) >= MAX_A_DAY) throw new Error("That's a lot of pictures for one day. Try again tomorrow.");
      const { limitFor } = await import("@/lib/rate-limit.server");
      if ((waiting ?? 0) >= ((await limitFor("pictures_waiting", 86_400)) ?? MAX_WAITING)) throw new Error("You have a lot of pictures waiting for us to look at. Give us a little time.");
    }

    const rule = RULES[data.kind];
    if (data.files.some((f) => f.size > MAX_BYTES)) throw new Error("That picture is too big.");
    const { checkImage } = await import("@/lib/image-check");
    const imgs = await Promise.all(data.files.map(async (f) => {
      const img = checkImage(new Uint8Array(await f.arrayBuffer()));
      if (!img || img.type !== rule.type || (data.kind === "post" ? img.width > rule.width || img.height > rule.height : img.width !== rule.width || img.height !== rule.height)) {
        throw new Error("We couldn't read that picture. Try another one.");
      }
      return img;
    }));

    // The check costs a shard. A chest that can't be reached never keeps anyone from saving.
    let back = async () => {};
    const { data: coverGame, error: coverError } = data.kind === "cover"
      ? await db.from("published_games").select("first_cover_at").eq("id", targetId).maybeSingle()
      : { data: null, error: null };
    if (coverError) throw new Error(coverError.message);
    const freeCover = data.kind === "cover" && !!coverGame && firstCoverFree(coverGame.first_cover_at);
    if (!mod && !data.drawn && !freeCover) {
      const { giveBack, spend } = await import("@/lib/shards.server");
      const price = SHARDS.picture * imgs.length;
      const got = await spend(userId, price).catch(() => null);
      if (got && !got.paid) throw new Error(helpNotNow(price, got));
      if (got?.paid) { const paid = got.paid; back = async () => { await giveBack(userId, paid).catch((e) => console.warn("[pictures] shard not returned:", (e as Error).message)); }; }
    }

    // A fresh address every time, so an approved picture can never be swapped. Both sides of a piece
    // go in together or not at all, and each is checked by itself.
    const { checkAndSettle, checkIsDue, showCover } = await import("@/lib/picture-review.server");
    const rows: { id: string; path: string; bytes: Uint8Array }[] = [];
    for (const [side, img] of imgs.entries()) {
      const path = `${userId}/${side ? `${data.kind}-black` : data.kind}-${crypto.randomUUID()}.${img.ext}`;
      const { error: upErr } = await db.storage.from(ART_BUCKET).upload(path, img.bytes, { contentType: img.type, upsert: false });
      const { data: row, error } = upErr ? { data: null, error: upErr } : await (await artTable()).insert({
        owner_id: userId, kind: data.kind, target_id: targetId, path, status: mod ? "approved" : "pending", bytes: img.bytes.length,
        ...(mod ? { reviewed_by: userId, reviewed_at: new Date().toISOString() } : { next_check_at: checkIsDue() }),
      }).select("id").single();
      if (error || !row) {
        if (!upErr) await db.storage.from(ART_BUCKET).remove([path]);
        await purge(rows);
        await back();
        throw new Error("The picture didn't upload. Try again.");
      }
      rows.push({ id: row.id as string, path, bytes: img.bytes });
    }
    const [first, second] = rows;

    if (data.kind === "piece") await setPieceArt(targetId, first.path, second?.path);

    // Earlier tries nobody approved have no use any more. Same for old profile pictures.
    // A look belongs to one design, and the player's other games still use the others.
    // Each picture in a post counts by itself.
    if (data.kind !== "look" && data.kind !== "post") {
      let old = (await artTable()).select("id, path").eq("kind", data.kind).eq("target_id", targetId).not("id", "in", `(${rows.map((r) => r.id).join(",")})`).neq("status", "replaced");
      if (data.kind !== "avatar") old = old.neq("status", "approved");
      await purge((await old).data ?? []);
    }

    let all: { id: string; status: ArtStatus; why: string | null }[] = rows.map((r) => ({ id: r.id, status: "approved", why: null }));
    if (mod) {
      if (data.kind === "cover") await showCover(targetId, first.id, first.path);
    } else {
      all = await Promise.all(rows.map(async ({ id, path, bytes }) => ({
        id, ...(await checkAndSettle({ id, owner_id: userId, kind: data.kind, target_id: targetId, path, failed_checks: 0 }, bytes)),
      })));
    }
    // Nothing was checked, so nothing is paid.
    if (all.every((r) => r.why === "failed")) await back();
    await giveArtPass(userId);
    const { id, status, why } = worse(all);
    return { id, url: artUrlForPath(first.path), ...(second ? { black: artUrlForPath(second.path) } : {}), status, why, again: status === "rejected" ? id : null };
  });

/** Where the owner's newest picture for a piece, game or profile stands. */
export const getMyArt = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ kind: Kind, targetId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { artTable, giveArtPass } = await import("@/lib/art.server");
    const { data: rows } = await (await artTable()).select("id, path, status, verdict, verdict_kind, reviewed_by, second_look_at")
      .eq("kind", data.kind).eq("target_id", data.targetId).eq("owner_id", context.userId).neq("status", "replaced")
      .order("created_at", { ascending: false }).limit(2);
    // Black goes in right after White, so it only counts when it's the newest one.
    const [newest, before] = rows ?? [], pair = !!newest && !!before && isBlackArt(newest.path) && !isBlackArt(before.path);
    if (!newest) return null;
    await giveArtPass(context.userId);
    const row = pair ? worse([before, newest].map((r) => ({ ...r, status: r.status as ArtStatus }))) : newest;
    const status = row.status as ArtStatus;
    return { url: artUrlForPath((pair ? before : newest).path), status, why: whyHeld(row), again: mayAskAgain(row) ? row.id : null };
  });

/** Why it's held, as one of our own kinds. The check's own words never leave the staff page. */
const whyHeld = (r: { verdict: string | null; verdict_kind: string | null }) => (r.verdict === "failed" ? "failed" : r.verdict === "fine" ? null : r.verdict_kind);
/** Only when the check turned it down by itself, and only once. */
const mayAskAgain = (r: { status: string; reviewed_by: string | null; second_look_at: string | null }) =>
  r.status === "rejected" && !r.reviewed_by && !r.second_look_at;

/** What the page behind "Your picture isn't up" shows. */
export const getTurnedDown = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { artTable } = await import("@/lib/art.server");
    const { data: row } = await (await artTable()).select("kind, target_id, status, verdict, verdict_kind, reviewed_by, second_look_at")
      .eq("id", data.id).eq("owner_id", context.userId).neq("status", "replaced").maybeSingle();
    if (!row) return null;
    const { drawAnother, whatFor } = await import("@/lib/picture-review.server");
    const { name } = await whatFor({ kind: row.kind as ArtKind, target_id: row.target_id });
    // A look doesn't say which game or piece it was for, so there is no page that opens the drawing.
    const wizard = wizardDraws(row.kind) && !!(await drawAnother({ kind: row.kind as ArtKind, target_id: row.target_id }));
    return { name, status: row.status as ArtStatus, why: whyHeld(row), mayAsk: mayAskAgain(row), asked: !!row.second_look_at, wizard };
  });

/** The player thinks the check got it wrong. The picture waits for a person, who has the last word. */
export const askSecondLook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { artTable, giveArtPass } = await import("@/lib/art.server");
    const { data: asked } = await (await artTable()).update({ status: "pending", second_look_at: new Date().toISOString() })
      .eq("id", data.id).eq("owner_id", context.userId).eq("status", "rejected").is("reviewed_by", null).is("second_look_at", null)
      .select("id").maybeSingle();
    if (!asked) throw new Error("Someone has already looked at that picture.");
    await (await import("@/lib/picture-review.server")).tellModerators();
    await giveArtPass(context.userId);
    return { ok: true };
  });

/** Take a picture off and delete it. */
export const removeArt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ kind: Kind.exclude(["look", "post"]), targetId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { artTable, isModerator, purge } = await import("@/lib/art.server");
    const { data: rows } = await (await artTable()).select("id, path, owner_id").eq("kind", data.kind).eq("target_id", data.targetId).neq("status", "replaced");
    const mine = (rows ?? []) as Row[];
    const db = await admin();
    const owner = data.kind === "avatar" ? data.targetId
      : (await db.from(data.kind === "piece" ? "custom_pieces" : "published_games").select("author_id").eq("id", data.targetId).maybeSingle()).data?.author_id;
    if (owner !== context.userId && !(await isModerator(context.userId))) throw new Error("You can only change your own pictures.");
    if (data.kind === "piece") await setPieceArt(data.targetId, null);
    if (data.kind === "cover") {
      const { error } = await db.from("published_games").update({ cover_url: null }).eq("id", data.targetId);
      if (error) throw new Error(error.message);
    }
    if (data.kind === "avatar") await db.from("profiles").update({ avatar_url: null }).eq("id", data.targetId);
    await purge(mine);
    return { ok: true };
  });

// ─── For moderators ────────────────────────────────────────────────────────
async function onlyMods(userId: string) {
  const { isModerator } = await import("@/lib/art.server");
  if (!(await isModerator(userId))) throw new Error("Only moderators can do this.");
}

export type ArtReviewItem = {
  id: string; kind: ArtKind; status: ArtStatus; url: string; created_at: string;
  name: string; link: string | null; owner: string; reports: string[];
  /** What the automatic check said, in one line. */
  check: string;
  /** A known character or logo it thinks it recognizes, until someone has looked. */
  looksLike: string | null;
  /** The player asked for a person after the check turned it down. */
  secondLook: boolean;
};

export const listArtForReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ status: z.enum(["pending", "approved", "rejected"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyMods(context.userId);
    const { artTable, giveArtPass } = await import("@/lib/art.server");
    await giveArtPass(context.userId);
    const db = await admin();
    const cols = "id, owner_id, kind, target_id, path, status, created_at, reviewed_by, verdict, verdict_kind, verdict_reason, looks_like, next_check_at, second_look_at" as const;
    const [{ data: found, error }, { data: flagged }] = await Promise.all([
      (await artTable()).select(cols).eq("status", data.status).order("created_at", { ascending: data.status === "pending" }).limit(60),
      // Up already, but nobody has looked at what it reminds the check of.
      (await artTable()).select(cols).eq("status", "approved").not("looks_like", "is", null).is("reviewed_by", null).order("created_at", { ascending: false }).limit(60),
    ]);
    if (error) throw new Error(error.message);
    const first = data.status === "approved" ? flagged ?? [] : [];
    const rows = [...first, ...(found ?? []).filter((r) => !first.some((f) => f.id === r.id))] as (Row & Pick<NonNullable<typeof found>[number],
      "reviewed_by" | "verdict" | "verdict_kind" | "verdict_reason" | "looks_like" | "next_check_at" | "second_look_at">)[];
    const ids = (k: ArtKind) => rows.filter((r) => r.kind === k).map((r) => r.target_id);
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const [people, pieces, games, topics, reports, waiting] = await Promise.all([
      publicProfiles(rows.map((r) => r.owner_id)),
      db.from("custom_pieces").select("id, name, slug, visibility").in("id", ids("piece")),
      db.from("published_games").select("id, name, slug").in("id", ids("cover")),
      db.from("forum_topics").select("id, title").in("id", ids("post")),
      db.from("reports").select("target_type, target_id, reason").eq("status", "open")
        .in("target_type", ["piece", "cover", "avatar"]).in("target_id", rows.map((r) => r.target_id)),
      (await artTable()).select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const items: ArtReviewItem[] = rows.map((r) => {
      const who = people.get(r.owner_id);
      const piece = pieces.data?.find((p) => p.id === r.target_id);
      const game = games.data?.find((g) => g.id === r.target_id);
      const topic = topics.data?.find((t) => t.id === r.target_id);
      const owner = who ? who.display_name ?? who.username : "a deleted player";
      return {
        id: r.id, kind: r.kind, status: r.status, created_at: r.created_at, url: artUrlForPath(r.path), owner,
        name: r.kind === "piece" ? `${piece?.name ?? "A deleted piece"}${isBlackArt(r.path) ? " (Black)" : ""}` : r.kind === "cover" ? game?.name ?? "A deleted game" : r.kind === "look" ? `A piece in one of their games${isBlackArt(r.path) ? " (Black)" : ""}` : r.kind === "post" ? topic?.title ?? "A post that isn't there" : owner,
        link: r.kind === "piece" ? (piece?.visibility === "public" ? `/pieces/${piece.slug}` : null) : r.kind === "cover" && game ? `/g/${game.slug}` : topic ? `/forum/${topic.id}` : null,
        reports: (reports.data ?? []).filter((x) => x.target_type === r.kind && x.target_id === r.target_id).map((x) => x.reason),
        check: staffLine({ answer: r.verdict as Answer | null, kind: r.verdict_kind, reason: r.verdict_reason, again: !!r.next_check_at }),
        looksLike: r.reviewed_by ? null : r.looks_like,
        secondLook: r.status === "pending" && !!r.second_look_at,
      };
    });
    // Reported pictures first: someone already said something is wrong.
    items.sort((a, b) => b.reports.length - a.reports.length);
    return { items, waiting: waiting.count ?? 0, flagged: (flagged ?? []).length };
  });

/** Ask the check once more about one picture. It only writes down the answer; showing or hiding stays a tap. */
export const recheckArt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyMods(context.userId);
    const v = await (await import("@/lib/picture-review.server")).askCheckAgain(data.id);
    return { check: staffLine({ answer: v.answer, kind: v.kind, reason: v.reason, again: false }), looksLike: v.looksLike };
  });

export const reviewArt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    await onlyMods(context.userId);
    const { artTable } = await import("@/lib/art.server");
    const db = await admin();
    const status: ArtStatus = data.approve ? "approved" : "rejected";
    const { data: before } = await (await artTable()).select("status").eq("id", data.id).maybeSingle();
    const { data: found, error } = await (await artTable())
      .update({ status, reviewed_by: context.userId, reviewed_at: new Date().toISOString() })
      .eq("id", data.id).neq("status", "replaced").select("id, owner_id, kind, target_id, path, status, created_at, verdict, verdict_kind").maybeSingle();
    if (error) throw new Error(error.message);
    if (!found) throw new Error("That picture is gone.");
    const row = found as Row;
    const { drawAnother, showCover, tellPictureIsUp, whatFor } = await import("@/lib/picture-review.server");

    if (row.kind === "cover") {
      const { data: g } = await db.from("published_games").select("cover_url").eq("id", row.target_id).maybeSingle();
      if (data.approve) {
        await showCover(row.target_id, row.id, row.path);
      } else if (artPathFromUrl(g?.cover_url ?? null)?.path === row.path) {
        const { data: game } = await db.from("published_games").select("cover_required").eq("id", row.target_id).maybeSingle();
        const { error: hideError } = await db.from("published_games").update({ cover_url: null, ...(game?.cover_required ? { is_hidden: true } : {}) }).eq("id", row.target_id);
        if (hideError) throw new Error(hideError.message);
      }
    }
    if (row.kind === "post") await (await import("@/lib/art.server")).showPostPictures(row.target_id);

    // Whatever was said about this picture has been dealt with. If the reports hid
    // the whole game or piece, they stay open until someone decides about that.
    const { isHidden } = await import("./hidden.server");
    if (!(await isHidden(row.kind, row.target_id))) await db.from("reports").update({
      status: data.approve ? "dismissed" : "resolved", handled_by: context.userId, handled_at: new Date().toISOString(),
      resolution: data.approve ? "Picture kept" : "Picture hidden",
    }).eq("status", "open").eq("target_type", row.kind).eq("target_id", row.target_id);

    // Nothing to say about a picture that was up all along.
    if (row.owner_id !== context.userId && before?.status !== status) {
      if (data.approve) await tellPictureIsUp(row);
      else {
        const { name, link } = await whatFor(row);
        const draw = await drawAnother(row);
        await db.from("notifications").insert({
          user_id: row.owner_id, kind: "art_reviewed", title: "Your picture wasn't approved",
          body: `Your picture for ${name}: ${playerNote("rejected", whyHeld(found), !!draw)}`, link: draw ?? link,
        });
      }
    }
    await context.supabase.rpc("log_admin_action", {
      _action: data.approve ? "art.approve" : "art.hide", _target_type: row.kind, _target_id: row.target_id, _details: { art_id: row.id } as never,
    });
    return { ok: true };
  });

/** Called at sign-out. */
export const endArtPass = createServerFn({ method: "POST" }).handler(async () => {
  const { dropArtPass } = await import("@/lib/art.server");
  await dropArtPass();
  return { ok: true };
});
