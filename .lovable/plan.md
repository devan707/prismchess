# The wrap-up update: opponents with a name, and fewer rough edges

**Goal:** one round of work, then you publish, post the news and step back.

## Your two questions

- **Name it and shape it in a chat?** Yes. Both fit in this round, for makers and players.
- **Share opponents like pieces and games?** Partly. A maker can put theirs in their game, and everyone who plays it meets it by name. A public library of opponents is a multi-day project, so I'd leave it out. What an opponent learns also belongs to one board, so it wouldn't help much in other games.

## Part 1. Your opponent

**A name.** Free, up to 24 letters. It replaces "Computer" beside the board and on the start screen.

**A chat, like the Wizard's.** It replaces the "own words" box.

```text
  GRIMBLE                          Level 2
  "It guards its Knights and attacks early."

  You:      Be braver with your Queen
  Grimble:  It brings its Queen out sooner now.

  [Attacker] [Defender] [Pawn pusher] [Balanced]
  [ Say what to change...          ]  Send (8)
```

- Each message builds on the last one: "braver", "but keep the Rooks home".
- The four style buttons stay free. A message costs 8 shards, as now, and they come back if it can't do what was asked.
- It changes how the opponent plays. It can't promise exact moves, and it says so.

**In the maker's game.** "Put this opponent in the game" takes along the name, the style and the training. A player who shapes their own copy only changes it for themselves.

**No more confusion about training.** The start screen says "Ready to play", and the button becomes "Make it yours". Training moves below the chat, marked as optional.

## Part 2. Training that helps more

1. **Each level builds on the last one** instead of starting from scratch.
2. **Practice games start from sensible moves**, so fewer are ruined by a lost piece at the start.
3. **It learns where each piece belongs:** near the center or the edge, forward or back.

I'll compare old and new training on eight of your most played games. Anything that doesn't help gets left out, and I'll tell you the numbers. Levels people already have stay.

## Part 3. What real players run into

I checked the past week of visits (1,268) and walked through the main screens on a phone as a new visitor.

| What a player notices | What I found | Fix |
| --- | --- | --- |
| **The game crashes when the browser translates the page** | 23 visits hit this kind of error, mostly during a game and nearly all from countries where English isn't the main language. I got the crash screen here by imitating translation | Translated pages keep working |
| **"Build it yourself" on Create seems broken** | 30 of 288 visits tapped it and nothing happened. It's already selected, so there's nothing to see | A tap takes you down to the boards |
| **Home jumps around on phones** | Measurements from real phones are poor. I couldn't reproduce it on a first visit | Check returning and signed-in visits, and fix the cause if I find it |
| **A small loading error, mostly on Home** | 15 visits | Find it along with the jumping |

Good news: nearly everyone who signed up this week finished setting up their account (61 of 63).

I'll also fix the automatic test that keeps running out of time, and clear finished items off the to-do list.

## Part 4. Announcements

**1. "162 new looks for your pieces"** is ready and waiting as a draft.

**2. "New for your pieces: a sword swing, an Orc and a Goblin"** is ready and waiting on your desk.

**3. New, which I'll add as a draft:**

> **Give your opponent a name**
>
> The computer doesn't have to be just "the computer" anymore.
>
> - **Name it.** Your opponent's name shows beside the board when you play.
> - **Tell it how to play.** Say "attack early, but look after your Queen", then keep chatting until it feels right. Or tap a style for free.
> - **Put it in your game.** Made a game? Add your opponent, and everyone who plays it will meet it.
> - **Train it, if you like.** Every opponent is ready to play. Training is there if you want a tougher one, and it learns more from each level now.
>
> I also fixed a crash that could happen when your browser translates the page. If that stopped your game, sorry about that, and please try again.
>
> Who will you play against first?
>
> Button: **Choose a game**

I'll change any line that doesn't match what gets built.

## What's left for you afterwards

1. **Publish.** Your live site is behind: your admin desk, the new looks and the Wizard's library style aren't on it yet.
2. **On your desk:** okay the four answers to players and the sword swing news. Three short helper comments are waiting too.
3. **Switch on the other two announcements**, ideally a day or two apart.
4. **January 11:** look at the games that still have no cover.

Founding makers is already running until March 2, and the Showcase and leaderboard news are already out.

## Left out on purpose

A public library of opponents, a charge for checking ability ideas, Fusion, the quest maker, a new Forum layout and darker castle music.

**Credits:** you have about 41. There are no pictures to draw. My rough guess is 10 to 20, going by the last round.

## Technical details

- **Name and chat:** add `name` to `Training` and `Official`, cleaned in `cleanTraining` and `cleanOfficial`, newest wins in `mergeTraining`. Both live in existing JSON columns, so no migration. Ship the style's `says` line, never the player's own words.
- **Chat:** extend `styleInWords` with the current style, name and last few messages; `readStyle` still clamps the numbers. Keep the conversation on the device. Move `PracticePanel`'s style section into its own component.
- **Name on screen:** `play.tsx` (`names`), `OpponentCard`. Past games keep "Computer".
- **Training:** `learnFrom` starts from and pulls toward the proven `Learned`; `opening()` samples from shallow-search moves within a margin; `Learned` gains optional bounded `place` per piece (center, forward), applied to `pstM`/`pstE`. Older saved training reads as zero. Keep the same pass rule in `verdict.ts`.
- **Translation crash:** reproduced by wrapping text nodes in `<font>` on `/play`. Make React's `removeChild`/`insertBefore` tolerate moved nodes, and check that changing text still updates.
- **Create:** `MakeGame`/`TwoWays` scroll to `Templates` when the chosen way is tapped again.
- **Home:** layout shift p75 on mobile is 0.69 against 0.023 in a clean local run; trace React error 418 in the same pass.
- **Checks:** tests for name cleaning, merging, shipping without private words, building on a level and placement limits; a phone-size run of naming, chatting, shipping and playing, and of a translated game. Remove test data and report the shards used.
