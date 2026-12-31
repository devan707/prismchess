# Devan, Dec 27, 12:11 AM: "How hard would be escape game be if you ending a turn inside of a crossbow line of sight got you shot?"
Tried from the main chat on the-escape d6568ba, nothing built. Engine change: in rounds(), a beam guard in NOTICED with a hero in his line shoots at once
(`else if (mode === NOTICED) g.men[at + 2] = CHASE; else {shoot}` becomes `else {shoot}`).
newbie2.mjs = newbie.mjs plus FEAR=1 (never walks into a beam if it can help it). IDLE=1 SEED=11, 400 games (eye 1: 300). Paths point to a local worktree.
Won, today -> instant. Careless / careful beginner: Easy 45/61 -> 28 to 30, Medium 41/54 -> 10 to 15, Hard 0/1 -> 0/1. Shot on Medium 41/35 -> 82 to 87.
One turn ahead (eye 1, careful): Easy 62 -> 47, Medium 76 -> 70, Hard 0 -> 1 (mostly unfinished).
One instant Crossbowman at the gate only, Medium: beginners 33 to 34, shot 48 to 55.
Why: he paces onto the hero who stands still while you move the other. Suggested to Devan: Medium and Hard instant, his next line drawn faintly on the floor, Easy keeps the warning.
