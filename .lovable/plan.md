# Outside games in the Home feed, and a + button to post

**The goal:** people who poured months into a chess game find a welcome here, get real feedback, and have a good reason to build a playable demo on Prism Chess.

## What already works

- Anyone signed in can show an outside game in the Forum's **Showcase**. Nobody has posted one yet.
- Hearts, reactions and comments already work on those posts. **Ratings don't.**
- A YouTube link in a post already becomes a video you tap to play, in the feed too.
- A maker can already attach a game or piece built here. Home doesn't turn it into a live board yet.
- Outside games only reach Home with something playable attached, or when you feature them.
- Players can make 30 posts a day. That is far more than anyone uses: the most in one day was 4.

## Part 1. Outside games in the feed

**A new Showcase filter** on Home, next to All, New, Popular, Signature, Pieces and Forum. It has every Showcase post, always.

**In All**, an outside game or idea shows when it has a picture or a video. Plain links stay under Showcase.

```text
  Hex Siege                       [On another site]
  by maker · 2 days ago
  [ picture, or video: tap to play ]
  A siege game on hexagons...
  [ Try the demo ]   [ Open on itch.io ]
  ♥ 12    comments 4    rating 4.3    share
```

- Games playable here still lead. Outside posts are at least five cards apart and never among the first two.
- Links open in a new tab and say which site they go to.
- Only the maker sees "Want players to try it right here? Add a demo." Players don't get nagged.
- The maker also sees how many people opened their game from Prism Chess. That shows them we send players.

## Part 2. Like, comment, rate, and play a demo

- **Like and comment:** as today.
- **Rate:** the same 1 to 5 prisms as our own games. You can rate after you opened the game from its post or played the demo. Nobody rates their own, and the score shows after 5 ratings, as everywhere else.
- **Ideas** without a link get likes and comments. They can be rated once they have a demo.
- **Demo:** the maker builds a small version here, or just one piece, and adds it to the post. It opens as a live board in the feed like our other games, marked **Demo**, with a line about what's different from the full game.
- The demo and the post count as one thing, so the same game doesn't fill two cards in All.
- Outside ratings never count toward Popular or the leaderboards, which stay about games played here.

Demos run on our own boards. We don't load other websites inside Prism Chess: many block it, it's risky for players, and it removes the reason to build here.

## Part 3. The + button

- **Phone:** a round **+** at the bottom right of Home, above the tabs.
- **Computer:** a **Post** button in the feed's side column.
- It replaces the "Ask, or show something you made" box, so there is one way to post, not two.

```text
  What do you want to post?
    Write something            a question or a thought
    Show a game or piece       made on Prism Chess
    Show a game from elsewhere a link, with a picture or video
    Share an idea              rules or a prototype
```

- You need to be signed in. A visitor who taps it signs up and then lands on the form they picked.
- The form gets its own **Video** field for a YouTube link, with a preview.

## Part 4. Posting limits

| What | Today | New |
|---|---|---|
| All posts | 30 a day | **5 a day** |
| Outside games and ideas | 2 a day | 2 a day |
| The same outside game | a new post every 7 days | **one lasting post** |
| The maker's own comments | move the post back up every time | move it up **once every 7 days** |

- One lasting post keeps all likes, comments and ratings together. A maker who tries to post it again is taken to the first one to add what's new.
- Comments from others still move a post up. Comment limits stay as they are. You and your moderators have no limits.

## Part 5. The 60 days, and what comes after

**We never charge for posting.** Showcase is free during the special and after it. So we don't call it "free for 60 days", because that sounds like a bill is coming. We call it **Founding makers**: "For the first 60 days, your game goes straight into the Home feed with a picture or video."

| | During the 60 days | After |
|---|---|---|
| Posting in Showcase | Free | **Free, always** |
| The Showcase filter on Home | Yes | Yes |
| Likes, comments, ratings, link | Yes | Yes |
| Posts made during the special | In All | **Keep their place in All** |
| New outside posts in All | With a picture or video | With a demo, **or** 5 likes, **or** your pick |

