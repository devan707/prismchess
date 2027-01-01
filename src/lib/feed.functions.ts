import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Design, Move } from "@/game/types";
import type { BoardMeta, BoardPost } from "@/lib/board-post";
import { dayOf, mergePage, pickOfTheDay, together } from "@/lib/feed";
import type { ForumAuthor } from "@/lib/forum.functions";
import { isNpc } from "@/lib/npcs";
import { postPictures, type PostPicture } from "@/lib/post-media";
import type { PublicProfile } from "@/lib/public-profiles.server";
import { isReaction, readCounts, type Reacted, type ReactionCode } from "@/lib/reactions";
import type { SharedCard } from "@/lib/shared-cards.server";
import type { Score } from "@/lib/rating";
import { inFeed, type ShowcaseBits, type Special } from "@/lib/showcase";
import { UPDATES_CATEGORY } from "@/lib/updates";

/** How many each list is asked for, and how many cards one page shows. */
const MOST = 24;
const PAGE = 12;
/** Longer words than this are cut in the feed. The post's own page has them all. */
const WORDS = 1200;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;

export interface TopicItem extends Reacted {
  kind: "topic";
  at: string;
  id: string;
  title: string;
  body: string;
  /** There is more to read on its own page. */
  cut: boolean;
  created_at: string;
  edited: boolean;
  featured: boolean;
  /** When someone last answered, if anyone has. */
  answered_at: string | null;
  replies: number;
  like_count: number;
  liked_by_me: boolean;
  own: boolean;
  author_id: string | null;
  author: ForumAuthor | null;
  /** What a Showcase post has besides its words. */
  showcase: ShowcaseBits;
  /** Whether it's in the feed for everyone. Showcase has all of them. */
  in_all: boolean;
  /** What its maker built here to go with a game from elsewhere, as its id in the feed. They count as one thing. */
  twin: string | null;
  score: Score;
  /** What I gave it, and whether I opened it or tried it, so I can. */
  rated: number | null;
  tried: boolean;
  /** How many people opened the game from here. Only for its maker. */
  opens: number | null;
  /** Ones that passed the check. */
  pictures: PostPicture[];
  shared: SharedCard | null;
  board: BoardMeta | null;
  /** A board of the writer's own that isn't shared. Players can open it. */
  own_board: string | null;
}
export interface FeedGame {
  id: string; slug: string; name: string; description: string; like_count: number; comment_count: number; play_count: number; rating_count: number; rating_sum: number;
  comments_off: boolean; created_at: string; cover_url: string | null; rows: number | null; cols: number | null; author: PublicProfile | null;
  /** What the maker asked the Wizard for. */
  wish?: string | null;
}
export interface FeedPiece {
  id: string; slug: string; name: string; description: string; def: import("@/integrations/supabase/types").Json; image_url: string | null;
  like_count: number; comment_count: number; play_count: number; comments_off: boolean; created_at: string; author: PublicProfile | null; wish?: string | null;
}
interface GiftRow { id: string; user_id: string; shards: number; weekly: string | null; given_at: string }
export interface FeedComment { id: string; body: string; at: string; author: PublicProfile | null; maker: boolean; answer: boolean }
export type FeedItem =
  | TopicItem
  | { kind: "games"; at: string; id: string; games: FeedGame[] }
  | { kind: "pieces"; at: string; id: string; pieces: FeedPiece[] }
  | { kind: "comments"; at: string; id: string; card: SharedCard; comments: FeedComment[] }
  /** Somebody gave to the community chest, and wants their name on it. */
  | { kind: "gift"; at: string; id: string; shards: number; weekly: boolean; by: PublicProfile };

/** Our own games are built in the app. A shared one comes with its card. */
export type DayGame = { builtin: string } | { game: FeedGame };
export interface FeedPage {
  items: FeedItem[];
  next: string | null;
  /** Only with the first page. */
  first: { day: DayGame | null; pinned: { id: string; title: string }[] } | null;
}

/** Everything new in one list: posts, games, pieces, and what people said about them. For
 *  everyone; a player's own leaves out whoever they blocked. Home asks for one kind at a time with `only`,
 *  so a busy day of one doesn't push out another: pieces, what people talk about, or all of Showcase. */
