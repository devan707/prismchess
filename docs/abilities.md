# Adding an ability without crowding the builder

Players ask for new abilities, and each one that gets built is for everybody. The piece maker has to
stay short on the surface while it gets deeper. So a new ability is added in this order:

1. **A setting first.** Most requests are a new choice inside a sentence that exists (see
   `src/game/sentences.ts`). "Goes underground and can't be taken" is a guard that lasts a few turns:
   a new word in the guard sentence, and no new button.
2. **Rare choices start behind More.** An option is marked `more` unless most players would want it.
3. **A new kind is the last resort**, only when the idea fits none of the kinds in `ABILITY_KINDS`.
   If that list gets long, the less used kinds go under "More abilities".
4. **Use decides what's up front.** A choice many pieces use moves out of More. One nobody uses stays.
5. **The Wizard reaches everything**, More included, so a player who says what they want never has to
   look for it.

The variant maker follows the same order: common rules first, the rest behind More.

No ability is built for one player alone. It would still be game code that the computer opponent has
to understand, and a shared game shows it to everybody anyway. The player who asked is named in the
Blacksmith's update when it's built.

## Before building one

Read `list_note` and `talk` on the request: what they want, what they were asked and what they said. Then
check it against the code as it is now (`vocabulary()` in `src/game/wish.ts`, `sentences.ts`, `powers.ts`).
It may have been built since, or something close may only need a setting. When `list_unclear` is true,
nobody knows for sure what they meant: ask the player before building it.

## The list

What the game can't do yet is on a private list: `piece_ability_requests.list_state` is `asked`,
`building`, `live` or `no_fit`, and `list_note` says what's missing. The staff see it on `/admin/npcs`.
The Blacksmith tells the player it's being looked at when a clear ask goes on. The same ask from
another player points at that one item (`list_same_as`) and does not make a second line. A request
the game already has, or that does not fit, never goes on the list, and it leaves the waiting list
once he answers. He reads a bug report too. If the game already does what they asked, he says so
and points to the card. If the game is working and the report is a misunderstanding, he explains
what happened. If it looks like a real bug, or he is not sure, he tells the player it was passed
to a person, staff get the notice, and the report stays waiting. He does not fix the game, and he
does not add an ability. After staff mark a real bug fixed, he writes that it is fixed. That
closing note waits for staff okay before it goes out. A complaint is for a person: he notifies,
and it stays waiting. Only an unclear or too strong ask notifies. When it's built, or doesn't fit, set
`list_state`, and put the Blacksmith's answer back in line: set that request's row in `npc_replies` to
`waiting` with the new `draft` and `body`. It goes out once the staff okay it. If that closing
reply does not finish, it comes back to the staff. A notice already written is not sent again.
A staff reply does not put the first answer back in line.
