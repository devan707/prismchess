# Dark and light

Dark is the default. Light is a choice under More and on the profile page, kept
on the device (`play:theme` in local storage). Nothing is stored in the
database.

- `src/lib/theme.ts`: reads and changes the theme. Light puts `.light` on
  `<html>`, and dark has no class. `THEME_SCRIPT` runs in the page head before
  anything is drawn, so nobody sees a flash of the wrong one.
- `src/styles.css`: both sets of colors. Use the names (`bg-card`,
  `text-muted-foreground`), not fixed colors, and a page works in both themes.
  For a fixed color, add a `dark:` version beside it.
- `prism-glass`: the main button. The default `Button` already uses it. Keep it
  to one per screen part, so it's clear what to tap.
- `prism-edge`: a thin frosted rainbow line around what is chosen, whose turn it
  is, or a win. It becomes a plain dark line in the light theme. Don't use it as
  decoration.

The board and its highlights are the same in both themes, because they sit on
the board's own squares.
