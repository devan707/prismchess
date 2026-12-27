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
//   T tree  R rock  K wagon   block everybody, like stone.   ~  water: nobody walks on it, arrows and light go over it.
//   =        a broken bridge. It's whole again once the first hero has fallen, see hunt.
//   gives    on a thing, "shield": the Warrior has no shield until he steps on it.
//   blocks   on a thing: the squares where no more hounds come in once a hero has stepped on it. extra: you can win without it. got: what it says then.
//   hunt     a pack that comes after you. Every hound shows the straight line it runs next, and after your move it runs that line and takes
//            whoever is on it. So nothing here is left to chance either. The first hero they catch isn't lost: `joins` comes out beside
//            him with a burst of light, he gets back up, the bridge is whole, and from then on whoever falls ends the quest.
//      last   who goes out last. joins: who comes with the light. ready: after how many turns he can burst again.
//      bolt   how far a Crossbowman on the far bank shoots along the bridge. The shield stops him.
//      run    how many squares a hound runs at most. Left out: as far as it can. daze: how many turns it misses after it hits the shield.
//      waves  [turn, squares]: who comes in when. After the last wave the same squares again every `again` turns, `more` at a time.
//      big    on which turn the huge hound comes, then another every 6 turns, `bigs` in all, on the first free square of bigAt. The shield
//             doesn't stop it and nobody can take it until light has stunned it. It's what makes the first fall certain. back: how many turns after the light one comes again, 0 is never. backAt: where.
//      stay, burst   how many hounds stand stunned after the light, and for how many turns. The others run off.
//      total  how many hounds there are after the light, less the ones you took before it, but never fewer than `least`. One comes in every `every` turns, by the gates in turn.
//   first    under levels: the board for the first steps.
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
    goal: "everyone",
    // Every word of the story is here and in `words` below, so it can change without touching the game.
    story: {
      aim: "Outrun the hounds. Get across the river.",
      heading: "Your quest",
      mission: ["You got out of the castle, and now the Lich King's hounds are after you.", "Your shield is on a wagon beside the road. The bridge ahead is broken.", "You can't outrun them all. Hold out as long as you can."],
      light: ["The Wizard", "His light stops the hounds and mends the bridge. Now get all three of you across."],
      out: "You're all across!", caught: "The hounds got you",
      wonHead: "You all got across", lostHead: "The hounds got you",
      won: "The road goes on, and now there are three of you.",
      late: "The hounds closed in.",
      lost: "The Wizard's bridge goes dark.",
    },
    shields: ["s"],
    sight: 2,
    quits: 3,
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 6, first: 0 } },
    // Easy's board, with every number of the hunt. Medium and Hard have their own below.
    map: [
      "  D      ",
      "~~=~~~~~~",
      "~~=~~~~~~",
      "~~=~~~~~~",
      ".......T.",
      "T..R....T",
      "KS..T....",
      "KT.....Tg",
      ".........",
      "...T..T..",
      ".T..AW..R",
    ],
    guards: [{ is: "s", walk: [[5, 2], [7, 2]] }],
    things: [
      { on: "S", is: "shield", gives: "shield", extra: true, got: "Your shield! It points the way you step" },
      { on: "g", is: "fence", blocks: [[8, 8], [6, 8], [10, 7]], extra: true, got: "The gate is shut. No more hounds from that side" },
    ],
    hunt: {
      joins: "Z", last: "Z", ready: 0, bolt: 4, run: 4, daze: 2, stay: 1, burst: 4, total: 14, least: 2, every: 2, again: 2, more: 4, big: 13, bigs: 3, back: 0,
      waves: [[3, [[10, 0]]], [6, [[10, 3], [8, 8]]], [9, [[10, 7], [8, 0], [6, 8]]], [12, [[10, 3], [10, 0], [8, 0], [8, 8]]], [15, [[10, 3], [8, 0], [6, 8], [10, 7], [8, 8], [10, 0]]]],
      gates: [[8, 8], [10, 3], [8, 0], [10, 7], [6, 8], [10, 0]], bigAt: [[10, 3], [10, 7], [8, 0]], backAt: [[8, 8], [8, 0], [10, 3]],
    },
    levels: {
      normal: {
        map: [
          "      D  ",
          "~~~~~~=~~",
          "~~~~~~=~~",
          "~~~~~~=~~",
          ".T.......",
          ".....R..T",
          "T.T....SK",
          ".......TK",
          "g.....T..",
          "..T......",
          "R..WA..T.",
        ],
        guards: [{ is: "s", walk: [[5, 6], [7, 6]] }],
        things: [
          { on: "S", is: "shield", gives: "shield", extra: true, got: "Your shield! It points the way you step" },
          { on: "g", is: "fence", blocks: [[9, 0], [7, 0], [10, 1]], extra: true, got: "The gate is shut. No more hounds from that side" },
        ],
        hunt: {
          joins: "Z", last: "Z", ready: 0, bolt: 4, daze: 2, stay: 2, burst: 2, total: 16, least: 2, every: 2, again: 2, more: 4, big: 12, bigs: 3, back: 0,
          waves: [[3, [[10, 8]]], [6, [[10, 5], [7, 0]]], [9, [[10, 1], [8, 8], [9, 0]]], [12, [[10, 5], [10, 8], [8, 8], [7, 0]]], [15, [[10, 5], [8, 8], [9, 0], [10, 1], [7, 0], [10, 8]]]],
          gates: [[7, 0], [10, 5], [8, 8], [10, 1], [9, 0], [10, 8]], bigAt: [[10, 5], [10, 1], [8, 8]], backAt: [[9, 0], [8, 8], [10, 5]],
        },
      },
      hard: {
        map: [
          "    D    ",
          "~~~~=~~~~",
          "~~~~=~~~~",
          "~~~~=~~~~",
          ".T.....T.",
          "....R....",
          "KS.....T.",
          "KT..T...g",
          ".........",
          "..T...T..",
          "T....AW.R",
        ],
        guards: [{ is: "s", walk: [[5, 2], [7, 2]] }],
        things: [
          { on: "S", is: "shield", gives: "shield", extra: true, got: "Your shield! It points the way you step" },
          { on: "g", is: "fence", blocks: [[8, 8], [6, 8], [10, 7]], extra: true, got: "The gate is shut. No more hounds from that side" },
        ],
        powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 8, first: 0 } },
        hunt: {
          joins: "Z", last: "Z", ready: 0, bolt: 4, daze: 2, stay: 2, burst: 2, total: 20, least: 2, every: 2, again: 2, more: 4, big: 12, bigs: 3, back: 6,
          waves: [[3, [[10, 1]]], [6, [[10, 3], [8, 8]]], [9, [[10, 7], [8, 0], [6, 8]]], [12, [[10, 3], [10, 1], [8, 0], [8, 8]]], [15, [[10, 3], [8, 0], [6, 8], [10, 7], [8, 8], [10, 1]]]],
          gates: [[8, 8], [10, 3], [8, 0], [10, 7], [6, 8], [10, 1]], bigAt: [[10, 3], [10, 7], [8, 0]], backAt: [[8, 8], [8, 0], [10, 3]],
        },
      },
      first: {
        guards: [],
        hunt: {
          joins: "Z", last: "Z", ready: 0, bolt: 4, run: 4, daze: 2, stay: 1, burst: 4, total: 14, least: 2, every: 2, again: 99, more: 1, big: 99, bigs: 0, back: 0,
          waves: [[1, [[8, 0]]]], gates: [[8, 8]], bigAt: [], backAt: [],
        },
      },
    },
    clock: 8 * 60,
    prizes: { easy: "Bronze shield", normal: "Silver shield", hard: "Gold shield" },
    tell: { easy: "Hounds run up to 4 squares. Unlimited take backs.", normal: "They run as far as they like. 2 take backs.", hard: "A bigger pack. 8 minute clock, no take backs." },
    menu: {
      easy: "On Easy a hound runs up to 4 squares, and you can take back as often as you like.",
      normal: "Medium is another road, and the hounds run as far as they like. You get 2 take backs a game.",
      hard: "Hard is another road, with a bigger pack, and a huge hound comes back after the light. There are no take backs, and you have 8 minutes. The clock runs only on your turns.",
    },
    // The first steps, on the board called first above.
    intro: [
      { on: "go", by: "W", at: [8, 4], say: "Run! Tap the glowing square" },
      { on: "red", say: "A hound! Red shows where it runs next" },
      { on: "go", by: "W", at: [7, 5], say: "It never turns. Step out of its way" },
      { on: "go", by: "W", at: [8, 4], say: "It missed you. Now take it" },
      { on: "shield", say: "Your shield. It stops hounds and arrows" },
      { on: "fence", say: "Or shut this gate, and fewer hounds come" },
      { on: "bridge", say: "The bridge is broken. Hold out for help" },
    ],
    guide: [
      "You move one hero, or wait. Then every hound runs.",
      "Red shows exactly where each hound runs next: one straight line. Step off it, and the hound runs past. Then you can take it.",
      "You choose what to do first. The shield is on the wagon, and only the Warrior can carry it. Shutting the gate keeps out every hound from that side.",
      "A guard with a lantern walks past the wagon. Stay out of his light. A sword fight is loud, so he comes to look.",
      "You can't take the huge hound, and the shield doesn't stop it. When a hero is caught for the first time, the Wizard comes. Every hound you took before that is one less after it.",
      "The Wizard's light gets your hero back on his feet and mends the bridge. From then on, if anyone is caught, it's over.",
      "Get all three across. A Crossbowman shoots down the bridge at the first one in his way. The Warrior's shield stops him, so let the Warrior go first.",
      "The bridge is the Wizard's light, so he crosses last.",
    ],
    who: ["war", "arc", "wiz", "hound", "huge", "ske", "bow", "shield", "fence", "door"],
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", bare: "Up to 2 steps a turn. His shield is on the wagon.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction. He can take an enemy on either step.",
        "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap him again to stay there.",
        "Once he has his shield, it points the way he last stepped. No hound, guard or arrow gets past it from the front or from either front corner.",
        "A hound that runs into the shield is stunned for 2 turns. The huge hound isn't stopped by it."] },
      arc: { name: "Archer", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "He goes 1 square in any direction, and can take an enemy that way.",
        "He can also jump 2 squares forward, back or sideways, but he can't take anyone that way.",
        "Instead of moving, he can shoot an enemy 2 or 3 squares away diagonally. He stays where he is.",
        "The arrow flies over other pieces and over the river. Trees and rocks stop it."] },
      wiz: { name: "Wizard", short: "Any distance diagonally, or straight in jumps of 2.", lines: [
        "He goes any distance diagonally. In a straight line he lands only on every second square, and jumps over the ones in between.",
        "On his bridge he can also go 1 square at a time.",
        "The bridge is his light, so he has to cross last."] },
      ske: { name: "Skeleton guard", short: "Walks past the wagon. He sees only what his lantern lights up.", hunt: "He sees you. He takes you from 1 square away, diagonally.", search: "He can't see you. He goes to where he saw or heard you last, looks around and gives up.", lines: [
        "He walks up and down beside the wagon, one step a turn. He sees only what his lantern lights up.",
        "Once he sees you he comes after you, 1 square a turn. He takes you if you're 1 square away diagonally.",
        "His shield covers his front. Take him from the side or from behind."] },
      bow: { name: "Crossbowman", short: "Shoots down the bridge at the first one in his way.", lines: [
        "He stands on the far bank and never leaves it. Every turn he shoots the first hero on the bridge, or right in front of it.",
        "The Warrior's shield stops him, for everyone behind it too.",
        "Whoever gets across takes him."] },
      hound: { name: "Hound", short: "Runs the red line next, and takes whoever is on it.", lines: [
        "It runs in a straight line, up, down or sideways. Red shows exactly where it runs next.",
        "It chooses that line before you move and can't change it. Step off the line and it runs past you.",
        "Trees, rocks and other enemies stop it. So does the shield, and that stuns it for 2 turns.",
        "Any of your heroes can take it."] },
      huge: { name: "Huge hound", short: "Runs diagonally too. The shield doesn't stop it.", lines: [
        "It runs in a straight line in any direction, diagonals too. Red shows where it runs next.",
        "The shield doesn't stop it, and nobody can take it unless light has stunned it.",
        "Trees and rocks stop it, so hide behind one."] },
      door: { name: "The bridge", short: "It's broken. Hold out until help comes.", mended: "Get all three across. The Wizard goes last.", lines: [
        "Nobody gets across until the Wizard's light has mended it.",
        "Then get all three across. The Warrior goes first with his shield up, and the Wizard goes last."] },
      stone: { name: "Tree or rock", short: "Nobody gets through, and it stops hounds and arrows.", lines: [
        "Nobody can walk through trees, rocks or the wagon.",
        "They stop hounds and arrows too, so they're good to hide behind."] },
      shield: { name: "Your shield", short: "The Warrior picks it up by stepping on it.", lines: [
        "Only the Warrior can pick it up. That ends his turn.",
        "It stops hounds, the guard and the Crossbowman's arrows from the front. Without it, the bridge is hard to cross."] },
      fence: { name: "The gate", short: "Step on it to shut it. Then no more hounds come from that side.", lines: [
        "Any hero can shut it by stepping on it. That ends the turn.",
        "Paw prints show where the hounds come in. The ones beside this gate stop coming for the rest of the game."] },
    },
  },
];
