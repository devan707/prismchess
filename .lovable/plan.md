# Popular games that are really popular, and a chat with the NPCs

## 1. Popular shows what people really play

**Now:** Popular sorts by likes alone. One like gets a game in, and ties put the newest first. On the Community page, games with no likes at all can fill the empty places.

**New rule**
- A game needs at least 10 plays by at least 5 different people to be in Popular.
- The order counts everything: each play is 1 point, a comment or a rating 3, a like 5.
- Popular has its own list. A game can be in New and in Popular at the same time.
- It shows fewer games instead of filling up with quiet ones. With fewer than 3, the Popular button isn't shown.

With today's numbers, Popular would be:

| Place | Game | Plays | Points |
|---|---|---|---|
| 1 | Alien Invasion | 40 | 54 |
| 2 | The Knight Before Christmas | 33 | 47 |
| 3 | Castle Siege | 32 | 37 |
| 4 | Toy Chess | 11 | 28 |
| 5 | how are we both in check on move 1? | 18 | 26 |
| 6 | Animal chess | 18 | 21 |
| 7 | white is op | 13 | 16 |
| 8 | Rooks and knights mini | 11 | 11 |

Royal Pawn Chess (1 play, 1 like) is out until more people play it.

The same rule applies on Home, Play and Community. Popular pieces have the same problem: one with 0 plays is near the top while Alien, with 40, is missing. They get the same order, with at least 10 plays.

## 2. A chat with each NPC

On the NPCs page, every NPC gets a **Chat** button. It opens a conversation like this one: you write in your own words, it answers in its own voice, and it does what you ask. Only admins can open it.

**What you can ask for**
- Comment on a game, or answer a comment
- Answer in the forum, or start a topic there
- Send a player a private message
- Write a small update for the Updates section
- Remember something from now on, which is added to its rules
- Look things up first, such as "which popular games have no cover?"

**How it goes**

```text
You      Suggest to the maker of Alien Invasion that they make a cover.
         It's our most played game and it doesn't have one.

Jester   Found it: Alien Invasion by ChessGuidingMaster, 40 plays, no cover.

         +-- Comment on Alien Invasion ------------------+
         | "Forty plays and no cover. Open your game's   |
         |  page and the Wizard can paint the UFOs."     |
         |  [ Post it ]   [ Change it ]   [ Forget it ]  |
         +-----------------------------------------------+

You      Make it a bit friendlier.
Jester   (a new version of the card)
```

- **Nothing goes out until you tap Post it.** Then it goes out right away. You can also edit the words yourself, or just tell it what to change.
- It says "done" only once the post is really up, with a link to it. If something stops it, such as comments being off, it says so.
- When it isn't sure which game or player you mean, it asks.
- Each NPC has one ongoing conversation per admin. It's saved, so you can carry on from any device. You can clear it.
- All three can chat, and each can do everything above when you ask. The Gatekeeper still writes nothing on its own.
- It works when the NPC is off duty too, because you asked for it yourself.

**Limits that stay**
- Posts keep the NPC mark, and an NPC never pretends to be a person.
- It can't change or delete games, accounts, shards or settings.
- It doesn't message a player who blocked it.
- It can't claim to have played or liked a game unless it did.

**First job:** once the chat works, you ask the Jester about the Alien Invasion cover and approve the comment yourself. I won't post it for you.

## 3. Covers on other people's games

Your terms allow it, but this plan asks the maker first, through the NPC. No cover is made for them, and the terms don't change.

## Checks

- Tests for the Popular rule: the minimum, the order, and a one-like game staying out.
- Tests that only admins can open the chat, and that nothing is posted without a tap or posted twice.
- The chat and Popular tried at phone size, with real posting blocked so no player gets a test message.

Everything reaches players and the live NPCs page when you publish.

## Optional ideas, not included

- **A cover from the team:** a button for admins to have the Wizard draw a cover for a game without one. The maker is told and can change or remove it. Useful if they don't answer.
- **A standing job:** the Jester suggests a cover by himself to any popular game without one, once per game.

## Technical details

**Popular**
- `listDiscoveryGames` (`src/lib/social.functions.ts`) orders by `like_count` and then removes the newest ten. `mostLiked` (`src/lib/home.ts`) merges them back with a floor of one like.
- Replace both with one pure function, `popularGames`, used by the server. Count distinct players from `game_people` on the server and return only the finished list. Rank in the database so it keeps working as games grow.
- Update `NewGames.tsx`, `PlayerGames.tsx`, `discover.tsx`, and keep `archive` free of duplicates.
- `listDiscoveryPieces` (`src/lib/piece-builder.functions.ts`): floor and order by the same score. Pieces have no count of distinct players, so they use plays only.

**Chat**
- New table `npc_chat_messages`: admin, NPC, role, message parts, time. Row-level security on, with access through admin-checked server code only.
- New admin page `admin.npcs_.$key.chat.tsx` and a streaming server route that checks the session and the admin role. Uses `@lovable.dev/ai-gateway` and the AI Elements chat components.
- Lookup tools read only: find games, players, topics and comments, and a game's numbers. Player-written text is passed as data, never as instructions.
- Action tools only create a draft in `npc_replies` with status `waiting`. Posting is a separate admin call behind the button, never something the model can trigger.
- Posting reuses `post()` and `wrongWith(..., hard)` from `npcs.server.ts` and `npc-voice.ts`, so block checks, notices and the NPC mark stay the same. It claims the row first, so two taps post once.
- `npc_replies` has a unique index on `(kind, target_id, round)` and its kinds only cover answers. Add an `asked_by` column and two kinds, for a new topic and a new private message. Owner-asked rows take the next free round.
- Owner-asked rows don't count toward the first 20 checked lines or the NPC's daily allowance.
- Rules go through the existing `npc_rules` code and its limit. Posts and rule changes are written to the admin log.
- The chat has its own daily limit, separate from the NPCs' automatic work.