export const readFeed = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ before: z.string().datetime({ offset: true }).nullable().optional(), only: z.enum(["pieces", "forum", "showcase"]).optional() }).parse(i ?? {}))
  .handler(async ({ data }): Promise<FeedPage> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { publicProfiles } = await import("@/lib/public-profiles.server");
    const { sharedCards } = await import("./shared-cards.server");
    const { playerHere } = await import("./feed.server");
    const me = await playerHere();
    const { only } = data, all = !only, skip = { data: [] as never[], error: null };
    const older = <Q extends { lt: (c: string, v: string) => Q }>(q: Q, column: string) => (data.before ? q.lt(column, data.before) : q);

    const TOPIC = "id, title, body, author_id, created_at, edited_at, last_activity_at, is_featured, reply_count, like_count, reaction_counts, pictures, shared_design_name, shared_game_id, shared_piece_id, shared_builtin_id, stage, outside_url, made_by, missing_rule, test_question, adaptation_note, rating_count, rating_sum, board:shared_position->meta";
    const GAME = "id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, author_id, cover_url, rows:design->rows, cols:design->cols, wish" as "id, slug, name, description, like_count, comment_count, play_count, rating_count, rating_sum, comments_off, created_at, author_id, cover_url, rows:design->rows, cols:design->cols";
    const inShowcase = <Q extends { not: (c: string, o: string, v: null) => Q; is: (c: string, v: null) => Q }>(q: Q) => (only === "showcase" ? q.not("stage", "is", null) : only === "forum" ? q.is("stage", null) : q);
    const [topics, games, pieces, comments, gifts, blocks, pinned, featured, outside, special] = await Promise.all([
      only === "pieces" ? skip : older(inShowcase(db.from("forum_topics").select(TOPIC).eq("is_hidden", false).eq("is_pinned", false)
        // News has its own section and its place on Home, so it never buries what players post.
        .or(`category.is.null,category.neq.${UPDATES_CATEGORY}`)), "last_activity_at").order("last_activity_at", { ascending: false }).limit(MOST),
      !all ? skip : older(db.from("published_games").select(GAME).eq("is_hidden", false), "created_at").order("created_at", { ascending: false }).limit(MOST),
      !all && only !== "pieces" ? skip : older(db.from("custom_pieces").select("id, slug, name, description, def, image_url, like_count, comment_count, play_count, comments_off, created_at, author_id, wish" as "id, slug, name, description, def, image_url, like_count, comment_count, play_count, comments_off, created_at, author_id")
        .eq("visibility", "public").eq("is_hidden", false), "created_at").order("created_at", { ascending: false }).limit(MOST),
      !all ? skip : older(db.from("game_comments").select("id, body, author_id, created_at, parent_id, game_id, piece_id, builtin_id").eq("is_hidden", false), "created_at")
        .order("created_at", { ascending: false }).limit(MOST),
      // Only with their yes to that, and a weekly gift once. One that went back is gone from here too.
      !all ? skip : older(db.from("gifts" as never).select("id, user_id, shards, weekly, given_at").eq("live", true).eq("show_name", true).eq("returned", 0).not("user_id", "is", null), "given_at")
        .order("given_at", { ascending: false }).limit(MOST) as unknown as PromiseLike<{ data: GiftRow[] | null; error: unknown }>,
      me ? db.from("blocks").select("blocked_id").eq("blocker_id", me.id) : { data: [] },
      data.before || !all ? { data: null } : db.from("forum_topics").select("id, title, stage, is_featured, shared_game_id, shared_piece_id, shared_builtin_id, shared_design_name").eq("is_pinned", true).eq("is_hidden", false)
        .or(`category.is.null,category.neq.${UPDATES_CATEGORY}`).order("last_activity_at", { ascending: false }).limit(5),
      data.before || !all ? { data: null } : db.from("published_games").select(GAME).eq("is_hidden", false).eq("is_featured", true).order("created_at", { ascending: true }).limit(20),
      // The ones we picked are there from the start, however old they are.
      only === "showcase" && !data.before ? db.from("forum_topics").select(TOPIC).eq("is_hidden", false).eq("is_featured", true).eq("stage", "elsewhere").order("last_activity_at", { ascending: false }).limit(6) : { data: null },
      only === "pieces" ? { data: null } : db.from("showcase_special").select("starts_at, ends_at").maybeSingle() as PromiseLike<{ data: Special | null }>,
    ]);
    for (const r of [topics, games, pieces, comments]) if (r.error) throw new Error("Couldn't load the feed.");

    // Each list has its moment. What is left out below still counts for how far this page reaches.
    type Raw =
      | { kind: "topic"; at: string; x: NonNullable<typeof topics.data>[number] }
      | { kind: "game"; at: string; x: NonNullable<typeof games.data>[number] }
      | { kind: "piece"; at: string; x: NonNullable<typeof pieces.data>[number] }
      | { kind: "comment"; at: string; x: NonNullable<typeof comments.data>[number] }
      | { kind: "gift"; at: string; x: GiftRow & { author_id: string } };
    const { items: newest, next } = mergePage<Raw>([
      (topics.data ?? []).map((x) => ({ kind: "topic", at: x.last_activity_at, x })),
      (games.data ?? []).map((x) => ({ kind: "game", at: x.created_at, x })),
      (pieces.data ?? []).map((x) => ({ kind: "piece", at: x.created_at, x })),
      (comments.data ?? []).map((x) => ({ kind: "comment", at: x.created_at, x })),
      // The feed works without them, also before the database has the table.
      (gifts.data ?? []).map((x) => ({ kind: "gift", at: x.given_at, x: { ...x, author_id: x.user_id } })),
    ], MOST, PAGE * 2);
    const has = new Set(newest.map((r) => r.x.id));
    const raw: Raw[] = [...newest, ...(outside.data ?? []).filter((x) => !has.has(x.id)).map((x): Raw => ({ kind: "topic", at: x.last_activity_at, x }))];
    const of = <K extends Raw["kind"]>(kind: K) => raw.flatMap((r) => (r.kind === kind ? [r.x as Extract<Raw, { kind: K }>["x"]] : []));

    const blocked = new Set((blocks.data ?? []).map((b) => b.blocked_id));
    const said = of("comment");
    const parents = [...new Set(said.flatMap((c) => (c.parent_id ? [c.parent_id] : [])))];
    const refs = (c: { game_id: string | null; piece_id: string | null; builtin_id: string | null }) => ({ shared_game_id: c.game_id, shared_piece_id: c.piece_id, shared_builtin_id: c.builtin_id });
    const topicIds = of("topic").map((t) => t.id);
    const outsideIds = of("topic").filter((t) => t.stage === "elsewhere" || t.stage === "idea").map((t) => t.id);
    const about = (k: "game_id" | "piece_id") => [...new Set(said.flatMap((c) => (c[k] ? [c[k]] : [])))];
    const none = { data: [] as never[] };
    const [cardOf, people, badges, levels, tops, offGames, offPieces, reported, likes, mine, rated, tried] = await Promise.all([
      sharedCards([...of("topic"), ...said.map(refs)]),
      publicProfiles([...of("topic"), ...of("game"), ...of("piece"), ...of("gift"), ...said, ...(featured.data ?? [])].map((x) => x.author_id)),
      me ? import("@/lib/badges.functions").then((b) => b.badgesByPlayer(db, of("topic").map((t) => t.author_id))) : ({} as Record<string, import("@/lib/badges.functions").TheirBadges | undefined>),
      me ? import("@/lib/badges.functions").then((b) => b.levelsByPlayer(db, of("topic").map((t) => t.author_id))) : ({} as Record<string, number | undefined>),
      parents.length ? db.from("game_comments").select("id, author_id").in("id", parents).eq("is_hidden", false) : none,
      about("game_id").length ? db.from("published_games").select("id").in("id", about("game_id")).eq("comments_off", true) : none,
      about("piece_id").length ? db.from("custom_pieces").select("id").in("id", about("piece_id")).eq("comments_off", true) : none,
      // A visitor doesn't get a post someone reported until staff looked at it, as in the forum.
      !me && topicIds.length ? db.from("reports").select("target_id").eq("target_type", "forum_topic").eq("status", "open").in("target_id", topicIds) : none,
      me && topicIds.length ? db.from("forum_likes").select("target_id").eq("user_id", me.id).eq("target_type", "topic").in("target_id", topicIds) : none,
      me && topicIds.length ? db.from("forum_reactions").select("topic_id, code").eq("user_id", me.id).in("topic_id", topicIds) : none,
      me && outsideIds.length ? db.from("game_ratings").select("topic_id, prisms").eq("user_id", me.id).in("topic_id", outsideIds) : none,
      me && outsideIds.length ? db.from("outside_opens").select("topic_id").eq("user_id", me.id).in("topic_id", outsideIds) : none,
    ]);
    const { opensOf } = await import("./outside.server");
    const opens = me ? await opensOf(of("topic").filter((t) => t.author_id === me.id && t.outside_url).map((t) => t.id)) : new Map<string, number>();
    const faces = me && topicIds.length
      ? new Map(((await db.from("profiles").select("id, avatar_url").in("id", of("topic").map((t) => t.author_id))).data ?? []).map((p) => [p.id, p.avatar_url]))
      : new Map<string, string | null>();

    const clean = (text: string) => (me ? text : text.replace(EMAIL, "[email hidden]"));
    const gone = new Set((reported.data ?? []).map((r: { target_id: string }) => r.target_id));
    const liked = new Set((likes.data ?? []).map((l: { target_id: string }) => l.target_id));
    const off = new Set([...(offGames.data ?? []), ...(offPieces.data ?? [])].map((x: { id: string }) => x.id));
    const topAuthor = new Map((tops.data ?? []).map((t: { id: string; author_id: string }) => [t.id, t.author_id]));
    const by = (id: string): ForumAuthor | null => {
      const p = people.get(id);
      if (!p) return { id: null, username: null, name: "New player", avatar: null, avatar_url: null };
      const name = clean(p.display_name || p.username), npc = isNpc(id);
      return me ? { id, username: p.username, name, avatar: p.avatar, avatar_url: faces.get(id) ?? null, ...badges[id], ...(npc ? { npc } : { level: levels[id] ?? 1 }) } : { id: null, username: null, name, avatar: null, avatar_url: null, ...(npc && { npc }) };
    };
    const gameCard = (g: NonNullable<typeof games.data>[number]): FeedGame => {
      const { author_id, rows, cols, ...rest } = g;
      return { ...rest, rows: Number(rows) || null, cols: Number(cols) || null, author: people.get(author_id) ?? null };
    };

    const cards = raw.flatMap((r): FeedItem[] => {
      if (blocked.has(r.x.author_id ?? "")) return [];
      if (r.kind === "topic") {
        const t = r.x;
        const inAll = inFeed(t, special.data);
        if (gone.has(t.id) || (!inAll && only !== "showcase")) return [];
        const body = clean(t.body), card = cardOf(t), outside = t.stage === "elsewhere" || t.stage === "idea";
        return [{
          kind: "topic", at: r.at, id: t.id, title: clean(t.title), body: body.slice(0, WORDS), cut: body.length > WORDS,
          created_at: t.created_at, edited: !!t.edited_at, featured: t.is_featured,
          answered_at: t.reply_count > 0 ? t.last_activity_at : null, replies: t.reply_count, like_count: t.like_count, liked_by_me: liked.has(t.id),
          reactions: readCounts(t.reaction_counts),
          mine: (mine.data ?? []).flatMap((m: { topic_id: string | null; code: string }) => (m.topic_id === t.id && isReaction(m.code) ? [m.code as ReactionCode] : [])),
          own: t.author_id === me?.id, author_id: me ? t.author_id : null, author: by(t.author_id),
          showcase: { stage: t.stage, outside_url: t.outside_url, made_by: t.made_by && clean(t.made_by), missing_rule: t.missing_rule && clean(t.missing_rule), test_question: t.test_question && clean(t.test_question), adaptation_note: t.adaptation_note && clean(t.adaptation_note) },
          in_all: inAll,
          twin: outside && card?.by?.id === t.author_id ? (card.post.kind === "game" ? `published:${card.post.slug}` : card.post.kind === "piece" ? `p:${card.post.id}` : null) : null,
          score: { count: t.rating_count, sum: t.rating_sum },
          rated: (rated.data ?? []).find((r: { topic_id: string | null; prisms: number }) => r.topic_id === t.id)?.prisms ?? null,
          tried: (tried.data ?? []).some((r: { topic_id: string }) => r.topic_id === t.id), opens: opens.get(t.id) ?? null,
          pictures: postPictures(t.pictures), shared: card, board: t.board as unknown as BoardMeta | null, own_board: t.shared_design_name && clean(t.shared_design_name),
        }];
      }
      if (r.kind === "game") return [{ kind: "games", at: r.at, id: `g:${r.x.id}`, games: [gameCard(r.x)] }];
      if (r.kind === "piece") {
        const { author_id, ...p } = r.x;
        return [{ kind: "pieces", at: r.at, id: `p:${p.id}`, pieces: [{ ...p, author: people.get(author_id) ?? null }] }];
      }
      if (r.kind === "gift") {
        const by = people.get(r.x.author_id);
        return by ? [{ kind: "gift", at: r.at, id: `gift:${r.x.id}`, shards: r.x.shards, weekly: !!r.x.weekly, by }] : [];
      }
      const c = r.x;
      const card = cardOf(refs(c));
      if (!card || off.has(c.game_id ?? c.piece_id ?? "")) return [];
      // Under a comment that's hidden, or by someone they blocked, nothing shows either.
      if (c.parent_id && (!topAuthor.has(c.parent_id) || blocked.has(topAuthor.get(c.parent_id)!))) return [];
      return [{
        kind: "comments", at: r.at, id: `c:${c.id}`, card,
        comments: [{ id: c.id, body: clean(c.body), at: c.created_at, author: people.get(c.author_id) ?? null, maker: !!card.by && card.by.id === c.author_id, answer: !!c.parent_id }],
      }];
    });

    // One maker's things of a day share a card, and so does what was said about one game that day.
    const items = together(cards, (x) => {
      if (x.kind === "games") return x.games[0].author ? `g:${x.games[0].author.id}:${dayOf(x.at)}` : null;
      if (x.kind === "pieces") return x.pieces[0].author ? `p:${x.pieces[0].author.id}:${dayOf(x.at)}` : null;
      return x.kind === "comments" ? `c:${x.card.post.kind}:${x.card.post.id}:${dayOf(x.at)}` : null;
    }, (group) => {
      const [first] = group;
      if (first.kind === "games") return { ...first, games: group.flatMap((g) => (g.kind === "games" ? g.games : [])) };
      if (first.kind === "pieces") return { ...first, pieces: group.flatMap((g) => (g.kind === "pieces" ? g.pieces : [])) };
      return first.kind === "comments" ? { ...first, comments: group.flatMap((g) => (g.kind === "comments" ? g.comments : [])) } : first;
    });

    if (data.before || !all) return { items, next, first: null };
    const { BUILTIN_GAMES } = await import("@/game/library");
    const { STANDARD_ID } = await import("@/game/standard");
    const day = pickOfTheDay<DayGame>([
      ...BUILTIN_GAMES.filter((g) => g.id !== STANDARD_ID).map((g) => ({ builtin: g.id })),
      ...(featured.data ?? []).filter((g) => !blocked.has(g.author_id)).map((g) => ({ game: gameCard(g) })),
    ]);
    return { items, next, first: { day, pinned: pinned.data ?? [] } };
  });

