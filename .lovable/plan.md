# The place to create, test, play and share your own chess

**The goal:** anyone with a chess idea has a reason to bring it to Prism Chess, even when the game lives somewhere else.

**Why everybody wins**
- **Makers** get players and feedback, wherever their game is.
- **Players** find more unusual chess in one place.
- **Prism Chess** gets new visitors, games built here, and a list of what makers still miss.

## What I found today

- 18 of the 21 shared games have no cover. They belong to 11 makers.
- The full editor only offers a cover in a message that goes away after 10 seconds. The other ways to publish open the Share window, which doesn't mention covers.
- The forum already has a **Showcase** tab, but it's empty and only the team can post there.
- Links in players' forum posts are plain text. Nobody can tap them.
- Every player's forum post also shows in the Community feed. Without a new rule, outside games would fill it too.

## Part 1. The headline

"Create, play, and share your own chess games and pieces." The same full line everywhere: Home, sign-up, search results, the loading screen and the site's share picture.

- On the loading screen it stands on three lines, so it stays readable on a phone:

```text
  Create, play, and share
      your own chess
     games and pieces.
```

- The second line on Home stays: "Change the pieces, their moves and the board. Then play it with friends."
- Under it, a small link for people who already have a game: "Already made a chess game? Show it to the community."
- No banner on every page. Games and Dark Prism keep the whole screen.

## Part 2. Covers as a real step

After **Share with everyone**, the same window moves on, whichever way the game was published:

```text
  1. About your game      2. Give it a cover        3. Tell people
  What's it about?   -->  [ the board today ]  -->  Share kit
  How to play             Have the Wizard draw it
  [Share with everyone]   Use my own picture
                          Skip for now
```

- The game goes live before step 2. Nobody loses it by closing the window, and the Wizard can draw from the finished game.
- Step 2 shows the card players see now, so makers see what a cover would change.
- Makers who skip see **Add a cover** at the top of their game's page and on its card in Create. Only they see it, and it goes away once there is a cover.
- Updating a game that already has a cover skips step 2.
- The Wizard's cover still costs 30 shards.

## Part 3. The share kit

The Share window keeps its picture, buttons, link and friend reward. It gains:

- **Ready-made words**, taken from the game itself: its name, board size, new pieces, special rules and the maker's description. Nothing is invented. The maker can change them before copying.
- **A version for each place:**
  - **Reddit:** a title, and a longer post that asks for feedback
  - **Discord:** a short message to copy
  - **X:** one or two lines that fit
- **Different words for your own game and someone else's:** "I made…" or "I found…".
- **Links that say where they were shared**, so we can see which places bring players.

Example for Reddit:

