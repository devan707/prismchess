# Notes on finished features

Live, kept for the reasons and rules behind them. `docs/abilities.md` on `main` is the newest word on abilities.

- `our-pieces-powers`: everything our own pieces can do, opened to players. Read part 5 and 6 first, they win over part 2.
- `new-abilities`: resting moves, placing several at once, carrying.

Two more things that are only words:

- **The Wizard's picture style.** Four styles exist in `src/lib/drawing-looks.ts` (cartoon, carved, pixel, crystal), and covers have their own four. Suggested: one that matches our marble pieces, as the default. Devan hasn't picked. A new style is one line there and one in `STYLE` in `src/lib/drawing.server.ts`.
- **The game's AI on Devan's own account.** Branch `own-ai`. One setting, `AI_THROUGH`, switches it, and without it everything stays as it is. The words on `src/routes/privacy.tsx` have to change with it. "Not yet." Never ask for a key in a chat: Devan makes it and saves it himself.
