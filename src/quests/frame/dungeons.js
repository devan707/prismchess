// Every dungeon is described here and only here. Draw a new one and it plays.
//   space  no square        .  floor        #  stone (blocks walking, arrows and spells)
//   D  the door, in and out        C  the treasure chest
//   heroes:   W Warrior   A Archer   Z Wizard
//   enemies:  s Skeleton  n Necromancer  a Assassin  L Lich King  G Dragon  x Crossbowman
// onLift: what turns up the first time a hero lifts the chest, where (row and column of the drawing,
// from 0), and after how many of the enemies' turns.
// A drawing can be up to 11 rows of 11.
// powers: what a hero can do instead of moving, by its letter. The Wizard's: its staff lights up, and every enemy
// in its view within `range` squares misses its next `turns` turns. Then it takes `recharge` turns to be ready again,
// and `first` turns before the first time. Stone stops the light, and a hero with the chest can't use its power.
// intro: its own few steps for a first visit. A quest without one starts straight away.
//
// A quest with goal "everyone" has no chest: every hero has to get out of the door. It can also have:
//   things   what a hero can step on, once. on: its letter in the drawing. is: what it looks like. Then what it does:
//            opens: the letter of the squares it unlocks, a thing's own square too. arms: the hero who can attack once he has it.
//            frees: the letter of a hero who was locked in at `cell`, and joins you.
//   rooms    cells with bars around them, from one corner to the other. The way in is straight across the door square.
//   guards   who walks here. is: his letter. walk: his round, from corner to corner. look: which way he looks at each stop
//            (0 up, 2 right, 4 down, 6 left), for one who stands watch. Every guard takes his next step on every enemy turn,
//            so nothing is left to chance and a level is a puzzle.
//   sight    how many squares ahead a guard's lantern shines. It's all he sees. reach: the same once he's after somebody.
//   raised   once he's after somebody he holds his lantern up, and the light starts 3 squares wide.
//   pace     how many squares he runs a turn towards somebody he sees. trails: he sees where you slip to when you leave his light.
//   quits    how many turns he looks around where he saw you last before he gives up, 0 is never.
//   relief   after how many turns a new guard comes in for one who fell. shields: the letters of those who can't be taken from the front.
//   loud     on a thing: it makes a noise, and the nearest guard comes. A sword fight does too. An arrow doesn't.
//   beam     on a guard: the Crossbowman who never leaves his post. His light is one long line. He aims at whoever ends a turn in it, and shoots if they end the next one there too.
//   levels   a level's own drawing and guards, in place of the ones above.
//   faces    the painted portraits for the story: when it opens, once he has his sword, once somebody is free (img/face-*.webp).
//   shield   false: the Warrior doesn't have his shield here.
//
// More parts, first used in The Road:
//   wide     how many squares wide the drawing is. A quest that says so can be as tall as it likes, and the view follows the heroes.
//   T tree  R rock  K wagon   block everybody, like stone.   ~  water: nobody walks on it, arrows and light go over it.
//   =        a broken bridge. It's whole again once the first torch has gone out, see hunt.
//   t        a torch that lies there from the start. u: one that only shows once the first has gone out. Up to 30 together. Whoever steps on it lights it. It lights his square and the 8 around it. No hound goes in there
//            or takes anybody there, and one that's caught in it backs away. Whoever carries it goes one square any way, like a king,
//            and can't shoot, burst or use his shield. Instead of moving he can hand it to the hero beside him. h: a hound that's there from the start.
//   held     on a thing: the letter of the enemy who has it. He stands on its square, and it's yours to pick up once he's gone.
//   gives    on a thing, "shield": the Warrior has no shield until he steps on it. by: the letter of the only hero who can pick it up. extra: you can win without it. got: what it says then.
//   hunt     a pack that comes after you. Every hound comes one square closer on every enemy turn. Near enough, it crouches, and the turn after it jumps
//            at whoever is still in reach outside the light. So nothing here is left to chance. Whoever they get ends the quest. When the first torch goes out it's dark for
//            a moment, and then `joins` comes out beside whoever held it with a burst of light: the bridge is whole and the other torches show up.
//      last   who goes out last. joins: who comes with the light. ready: after how many turns he can burst again.
//      bolt   how far a Crossbowman on the far bank shoots along the bridge, once it's whole. The shield stops him.
//      fuel   how many turns a torch burns.
//      reach  from how many squares away a hound jumps. far: one that's further away than this loses you.
//      start  on which turn the first hound comes. every: how many turns until the next. cap: how many there can be at once. then, most: the same two after the Wizard's light.
//      stay   how many hounds stay after the Wizard's light, stunned for `daze` turns. The others run off.
//
// Goal "gate", first used in The Gate: every hero has to pull a chain in front of the way out, and whoever falls gets up again.
//   g        a Skeleton who stays near the square he starts on.
//   rise     whoever falls leaves bones, and gets up as a Skeleton once their number runs out. Your heroes do too, against you.
//            While a hero stands on the bones the number stands still. down: how many turns he lies there. sooner: how many fewer each time he falls again.
//            moves: how many Skeletons move on an enemy turn.
//            leash: how far the ones called g go from their square. slips: how often one of them just wanders, 0 to 1.
//   first    under levels: the board for the first steps.
//   loops    how many seconds each of its three pieces of music lasts, when it has its own (TUNES in page.ts).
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
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 10, first: 0 } },
  },
  {
    id: "the-escape",
    name: "The Escape",
    look: "night",
    goal: "everyone",
    shield: false,
    map: [
      " ###D####  ",
      " ........  ",
      " ........  ",
      " ........  ",
      " ........  ",
      " .......y  ",
      " w.......  ",
      " ........  ",
      " ........  ",
      " b.......  ",
      " Wl....kc  ",
    ],
    guards: [
      { is: "x", walk: [[1, 5]], look: [4] },
      { is: "s", walk: [[3, 6], [3, 3]] },
      { is: "s", walk: [[7, 6], [4, 6]] },
      { is: "s", walk: [[5, 3], [5, 5]] },
    ],
    levels: {
      easy: { sight: 2 },
      normal: {
        map: [
          " ###D####  ",
          " ........  ",
          " ........  ",
          " ........  ",
          " ........  ",
          " w.......  ",
          " ........  ",
          " ........  ",
          " y.....kc  ",
          " b.......  ",
          " Wl......  ",
        ],
        guards: [
          { is: "x", walk: [[1, 3], [1, 6]], look: [4], beam: true },
          { is: "s", walk: [[4, 5], [7, 5]] },
          { is: "s", walk: [[7, 6], [4, 6]] },
          { is: "s", walk: [[4, 1], [4, 4]] },
          { is: "s", walk: [[3, 3], [3, 6]] },
        ],
      },
      // On Hard they run 2 squares a turn once they see you, with the lantern held up, and see where you slip away to.
      hard: {
        pace: 2, reach: 4, raised: true, trails: true,
        map: [
          " ###D####  ",
          " ........  ",
          " ........  ",
          " ........  ",
          " ........  ",
          " w.......  ",
          " ........  ",
          " ........  ",
          " y.....kc  ",
          " b.......  ",
          " Wl......  ",
        ],
        guards: [
          { is: "x", walk: [[1, 3], [1, 4]], look: [4], beam: true },
          { is: "x", walk: [[1, 6], [1, 5]], look: [4], beam: true },
          { is: "s", walk: [[5, 3], [5, 6]] },
          { is: "s", walk: [[10, 3], [7, 3]] },
          { is: "s", walk: [[3, 6], [3, 3]] },
          { is: "s", walk: [[7, 4], [10, 4], [10, 6], [7, 6], [7, 4]] },
        ],
      },
    },
    sight: 3,
    quits: 2,
    relief: 8,
    shields: ["s"],
    rooms: cells(1, 7, [1, 3, 5, 7, 9]),
    things: [
      { on: "b", is: "bar", opens: "l" },
      { on: "l", is: "lock", loud: true },
      { on: "w", is: "sword", arms: "W" },
      { on: "y", is: "key", opens: "k" },
      { on: "k", is: "cell", frees: "A", cell: "c" },
    ],
    clock: 6 * 60,
    faces: { mission: "captive", armed: "sword", freed: "archer" },
    prizes: { easy: "Bronze key", normal: "Silver key", hard: "Gold key" },
    // What it says under each level, and in the menu.
    tell: { easy: "4 guards. Unlimited take backs.", normal: "5 guards, closer together. 2 take backs.", hard: "6 guards who run after you. 6 minute clock, no take backs." },
    menu: {
      easy: "Easy has 4 guards, and you can take back as often as you like.",
      normal: "Medium is another puzzle, with 5 guards, and the Crossbowman shoots down the whole corridor. You get 2 take backs a game.",
      hard: "Hard is another puzzle, with 6 guards who run 2 squares a turn once they see you. Two of them are Crossbowmen at the gate. There are no take backs, and you have 6 minutes. The clock runs only on your turns.",
    },
    story: {
      aim: "Get your sword. Free the Archer. Get out.",
      heading: "Your quest",
      mission: ["You woke up in a cell, without your sword or your shield.", "It's dark down here, and the guards carry lanterns. Stay out of their light.", "Pry your door open with the loose bar, get your sword, free the Archer, and get both of you out of the gate."],
      armed: ["You have your sword", "Now you can attack. Come at the guards from the side."],
      freed: ["The Archer is free", "His arrows make no noise. Now get your sword, and get out together."],
      freedLast: ["The Archer is free", "You have your sword. Now get out together."],
      won: "The Lich King is already on the road, with the treasure and your shield.",
      late: "The gate is locked for the night.",
      lost: "They put you both back in your cells.",
    },
    // The painted opening, once for every player, and again from How to play. at: seconds. from, to: where the camera looks on the 1080x1350 picture, and how close.
    opening: { title: 14.6, end: 17.2, shots: [
      { pic: "1-castle", at: 0, from: [540, 675, 1.02], to: [543, 560, 1.17], say: "The Lich King took the castle in the night." },
      { pic: "2-capture", at: 3.7, from: [540, 640, 1.2], to: [540, 690, 1.03], say: "You are the Warrior who stood in his way." },
      { pic: "3-cell", at: 7.4, from: [520, 700, 1.02], to: [560, 650, 1.19], say: "At dawn, you join his army of the dead." },
      { pic: "4-loose-bar", at: 11.1, from: [560, 690, 1.03], to: [600, 640, 1.2], say: "But one bar is loose." },
    ] },
    // go: a real turn, played on the Easy board, which is the same every time. rest: turns go by until no guard is after you.
    intro: [
      { on: "go", at: [9, 1], say: "You're the Warrior. Tap the glowing bar" },
      { on: "light", say: "It's dark here, so each guard has a lantern" },
      { on: "light", say: "He only sees what it lights. Stay out of it" },
      { on: "enemy", say: "Tap a guard to see his round", then: "He walks it over and over, a step a turn" },
      { on: "go", at: [10, 2], say: "Pry your door open. A guard will hear it" },
      { on: "go", at: [9, 3], say: "He's coming! You take 2 steps, he takes 1" },
      { on: "go", at: [8, 2], say: "Hide in the next cell, out of his light" },
      { on: "rest", say: "He looks around for 2 turns, then gives up" },
      { on: "sword", say: "Your sword. Without it, you can't attack" },
      { on: "key", say: "The key to the Archer's cell" },
      { on: "cell", say: "Bring it here to free the Archer" },
      { on: "door", say: "Get both of you out of this gate" },
    ],
    guide: [
      "You move one hero, or wait. Then every guard takes one step. Get both heroes out of the gate to win. If either one is taken, it's over.",
      "Take the loose bar and pry your door open. The noise brings the nearest guard to your cell, so get out and hide in another one.",
      "Each guard walks the same round over and over. The arrow shows his next step, and tapping him shows the whole round.",
      "It's dark, and each guard carries a lantern. He sees only what it lights up. End your turn in his light and he comes after you. Walls and bars block it.",
      "A red ! means he sees you. You take 2 steps a turn and he takes 1, so run. Out of his light it turns into a ?. He walks to where he saw you last, looks around for 2 turns, and gives up. On Hard the guards run too.",
      "On Medium and Hard the Crossbowman paces at the gate, and his light is one long line. If he aims at you, end your next turn out of that line, or he shoots.",
      "Guards carry shields, so take them from the side or from behind. A sword fight brings the next guard. An arrow makes no noise.",
      "A guard who falls is replaced through the gate 8 turns later.",
      "Your sword and the Archer: you choose which comes first. The gate opens once you have both.",
    ],
    who: ["war", "arc", "ske", "bow", "sword", "key", "bar", "door"],
    // What reads differently here than in words.js.
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn, and can attack on both. No shield yet.", bare: "Up to 2 steps a turn. No sword yet, so he can't attack.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction.",
        "Without his sword he can't attack. Once he has it, he can take a guard on either step, from the side or from behind.",
        "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap him again to stay there.",
        "His shield is gone, so he can be taken from any side."] },
      arc: { name: "Archer", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "He goes 1 square in any direction, and can capture that way.",
        "He can also jump 2 squares forward, back or sideways, but he can't capture that way.",
        "Instead of moving, he can shoot a guard 2 or 3 squares away diagonally. He stays where he is, and nobody hears it.",
        "The arrow flies over other pieces, but walls, bars and a shield held his way stop it."] },
      ske: { name: "Skeleton guard", short: "Walks his round. He sees only what his lantern lights up.", hunt: "He sees you. He takes you from 1 square away, diagonally.", search: "He can't see you. He goes to where he saw or heard you last, looks around and gives up.", lines: [
        "He walks the same round over and over, one step a turn. He sees only what his lantern lights up.",
        "Once he sees you he comes after you, 1 square a turn. He takes you if you're 1 square away diagonally. On Hard he runs 2 squares, and holds his lantern up to see more.",
        "His shield covers his front. Take him from the side or from behind.",
        "Get out of his light and he walks to where he saw you last. He turns his lantern around there for 2 turns, then goes back to his round."] },
      bow: { name: "Crossbowman", short: "Stands watch. He sees only what his lantern lights up.", hunt: "He sees you. Shoots straight, 2 or 3 squares away.", search: "He lost you. He looks around where he saw you last and gives up.", lines: [
        "He stands watch, and sees only what his lantern lights up.",
        "Once he sees you, he shoots the first hero in a straight line from him, 2 or 3 squares away, or steps 1 square diagonally.",
        "He can't hit a hero right next to him, and he has no shield, so rushing him works.",
        "Walls, bars and anyone standing in between stop his bolts."],
        // How he is on the levels where he paces at the gate, see beam above.
        beam: { short: "Paces at the gate. He sees and shoots along one long line.", hunt: "He's aiming! End your turn out of his line, or he shoots.", search: "You got out of his line. He lowers his crossbow.", lines: [
          "He paces side to side at the gate. His lantern lights one long line, all the way down the corridor.",
          "End your turn in his line and he stops and aims. If you end your next turn there too, he shoots.",
          "Get out of his line and he goes back to pacing. He never leaves the gate.",
          "Walls, bars and anyone standing in between stop his bolts. He has no shield, so rush him from the side, or let the Archer shoot him."] } },
      door: { name: "The gate", short: "Get both heroes out here to win. It opens once you have your sword and the Archer.", lines: [
        "Both heroes have to go out here. The first one out is safe and waits for the other.",
        "You can't leave without your sword, or while the Archer is locked in.",
        "Enemies can't stand here."] },
      stone: { name: "Wall", short: "Nobody walks through it. It stops arrows and bolts too.", lines: [
        "Nobody can walk through a wall or through bars. The way into a cell is its door.",
        "Walls and bars stop arrows and bolts, so a cell is a good place to hide."] },
      bar: { name: "The loose bar", short: "Step on it to pick it up. You can pry your door open with it.", lines: [
        "Step on it to pick it up. That ends your turn, and then you can pry your door open."] },
      lock: { name: "Your cell door", short: "Get the bar, then step here to pry it open. A guard will hear.", lines: [
        "With the loose bar in hand, step on the door to pry it open. That ends your turn.",
        "It's loud. The nearest guard comes to look, so wait for the right moment."] },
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
  {
    id: "the-road",
    name: "The Road",
    look: "night road",
    loops: [49.0909, 19.2857, 43.6363],
    goal: "everyone",
    wide: 7,
    // Every word of the story is here and in `words` below, so it can change without touching the game.
    story: {
      aim: "One torch. Many hounds. Keep moving.",
      heading: "Your quest",
      mission: ["You got out of the castle, and now the hounds are after you.", "They fear fire, and you have only one torch. Get as far as you can before it goes out.", "One of the guards who locked you up has your shield. Take it back."],
      light: ["The Wizard", "His light stuns the hounds, shows you more torches and mends the bridge. Now get all three of you across."], next: "Run! Get to the next torch",
      out: "You're all across!", caught: "The hounds got you",
      wonHead: "You all got across", lostHead: "The hounds got you",
      won: "The river is between you and the hounds, and now there are three of you.",
      late: "The hounds closed in.",
      lost: "The Wizard's bridge goes dark.", early: "Stay close to the torch.",
    },
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 6, first: 0 } },
    // Easy's road, with every number of the hunt. Medium and Hard have their own below.
    map: [
      "  D    ",
      "~~=~~~~",
      "~~=~~~~",
      "~~=~~~~",
      "......T",
      "T....R.",
      "TT.TTTT",
      "T.S...u",
      "......K",
      "T.....K",
      "u.R....",
      "TTTT.TT",
      "TTTT.TT",
      ".....u.",
      "T......",
      "...R..T",
      "TT.TTTT",
      "TT.TTTT",
      ".......",
      "T.....T",
      "...t...",
      "..W.A..",
      "T.....T",
    ],
    things: [{ on: "S", is: "shield", gives: "shield", by: "W", held: "s", extra: true, got: "Your shield! It points the way you step" }],
    hunt: { joins: "Z", last: "Z", ready: 0, bolt: 4, fuel: 18, reach: 2, far: 9, start: 4, every: 4, cap: 4, stay: 2, daze: 4, then: 7, most: 3 },
    levels: {
      normal: {
        map: [
          "    D  ",
          "~~~~=~~",
          "~~~~=~~",
          "~~~~=~~",
          "T......",
          ".R....T",
          "TTTT.TT",
          "TTTT.TT",
          "..u.S..",
          "K......",
          "K.....T",
          "...R...",
          "TT.TTTT",
          "TT.TTTT",
          "TT.TTTT",
          ".u.....",
          "......T",
          "T..R...",
          "TTTT.TT",
          "TTTT.TT",
          "......h",
          "T.....T",
          "...t...",
          "..A.W..",
          "T.....T",
        ],
        hunt: { joins: "Z", last: "Z", ready: 0, bolt: 4, fuel: 14, reach: 2, far: 9, start: 3, every: 3, cap: 6, stay: 2, daze: 3, then: 5, most: 6 },
      },
      hard: {
        map: [
          "  D    ",
          "~~=~~~~",
          "~~=~~~~",
          "~~=~~~~",
          "......T",
          "T....R.",
          "TT.TTTT",
          "TT.TTTT",
          "TT.TTTT",
          ".RS.u..",
          "......K",
          "T.....K",
          "...R...",
          "TTTT.TT",
          "TTTT.TT",
          "TTTT.TT",
          "......u",
          "T......",
          "...R..T",
          "TT.TTTT",
          "TT.TTTT",
          "h......",
          "T.....h",
          "...t...",
          "..W.A..",
          "T.....T",
        ],
        hunt: { joins: "Z", last: "Z", ready: 0, bolt: 4, fuel: 11, reach: 2, far: 9, start: 2, every: 2, cap: 7, stay: 2, daze: 3, then: 3, most: 6 },
      },
      first: {
        map: [
          "  D    ",
          "~~=~~~~",
          "~~=~~~~",
          "~~=~~~~",
          "......T",
          "T..R...",
          ".....SK",
          "......K",
          ".......",
          "h..t...",
          "..W.A..",
          "T.....T",
        ],
        hunt: { joins: "Z", last: "Z", ready: 0, bolt: 4, fuel: 12, reach: 2, far: 9, start: 99, every: 99, cap: 7, stay: 2, daze: 3, then: 99, most: 8 },
      },
    },
    clock: 8 * 60,
    prizes: { easy: "Bronze shield", normal: "Silver shield", hard: "Gold shield" },
    tell: { easy: "18 turns a torch. Unlimited take backs.", normal: "14 turns a torch, and more hounds. 2 take backs.", hard: "Fewer torches, 11 turns each. 8 minute clock, no take backs." },
    menu: {
      easy: "On Easy a torch burns for 18 turns, and you can take back as often as you like.",
      normal: "On Medium a torch burns for 14 turns, and more hounds come. You get 2 take backs a game.",
      hard: "On Hard there are fewer torches, and each one burns for only 11 turns. There are no take backs, and you have 8 minutes. The clock runs only on your turns.",
    },
    // The first steps, on the board called first above.
    intro: [
      { on: "go", by: "W", at: [9, 3], say: "Take the torch. Tap the glowing square" },
      { on: "lamp", say: "Its light keeps hounds off for 12 turns" },
      { on: "hound", say: "A hound! Crouched, it's ready to jump" },
      { on: "go", by: "W", at: [9, 2], say: "Step closer, and the light drives it back" },
      { on: "go", by: "A", at: [7, 1], say: "Now your Archer. Shoot it, 3 squares away" },
      { on: "shield", say: "This guard has your shield. Get beside him" },
      { on: "bridge", say: "The bridge is broken. Someone will come" },
    ],
    guide: [
      "You move one hero, or wait. Then every hound comes one square closer.",
      "A hound that gets near you crouches, and its eyes turn red. On its next turn it jumps at a hero up to 2 squares away.",
      "Step on a torch to light it. No hound goes into its light or takes anybody who stands in it: the hero who carries it, and every square around him.",
      "You start with one torch, and its number is how many turns it still burns. When it goes out, the Wizard comes with a flash of light. Then there are more torches ahead, so the further you got, the better.",
      "Whoever carries a torch goes 1 square a turn, any way, and can take a hound that way. He can't shoot or use his shield. Handing the torch to the hero beside him takes a turn.",
      "A guard on the road has your shield, and you need it on the bridge. He turns to whoever is nearest and strikes the three red squares in front of him. Torchlight doesn't stop him.",
      "The shield covers his front, so one of you draws his eye while another takes him from the side or from behind. If it isn't the Warrior who takes him, the Warrior still has to pick up the shield.",
      "In some places the only way through is the road, one behind the other. Work out who goes first, who carries the torch and who goes last.",
      "If a hound gets anyone, it's over. The bridge is broken until the Wizard comes and mends it.",
      "Get all three across. A Crossbowman shoots down the bridge at the first one in his way. The Warrior's shield stops him, so let the Warrior go first, without a torch.",
      "The bridge is the Wizard's light, so he crosses last.",
    ],
    who: ["war", "arc", "wiz", "hound", "ske", "bow", "torch", "shield", "door"],
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", bare: "Up to 2 steps a turn. A guard has his shield.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction. He can take an enemy on either step.",
        "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap him again to stay there.",
        "Once he has his shield, it points the way he last stepped. No hound or arrow gets past it from the front or from either front corner.",
        "A hound that jumps into the shield is stunned for 2 turns.",
        "With a torch in his hand he goes 1 square a turn, and the shield is down."] },
      arc: { name: "Archer", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "He goes 1 square in any direction, and can take an enemy that way.",
        "He can also jump 2 squares forward, back or sideways, but he can't take anyone that way.",
        "Instead of moving, he can shoot an enemy 2 or 3 squares away diagonally. He stays where he is.",
        "The arrow flies over other pieces and over the river. Trees and rocks stop it.",
        "With a torch in his hand he goes 1 square a turn, and he can't shoot."] },
      wiz: { name: "Wizard", short: "Any distance diagonally, or straight in jumps of 2.", lines: [
        "He goes any distance diagonally. In a straight line he lands only on every second square, and jumps over the ones in between.",
        "On his bridge he can also go 1 square at a time.",
        "The bridge is his light, so he has to cross last.",
        "With a torch in his hand he goes 1 square a turn, and his staff stays dark."] },
      ske: { name: "Guard", short: "He has your shield. He strikes the 3 squares in front of him.", lines: [
        "He took the shield when he threw your Warrior in the cell. He stands on the road and never leaves his square.",
        "Every turn he turns to whoever is nearest. If somebody already stands on one of the three squares in front of him, he strikes. A torch doesn't stop him.",
        "The shield covers those three squares, against swords and arrows. Take him from the side or from behind.",
        "The Wizard's light stuns him, and then the shield is down."] },
      bow: { name: "Crossbowman", short: "Shoots down the bridge at the first one in his way.", lines: [
        "He stands on the far bank and never leaves it. Every turn he shoots the first hero on the bridge, or right in front of it.",
        "The Warrior's shield stops him, for everyone behind it too.",
        "Whoever gets across takes him."] },
      hound: { name: "Hound", short: "Comes 1 square closer every turn. Near you, it crouches.", low: "It's crouched. Next turn it jumps at a hero on a red square.", lines: [
        "It comes 1 square closer to you every turn, around trees and rocks.",
        "Once it's near enough, it crouches and its eyes turn red. On its next turn it jumps at a hero up to 2 squares away.",
        "It never goes into the light of a torch, and it can't take anybody who stands in it. If the light reaches it, it backs away.",
        "The shield stops it too, and that stuns it for 2 turns.",
        "Any of your heroes can take it. If you get far enough away, it loses you."] },
      torch: { name: "Torch", short: "Step on it to light it. No hound goes into its light.", held: "The number is how many turns it still burns.", lines: [
        "Any hero lights it by stepping on it. That ends his turn, and from then on he carries it.",
        "It lights his square and every square around it. No hound goes in there or takes anybody there.",
        "The number is how many turns it still burns. When it's out, he moves the way he always does again.",
        "Whoever carries it goes 1 square a turn, any way, and can take an enemy that way.",
        "Instead of moving, he can hand it to a hero right beside him who has none."] },
      door: { name: "The bridge", short: "It's broken. Nobody gets across yet.", mended: "Get all three across. The Wizard goes last.", lines: [
        "Nobody gets across until the Wizard's light has mended it.",
        "Then get all three across. The Warrior goes first with his shield up, and the Wizard goes last."] },
      stone: { name: "Tree or rock", short: "Nobody gets through. It stops arrows too.", lines: [
        "Nobody can walk through trees, rocks or the wagon. Hounds have to go around them too.",
        "They stop arrows and the Wizard's light."] },
      shield: { name: "Your shield", short: "It's yours again. The Warrior has to step on it.", lines: [
        "Only the Warrior can pick it up. That ends his turn.",
        "It stops hounds and the Crossbowman's arrows from the front, but not while he carries a torch. Without it, the bridge is very hard to cross."] },
    },
  },
  {
    id: "the-gate",
    name: "The Gate",
    look: "night road field",
    goal: "gate",
    wide: 9,
    // Every word of the story is here and in `words` below, so it can change without touching the game.
    story: {
      aim: "They won't stay down.",
      heading: "Your quest",
      mission: ["The king rode to this mountain, and he never came back.", "Soldiers stand in front of the gate. They're dead, and they won't stay down.", "The gate hangs on three chains. Each of you has to pull one, and you're in."],
      out: "The gate is open!", caught: "The gate stays shut",
      wonHead: "The gate is open", lostHead: "The gate stays shut",
      won: "The king is somewhere down there.",
      late: "There were too many of them, and none of them got tired.",
      lost: "It takes all three of you to open it.",
    },
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 10, first: 0 } },
    // Easy's field, with every number of the rules. Medium and Hard have their own below.
    map: [
      "####D####",
      ".........",
      "...ggg...",
      ".#.....#.",
      "..s...s..",
      "....s....",
      ".........",
      ".#..#..#.",
      "s........",
      "...WAZ...",
      ".........",
    ],
    rise: { down: 5, sooner: 1, moves: 1, leash: 2, slips: .1 },
    levels: {
      normal: {
        map: [
          "####D####",
          "....g....",
          "..#ggg#..",
          ".........",
          ".s..#..s.",
          "....s....",
          "..#...#..",
          "s.......s",
          ".........",
          ".#..#..#.",
          ".........",
          "...WAZ...",
          ".........",
        ],
        rise: { down: 5, sooner: 1, moves: 1, leash: 2, slips: 0 },
      },
      hard: {
        map: [
          "####D####",
          "....g....",
          "..#ggg#..",
          ".........",
          ".s..#..s.",
          "....s....",
          "..#...#..",
          "s.......s",
          ".........",
          ".#..#..#.",
          ".........",
          "...WAZ...",
          ".........",
        ],
        rise: { down: 5, sooner: 1, moves: 2, leash: 2, slips: 0 },
      },
      first: {
        map: [
          "####D####",
          "......g..",
          ".........",
          "#...A...#",
          "..g......",
          "..W..Z...",
          ".........",
          ".#.....#.",
        ],
        rise: { down: 5, sooner: 1, moves: 1, leash: 0, slips: 0 },
      },
    },
    clock: 8 * 60,
    prizes: { easy: "Bronze helm", normal: "Silver helm", hard: "Gold helm" },
    tell: { easy: "6 soldiers. Unlimited take backs.", normal: "8 soldiers, and a longer field. 2 take backs.", hard: "8 soldiers, and 2 move each turn. 8 minute clock, no take backs." },
    menu: {
      easy: "Easy has 6 soldiers, and you can take back as often as you like.",
      normal: "Medium has 8 soldiers and a longer way to the gate. You get 2 take backs a game.",
      hard: "On Hard two soldiers move every turn. There are no take backs, and you have 8 minutes. The clock runs only on your turns.",
    },
    // The first steps, on the board called first above. Its soldiers stay where they are.
    intro: [
      { on: "go", by: "W", at: [4, 2], say: "Take this soldier. Tap the glowing square" },
      { on: "bones", say: "He'll get up again, unless you stand on him" },
      { on: "go", by: "A", at: [1, 6], say: "Now your Archer. Shoot this one from here" },
      { on: "free", say: "Nobody's on him, so he's up in 5 turns" },
      { on: "go", by: "A", at: [1, 4], say: "Get her to the gate, on a stone square" },
      { on: "gate", say: "She pulled a chain, and it stays pulled" },
      { on: "hero", say: "The other two have to pull one as well" },
      { on: "hero", say: "If one falls before that, you've lost" },
    ],
    guide: [
      "You move one hero, or wait. Then one soldier moves. On Hard two of them move.",
      "Whoever falls leaves bones with a number on them. That's how many moves you have before he gets up again.",
      "While one of your heroes stands on the bones, the number stands still and he stays down. Everybody can walk over bones.",
      "Your Warrior and your Wizard land on whoever they take, so they can hold him down right away. An arrow leaves the bones free, so the count starts.",
      "A soldier who falls again gets up a turn sooner than the last time.",
      "The gate hangs on three chains. Your Warrior, your Archer and your Wizard each have to pull one, and it doesn't matter who pulls which.",
      "To pull a chain, end your turn with that hero on one of the three stone squares in front of the gate. If they're still there after the soldiers move, they've pulled one.",
      "A pulled chain stays pulled, and shows who pulled it. That hero gets a gold ring, and can hold somebody down or clear the way for the others.",
      "If a hero falls before pulling a chain, it's over.",
      "If a hero falls after that, the chain stays pulled, but they get up as one of the soldiers, unless somebody stands on the bones.",
      "The soldiers near the gate don't go far from it. The others come for whoever still has to pull a chain.",
      "The Wizard's burst of light stops soldiers who are standing. It doesn't stop the count on bones.",
      "A ring or a dot in red means somebody could be taken right after that move. Tap a soldier to see where he can strike.",
    ],
    who: ["war", "arc", "wiz", "ske", "bones", "door"],
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", freed: "He's pulled a chain. Now he can hold the dead down.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction. He can take a soldier on either step.",
        "He lands on whoever he takes, so he can stay there and hold him down.",
        "The gold arc is his shield. It points the way he last stepped, and no soldier can take him from the front or from either front corner.",
        "To turn around on the spot, step out and back.",
        "He has to pull a chain at the gate. If he falls before that, it's over. If he falls later, he gets up as one of them, unless somebody stands on his bones."] },
      arc: { name: "Archer", short: "The king's daughter. 1 square, a jump of 2, or an arrow.", freed: "She's pulled a chain. Now she can clear the way.", lines: [
        "She goes 1 square in any direction, and can take a soldier that way.",
        "She can also jump 2 squares forward, back or sideways, but she can't take anyone that way.",
        "Instead of moving, she can shoot a soldier 2 or 3 squares away diagonally. She stays where she is, so nobody holds that one down.",
        "She has to pull a chain at the gate. If she falls before that, it's over. If she falls later, she gets up as one of them, unless somebody stands on her bones."] },
      wiz: { name: "Wizard", short: "Any distance diagonally, or straight in jumps of 2.", freed: "He's pulled a chain. Now he can help the others.", lines: [
        "He goes any distance diagonally.",
        "He also goes any distance in a straight line, but he lands only on every second square and jumps over the ones in between.",
        "He never leaves the color he started on.",
        "He has to pull a chain at the gate. If he falls before that, it's over. If he falls later, he gets up as one of them, unless somebody stands on his bones."] },
      ske: { name: "Soldier", short: "Steps 1 square straight. Takes 1 square diagonally.", lines: [
        "He's dead, and he won't stay down.",
        "He steps 1 square forward, back or sideways, and takes a hero 1 square away diagonally.",
        "When he falls he leaves bones, and gets up again after 5 turns. Each time he falls it's a turn less.",
        "The ones at the gate never go far from it. The others come for whoever still has to pull a chain."],
        turned: { short: "One of them now, and moves the way they do." } },
      bones: { name: "Bones", short: "He's up again when the number runs out. Stand on him to stop it.", lines: [
        "The number is how many moves you have before he gets up. On a blue number a hero is standing on him, and it doesn't go down.",
        "Anybody can walk over bones or stand on them. If a soldier stands there, the one below has to wait.",
        "If you see one of your heroes faintly behind the bones, that's who lies there, and who gets up against you."] },
      door: { name: "The gate", short: "Three chains. Each hero has to pull one from a stone square.", lines: [
        "It hangs on three chains, and each hero has to pull one. It doesn't matter who pulls which.",
        "End your turn with a hero on one of the three stone squares in front of it. If they're still there after the soldiers move, they've pulled a chain. It stays pulled, and shows who pulled it.",
        "Any of the three squares will do. Your Wizard has to come to one of his own color.",
        "Once all three are pulled, you're in. It doesn't matter who's still standing."] },
      stone: { name: "Rock", short: "Nobody gets through. It stops arrows and light too.", lines: [
        "Nobody can walk through rocks or the cliff.",
        "They stop arrows and the Wizard's light."] },
    },
  },
];