- Nobody loses anything they already have. Only new posts need a little more to reach All.
- The terms are written on the posting form from the first day, so the end surprises nobody.
- **You start it** with a button on your admin page, so the 60 days don't run before you announce it. There you can also see the days left, extend by 30 days, or end it.
- Near the end, look at how many makers came, how many built a demo and how many people opened their games. If it still brings in makers, extend it.

**Money later:** charge for extras, never for being here. For example, a clearly marked promoted spot, or a trailer the Wizard makes. It only makes sense once there are enough players to be worth paying for, and isn't part of this build.

## Part 6. New pieces you can move

- A **New piece** post gets a small board with a few pieces to take. Tap the piece, then a square. The other side stands still.
- **Start over** puts it back. No info window and no opening moves, just like the game boards now.
- Several new pieces on one card stay as they are. Pieces that need a very big board keep today's picture.

## Part 7. Announcements

I update your two waiting drafts, **New year, new look** and **Showcase is open to everyone**, with the + button, ratings, demos and Founding makers. They stay drafts until you publish them.

## Build order

1. Limits, one lasting post, ratings and the special's switch
2. Outside games in the feed, the Showcase filter and demos
3. The + button and the video field
4. Movable new pieces
5. Announcement drafts, and a full check on phone and computer

## Not in this build

- **Uploading video files.** YouTube covers it for free. Uploads need storage, size limits and someone checking them.
- **Trailers made by the Wizard.** Worth testing on one game first, to see the quality and real cost before we set a price in shards.

## Optional ideas

- A makers' first picture on an outside post costs no shard during the special. Today each picture costs 1.
- A small "Founding maker" badge for everyone who joins during the 60 days.

## How we'll know it works

- Tests for: the limits, one lasting post, who may rate, what reaches All during and after the special, founding posts keeping their place, and the distance between outside posts.
- In the browser on phone and computer, as a visitor, a player and the maker: post with a video, open the link, rate, play a demo, move a new piece.

## Technical details

**Database** (one additive migration)
- `use_limits`: `forum_topics` from 30 to 5 per day. `keep_to_limits` already exempts staff.
- `check_showcase()`: for `stage = 'elsewhere'`, reject another topic by the same author with the same `outside_key` at any age. `here` and `idea` keep 7 days. The error path returns the existing topic so the form can link to it.
- `bump_topic_on_reply()`: always counts the reply. For outside and idea topics, the author's own reply moves `last_activity_at` at most once per 7 days, through `take_rate_limit`.
- `game_ratings.topic_id` (nullable, cascade), unique with `user_id`; the one-subject check covers three columns. `forum_topics.rating_count` and `rating_sum` are protected by `keep_rating_counts` and filled by `bump_game_rating`. `check_game_rating` also rejects own posts, hidden posts, blocked users, and anyone without an open or demo play.
- `outside_opens` (topic, user or hashed connection mark, time), one row per person, server-only. Used for the rating check and the maker's count.
- `showcase_special`: one row with `starts_at` and `ends_at`. Everyone can read it, only staff can change it through a server function that logs to `admin_audit_log`.
- Visitor functions `public_forum_topic(s)` also return the rating numbers.

**Feed**
- `inFeed()` in `src/lib/showcase.ts` stays the single rule and takes the special's dates, media, likes and creation time. `check_showcase` keeps its own "playable" test for bringing a post back up; that definition doesn't change.
- Media means an approved picture or `videoIn(body)`. A picture still waiting for review doesn't count yet.
- `readFeed` gets a `section: "showcase"` option with its own paging, so the filter also finds posts that All leaves out.
- `grow()` in `src/lib/home-feed.ts` gets the spacing rule. It still only appends, so placed cards never move.
- An outside post with a demo hides that game's own card in All. Search and the other filters still find both.

**Screens**
- The demo reuses `TryCard`'s centered cover-to-board stage with `LiveBoard`. Piece demos use the new piece board.
- The piece board takes the state logic out of `TryPiece` (`tryState`, `standStill`) into a shared hook, and mounts only when on screen.
- The video field adds the link to the post's text on its own line, so `videoIn` and older posts keep working without a new column.
- `/forum/new` accepts the post type in its address, so sign-up returns to the right form.
- Rating reuses `PrismPicker` and the `RateGame` steps with a separate server function for topics.