> **I made a chess variant where [the maker's own line]**
> It's played on a 10×8 board with 3 new pieces. You can play it in your browser, no account needed. What would you change?

## Part 4. Showcase, open to every chess game

The Showcase tab opens to all players. **Show your game** is a button there and in Community. It first asks where the game is:

| | On Prism Chess | On another site | Rules or a prototype |
|---|---|---|---|
| What they add | Pick the game or piece | A link | The rules, in words or pictures |
| Label | **Playable here** | **On another site** | **Still an idea** |
| Main button | Play | "Open on itch.io", in a new tab | Read the rules |
| Community feed | Yes | With something playable, see below | With something playable, see below |

Pictures and a YouTube video can go with all three.

**One lasting page for each game**
- The Showcase post is the game's home: what's different from chess, the rules, pictures, and everyone's comments.
- The maker can keep improving it. An idea can get a link later, and then a version here, without losing its comments or likes.
- If the version here plays differently, one line says how. If someone else built it, both makers are named.

**Ask for testers**
- A maker can tick **I'm looking for testers** and ask one question, such as "Is the new piece too strong?"
- The question stands above the replies, so players know what to say.
- Showcase can be filtered by **Playable here** and **Wants testers**.
- Shared games on Prism Chess can ask too, through their Showcase post.

**How a game from elsewhere, or an idea, reaches the Community feed**

The maker adds one thing people can play here:
- a version of the game, or
- just one of its pieces.

That answers games we can't fully build yet. Someone with a hexagon board can still bring their strangest piece, and players can try it right in the post. The team can also feature any outside game.

Only the maker sees this, under their own post: "Want this in the Community feed? Build a version, or just one piece, and add it here." Once they add it, the post moves up as new and gets both labels.

**Fair play**
- The same game can be posted once every 7 days per player. A change in the link's ending doesn't get around it.
- At most 2 outside games or ideas a day per player.
- It must be your own game, or you say who made it.
- Likes, replies, reports and blocking work as in the rest of the forum.
- Home, New games, Popular and Game of the week stay for games on Prism Chess.

**What are we missing?** One optional line: "What would Prism Chess need for this?" For example "hexagon board". It shows on the post, so other makers can agree, and you see what to build next.

**Safe links**
- Only this one link can be tapped, and the button names the site it opens. Links inside the text stay plain, because some players are kids.
- Odd or misleading addresses are refused.

## Part 5. Credit for the original

- A game on Prism Chess can have an optional **Original game** link, added when publishing or updating.
- Its page then says "First made on [site]", and it opens in a new tab. Makers can move here without giving up their own site.

## What you'll see when it's done

1. A new visitor reads the new headline.
2. A maker publishes, adds a cover and copies a Reddit post without leaving the window.
3. Someone posts a GitHub game in Showcase and asks for testers. It isn't in the Community feed yet.
4. They add one piece. The same post, with its comments, appears in the feed.

I'll check each of these on phone and computer, and write an announcement as a draft for you to publish.

## How we'll know it works

The number to watch is how many makers get a first useful reply, and how many testers come back to try another game. The number of posts alone says little. I can look this up for you whenever you ask.

## From the second opinion

- **Taken:** ideas and prototypes are welcome, one lasting page per game, asking for testers, the invitation on Home, and the number to watch.
- **Not taken:** keeping "Make your own chess." Your new line says more about what people can do here.
- **Not now:** a separate kind of page for outside games. The Showcase post does that job, and can grow into one if makers use it.

## Optional ideas, not included

- A weekly playtest: you pick one game from Wants testers, and everyone is invited to try it.

- The first cover from the Wizard is free for every maker.
- One bell notice to the 11 makers whose games have no cover.
- Outside games also reach the feed after their maker comments on two other players' games.
- A "Play on Prism Chess" button makers can put on their own site.
- A monthly "most wanted" list from the missing-rule answers.

## Technical details

**Headline:** `src/lib/slogan.ts` gets the new line. `PAGE_DESCRIPTION` is shortened to stay under 175 characters. Also `manifest.webmanifest`, `og-banner.jpg` (with a new version number), the drawn letters in `loading-tagline.ts`, and `tests/slogan.test.ts`.

**Publishing:** `sandbox.tsx`, `make.tsx` and `ShareMine.tsx` all end in one shared after-publish flow. It reuses `CoverEditor`, which needs the published game's id, and then `ShareDialog`.

**Share kit:** a pure `src/lib/share-words.ts` builds text from the `Design`. `shareTargets` and the friend code stay, with `utm_source` added for each place.

**Database, one additive migration:**
- `forum_topics.stage` (`here`, `elsewhere` or `idea`), `forum_topics.test_question` and `forum_topics.adaptation_note`, all nullable
- `forum_topics.outside_url`, `forum_topics.outside_key` (cleaned address for the 7-day rule) and `forum_topics.missing_rule`, all nullable
- `published_games.original_url`, nullable
- `check_forum_post` accepts a new `showcase` category. Only the author or staff can change the new fields, and a changed link is checked and counted like a new one
- A trigger checks the address and both limits. Staff are exempt, as with today's limits.
- `public_forum_topics` and `public_forum_topic` return the new fields, so signed-out readers see the same
- No change to who can read or write

**Showcase:** `showcase` joins `PLAYER_SECTIONS`. The unused `featured-showcase` section and its links move to it, including `promotions.functions.ts`.

**Adding a playable version:** a server function for the post's author sets `shared_game_id` or `shared_piece_id` on their own topic and refreshes `last_activity_at`. `check_shared` still verifies that it is public.

**Feed rule:** leave out Showcase topics with stage `elsewhere` or `idea`, no shared game or piece, and no `is_featured`. It applies in `feed.functions.ts` for newest and pinned posts. I'll check `latest.ts` and every other list of topics for the same rule.

**Links:** address checks reuse `message-links.ts`, https only, with `noopener noreferrer nofollow ugc`.

**House rules:** "Share your own work" and "No spam" get a line each about Showcase.

**Tests:** who can post in Showcase, the 7-day and daily limits, refused addresses, the feed rule before and after adding a piece, and share words that only state facts from the game.

**Order:** 1, 2, 3, then the migration, 4 and 5.
