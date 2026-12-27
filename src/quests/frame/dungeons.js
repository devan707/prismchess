// Every dungeon is described here and only here. Draw a new one and it plays.
//   space  no square        .  floor        #  stone (blocks walking, arrows and spells)
//   D  the door, in and out        C  the treasure chest
//   heroes:   W Warrior   A Archer   Z Wizard
//   enemies:  s Skeleton  n Necromancer  a Assassin  L Lich King  G Dragon
// onLift: what turns up the first time a hero lifts the chest, where (row and column of the drawing,
// from 0), and after how many of the enemies' turns.
// A drawing can be up to 11 rows of 11.
// powers: what a hero can do instead of moving, by its letter. The Wizard's: its staff lights up, and every enemy
// in its view within `range` squares misses its next `turns` turns. Then it takes `recharge` turns to be ready again,
// and `first` turns before the first time. Stone stops the light, and a hero with the chest can't use its power.
// intro: its own few steps for a first visit. A quest without one starts straight away.
export const DUNGEONS = [
  {
    id: "dungeon-raid",
    name: "Dungeon Raid",
    map: [
      "     C     ",
      "    sLs    ",
      "   .#.#.   ",
      "  .s.n.s.  ",
      " .#.....#a ",
      "....###....",
      " .s....... ",
      "  .#...#.  ",
      "   .....   ",
      "    AWZ    ",
      "     D     ",
    ],
    // The story, a line or two at each stage.
    story: {
      aim: "Steal the treasure. Get out alive.",
      mission: ["The Lich King stole a kingdom's treasure and hid it at the far end of this dungeon.", "Three of you made it through the door.", "Find the chest. Bring it back here."],
      lifted: ["You have the chest", "The floor is shaking. Get out!"],
      landed: ["The dragon is awake", "It stands between you and the door."],
      won: "The door slams shut behind you.",
      late: "The door closed with you still inside.",
      lost: "Three more helmets for the Lich King's wall.",
    },
    // The short intro on the board, see lesson() in game.js. on: what lights up. say: before the tap.
    // then: after a piece is tapped and its squares show. A step without it goes on with the tap.
    intro: [
      { on: "hero", say: "Tap a hero to see where it can move", then: "The blue dots are where it can go" },
      { on: "enemy", say: "Tap an enemy to see its moves and attacks", then: "It moves to the circles and attacks on red" },
      { on: "chest", say: "Grab the chest" },
      { on: "door", say: "Then carry it out alive" },
    ],
    onLift: { piece: "G", at: [7, 5], after: 2 },
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 10, first: 0 } },
  },
];