/** The board in a post, once someone is about to see it. Null when there isn't one for them. */
export const readBoard = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ topicId: z.string().uuid() }).parse(i))
  .handler(async ({ data }): Promise<BoardPost | null> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { cleanDesignArt } = await import("@/lib/art-url");
    const { playerHere } = await import("./feed.server");
    const { data: t } = await db.from("forum_topics").select("author_id, is_hidden, shared_position, shared_design, shared_design_name").eq("id", data.topicId).maybeSingle();
    if (!t) return null;
    const me = await playerHere();
    if (t.is_hidden && me?.id !== t.author_id && !me?.staff) return null;
    if (t.shared_position) {
      const board = t.shared_position as unknown as BoardPost;
      if (board.meta.own && !me) return null;
      return { ...board, design: cleanDesignArt(board.design) };
    }
    // A board of their own that isn't shared: only players get its rules, as before.
    if (!t.shared_design || !me) return null;
    const design = cleanDesignArt(t.shared_design as unknown as Design);
    return { meta: { name: t.shared_design_name ?? "Custom game", rows: design.rows, cols: design.cols }, design, moves: [] as Move[] };
  });

/** One of my own finished games, to pick a moment from. */
export const readGameToPost = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ source: z.enum(["solo", "multiplayer"]), id: z.string().uuid() }).parse(i))
  .handler(async ({ data }): Promise<{ name: string; design: Design; moves: Move[] } | null> => {
    const { playerHere } = await import("./feed.server");
    const me = await playerHere();
    if (!me) throw new Error("Sign in first.");
    return (await import("./board-post.server")).gameToPost(me.id, data);
  });
