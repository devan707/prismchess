# One look for the whole game

Use these on every screen, so a player always knows where they are, how to go
back, and what to tap. Don't write a new header, button, box or title by hand.

## The frame

`AppShell` (`src/components/shell/AppShell.tsx`) goes around every screen except
a running game. It draws the top bar, the page and the five tabs.

- A tab page (Home, Play, Create, Discover, More): `<AppShell title="Create">`.
- Any other page: `<AppShell title="Friends" back="/more">`. The bar shows a back
  arrow and the page's name, which is the page's `h1`, so don't add another.
  `back` is only used when there is nothing to go back to.
- `intro`: one plain sentence under the title. `actions`: up to three buttons at
  the right end of the bar. `width`: `narrow` for forms, `wide` for grids, `full`
  for the sandbox.
- A new address needs a line in `INSIDE` in `BottomTabs.tsx`, so its tab lights up.

A running game uses `PageBar` (back, title, whose turn) and `GameTools` with
`GameTool` buttons, which stand where the tabs are and always have a name.

## Titles

- `title-page`: the name of a tab page. `AppShell` adds it.
- `title-section`: a part of a page (`h2`).
- `title-card`: a card, row or box (`h3`).

## Buttons and choices

- `<Button>`: the one thing to tap. One per screen part.
- `variant="outline"` or `"secondary"`: everything else. `"ghost"` for small,
  quiet ones, and `"destructive"` for resign and delete.
- Buttons and boxes to type in are 44 pixels tall, which a thumb can hit.
  `size="sm"` is for tight rows only.
- `pick`: one of a row of choices, such as tabs, filters or sizes. Set
  `aria-pressed`, `aria-checked` or `aria-current` on the one that's on, and it
  gets the rainbow edge. `TabsTrigger` already does this.
- An icon on its own needs an `aria-label`. If its meaning isn't obvious, give it
  a word instead.

## Boxes

- `<Card>`, or `prism-panel rounded-xl border` on something else.
- `<EmptyState art title line>`: nothing here yet, or it didn't load. The button
  inside it fixes the problem.
- `ask({ title, line, yes, danger })` from `ui/ask`: asks before anything that
  can't be undone. Never the browser's own `confirm()`.
- `askText({ title, line, yes, field })` from `ui/ask`: asks for a few words, such
  as a new name. Never the browser's own `prompt()`.
- `board-width`: put it on the box around a board, so the whole board fits a
  laptop screen above the bottom bar.
- `<NativeSelect>` from `ui/input`: a drop-down list that matches the text boxes.

## Colors

Dark is the default. Light is a choice under More and on the profile page, kept
on the device (`play:theme` in local storage). Nothing is stored in the
database.

- `src/lib/theme.ts`: reads and changes the theme. Light puts `.light` on
  `<html>`, and dark has no class. `THEME_SCRIPT` runs in the page head before
  anything is drawn, so nobody sees a flash of the wrong one.
- `src/styles.css`: both sets of colors. Use the names (`bg-card`,
  `text-muted-foreground`), not fixed colors like `text-red-500`, and a page works
  in both themes.
- `prism-edge`: a thin frosted rainbow line around what is chosen, whose turn it
  is, or a win. It becomes a plain dark line in the light theme. Don't use it as
  decoration.

The board and its highlights are the same in both themes, because they sit on
the board's own squares.
