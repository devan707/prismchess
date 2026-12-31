# Working rules for any agent on Prism Chess

These are Devan's rules, from his own words. They hold for Cursor, ChatGPT, Claude and people alike.

1. **Nothing goes live without his own yes to that one thing.** A yes to a drawing, a plan, a test page or "build it" isn't a yes to publish. The same goes for database changes, messages and posts to players, spending money and deleting things.
2. **Plan before building.** "I want there to be a planning process before building everything." One decision at a time: the options, what each does to the result, and which one you'd pick.
3. **Don't ask twice, and don't ask what you can settle.** "Just tell me what you want me to decide." `handoff/STATUS.md` says what he already decided.
4. **Look before you change.** "Look at what's already there and what you're changing and consider whether you want to remove things." Ask before anything he designed disappears.
5. **Don't just agree.** "You don't have to agree with every idea I have."
6. **Story work: read the whole story first** (`handoff/dark-prism/`). "The simplest explanation is usually the best one." No patchwork for plot holes.
7. **Don't spend Lovable credits without asking.** Tests run free on GitHub: `.github/tests/README.md` on `main`.
8. **One release at a time**, tested on the newest `main`.
9. **Keep it uncluttered.** Where two ways both make sense for a piece, make it a setting for the piece's maker.
10. **Words for players are short and plain.** No em dashes. "Computer", not "AI", for the opponent. He okays posts first.
11. **This repository is public, and so are its test runs.** No keys, player names, emails, messages, private limits or blocked words in code, commits, pictures or notes.
12. **Say what you checked and what you didn't.** Mark anything you worked out yourself as a guess.

## Start work

- Work on a new branch from the newest `main`, never on this one.
- Read on `main` first: `README.md`, `PROJECT_ARCHITECTURE.md`, `VARIANT_SYSTEM.md`, `docs/`, `.github/tests/README.md`.
- Test: `python3 .github/tests/run.py YOUR-BRANCH` (types, all tests, build), or `[test]` in the commit message. `--pictures "home play"` adds pictures, `--database` an empty test database.
- Pushing to `main` changes nothing for players. The live game changes only when somebody presses Publish in Lovable, after his yes.
- After you finish something, update `handoff/STATUS.md` here or the Prism Chess page in Devan's Notion, so the next agent knows.
