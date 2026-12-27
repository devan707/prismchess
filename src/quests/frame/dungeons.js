// Every dungeon is described here and only here. Draw a new one and it plays.
//   space  no square        .  floor        #  stone (blocks walking, arrows and spells)
//   D  the door, in and out        C  the treasure chest
//   heroes:   W Warrior   A Archer   Z Wizard
//   enemies:  s Skeleton  n Necromancer  a Assassin  L Lich King  G Dragon  x Crossbowman
// onLift: what turns up the first time a hero lifts the chest, where (row and column of the drawing,
// from 0), and after how many of the enemies' turns.
// A drawing can be up to 11 rows of 11.
// intro: its own few steps for a first visit. A quest without one starts straight away.
//
// A quest with goal "everyone" has no chest: every hero has to get out of the door. It can also have:
//   things   what a hero can step on, once. on: its letter in the drawing. is: what it looks like. Then what it does:
//            opens: the letter of the squares it unlocks, a thing's own square too. arms: the hero who can attack once he has it.
//            frees: the letter of a hero who was locked in at `cell`, and joins you.
//   rooms    cells with bars around them, from one corner to the other. The way in is straight across the door square.
//   onAlarm  the first enemy that falls rings the alarm: this piece comes after that many enemy turns.
//   levels   what a level does differently here than in LEVELS in engine.js.
//   shield   false: the Warrior doesn't have his shield here.
const cells = (left, right, rows) => rows.flatMap((r) => [
  { from: [r, left], to: [r + 1, left + 1], door: [r + 1, left + 1] },
  { from: [r, right], to: [r + 1, right + 1], door: [r + 1, right] },
]);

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
  },
  {
    id: "the-escape",
    name: "The Escape",
    look: "night",
    goal: "everyone",
    shield: false,
    map: [
      " ###D####  ",
      " .s..x.s.  ",
      " ........  ",
      " ........  ",
      " ........  ",
      " w.......  ",
      " ......kc  ",
      " ........  ",
      " ........  ",
      " b......y  ",
      " Wl......  ",
    ],
    rooms: cells(1, 7, [1, 3, 5, 7, 9]),
    things: [
      { on: "b", is: "bar", opens: "l" },
      { on: "w", is: "sword", arms: "W" },
      { on: "y", is: "key", opens: "k" },
      { on: "k", is: "cell", frees: "A", cell: "c" },
    ],
    onAlarm: { piece: "a", at: [1, 5], after: 5 },
    clock: 4 * 60,
    levels: { easy: { slack: 80 }, hard: { depth: 4, slack: 0, ms: 2000, ass: 5, assMs: 2000, cover: 150 } },
    prizes: { easy: "Bronze key", normal: "Silver key", hard: "Gold key" },
    story: {
      aim: "Get your sword. Free the Archer. Get out.",
      heading: "Your quest",
      mission: ["The Lich King took your castle in the night. You woke up in a cell, without your sword or your shield.", "One bar in your cell is loose, but the guards will hear you.", "Get your sword, find the key to the Archer's cell, and get both of you out of the gate."],
      freed: ["The Archer is free", "Now you're two. Get your sword, and get out together."],
      freedLast: ["The Archer is free", "You have your sword. Now get out together."],
      alarm: ["The alarm is ringing", "Something worse than the guards is on its way."],
      landed: ["The Assassin is here", "He strikes from the shadows. Stay close to each other."],
      won: "The Lich King is already on the road, with the treasure and your shield.",
      late: "The gate is locked for the night.",
      lost: "They put you both back in your cells.",
    },
    intro: [
      { on: "hero", say: "This is you. Tap the Warrior", then: "Go to the loose bar. It opens your lock" },
      { on: "sword", say: "Your sword. Without it, you can't attack" },
      { on: "key", say: "The key to the Archer's cell" },
      { on: "cell", say: "Bring it here to free the Archer" },
      { on: "enemy", say: "The guards hunt you. Tap one to see how", then: "Don't end your turn on a red square" },
      { on: "door", say: "Get both of you out of this gate" },
    ],
    guide: [
      "You move one hero, then one enemy moves. Get both heroes out of the gate to win. If either one is taken, it's over.",
      "Pull the loose bar in your cell first. It opens your lock.",
      "Your sword is in one cell, and the key to the Archer's cell is in another. You choose which comes first. The gate only opens once you have your sword and the Archer is free.",
      "Without his sword the Warrior can walk, but he can't attack. He has no shield here, so he can be taken from any side.",
      "The guards come for you from the first turn. Each of them takes a hero who ends a turn where he can reach.",
      "The first guard who falls rings the alarm. Then something worse comes through the gate.",
      "Tap any piece to see what it can do. Danger shows every square where you can be taken.",
    ],
    who: ["war", "arc", "ske", "bow", "ass", "sword", "key", "bar", "door"],
    // What reads differently here than in words.js.
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn, and can attack on both. No shield yet.", bare: "Up to 2 steps a turn. No sword yet, so he can't attack.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction.",
        "Without his sword he can't attack. Once he has it, he can take an enemy on either step.",
        "After the first step, tap him again to stay there.",
        "His shield is gone, so he can be taken from any side."] },
      arc: { name: "Archer", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "He goes 1 square in any direction, and can capture that way.",
        "He can also jump 2 squares forward, back or sideways, but he can't capture that way.",
        "Instead of moving, he can shoot an enemy 2 or 3 squares away diagonally. He stays where he is.",
        "The arrow flies over other pieces, but walls and bars stop it."] },
      ske: { name: "Skeleton guard", short: "Steps 1 square straight. Takes 1 square diagonally.", lines: [
        "He takes a hero 1 square away diagonally, in any direction.",
        "Otherwise he steps 1 square forward, back or sideways, but only onto an empty square."] },
      bow: { name: "Crossbowman", short: "Steps 1 square diagonally. Shoots straight, 2 or 3 squares away.", lines: [
        "He shoots the first hero in a straight line from him, 2 or 3 squares away. He stays where he is.",
        "He can't hit a hero right next to him, so rushing him works.",
        "Walls and bars stop his bolts, and so does anyone standing in between. The cells are good cover.",
        "Instead of shooting, he can step 1 square diagonally. So he always stays on the color he started on."] },
      ass: { name: "Assassin", short: "Creeps 1 square a turn, but strikes from 3 steps away.", lines: [
        "He comes in after the alarm. He creeps 1 square each turn, in any direction.",
        "To strike, he takes 3 quick steps and captures on the third. They can't go in one straight line or turn back sharply.",
        "He can't pass a square next to one of your heroes, except the hero he's striking. So heroes near each other protect one another.",
        "He can't take a hero right next to him, so close in on him."] },
      door: { name: "The gate", short: "Get both heroes out here to win. It opens once you have your sword and the Archer.", lines: [
        "Both heroes have to go out here. The first one out is safe and waits for the other.",
        "You can't leave without your sword, or while the Archer is locked in.",
        "Enemies can't stand here."] },
      stone: { name: "Wall", short: "Nobody walks through it. It stops arrows and bolts too.", lines: [
        "Nobody can walk through a wall or through bars. The way into a cell is its door.",
        "Walls and bars stop arrows and bolts, so a cell is a good place to hide."] },
      bar: { name: "The loose bar", short: "Step on it to pick it up. It opens your lock.", lines: [
        "Step on it to pick it up. That ends your turn, and the lock on your cell opens."] },
      sword: { name: "Your sword", short: "Step on it to pick it up. Then you can attack.", lines: [
        "The Warrior picks it up by stepping on it. That ends the turn.",
        "From then on he can take enemies. Guards leave it where it is."] },
      key: { name: "The key", short: "Step on it to pick it up. It opens the Archer's cell.", lines: [
        "Step on it to pick it up. That ends your turn, and then you can open the Archer's cell.",
        "Guards leave it where it is."] },
      cell: { name: "The Archer's cell", short: "Find the key, then step on this door to free the Archer.", lines: [
        "It's locked until you have the key. Then step on the door and the Archer is free. That ends your turn, and he joins you.",
        "Guards can't take him while he's locked in."] },
    },
  },
];
