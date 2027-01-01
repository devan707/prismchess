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
// hint: one line that shows once, on Easy only, on the turn it helps. When that is stands in hinted() in game.js.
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
//   faces    the painted portraits for the story: when it opens, and once he has his sword (img/face-*.webp). Its story cards are in tales.js.
//   told     in a quest that also stands on its own: the lines of `story` that read differently for somebody who comes to it through the story, and `words` for the pieces that do.
//   shield   false: the Warrior doesn't have his shield here.
//
// More parts, first used in The Road:
//   wide     how many squares wide the drawing is. A quest that says so can be as tall as it likes, and the view follows the heroes.
//   T tree  R rock  K wagon   block everybody, like stone.   ~  water: nobody walks on it, arrows and light go over it.
//   =        a broken bridge. It's whole again once the first torch has gone out, see hunt.
//   t        a torch that burns from the start. u: one further up the road. Up to 30 together. Whoever steps on it takes it. It lights his square and the 8 around it. No hound goes in there
//            or takes anybody there, and one that's caught in it backs away. Whoever carries it goes one square any way, like a king,
//            and can't shoot, burst or use his shield. Instead of moving he can hand it to the hero beside him. h: a hound that's there from the start.
//   b        dry brush: it blocks everybody until whoever carries a torch lights it from the square beside it. :  dry grass: it burns too, and whoever stands in it then is lost. See hunt.flame.
//   held     on a thing: the letter of the enemy who has it. He stands on its square, and whoever takes him gets it back.
//   gives    on a thing, "shield": the Warrior has no shield until he steps on it. by: the letter of the only hero who can pick it up. extra: you can win without it. got: what it says then.
//   hunt     a pack that comes after you. Every hound comes one square closer on every enemy turn. Near enough, it crouches, and the turn after it jumps
//            at whoever is still in reach outside the light. So nothing here is left to chance. Whoever they get ends the quest. From turn `walk` on `joins` comes
//            down the road from the river, one square a turn, a shape in the dark that nothing on the screen names. Once every hero is within `save` squares of him the wind blows out every torch.
//            Then, or once the last torch has burned out, `ring` more hounds open their eyes around you, and on the next turn they jump. His light saves whoever they jump at within
//            `save` squares of him: the bridge is whole and the torches burn. Whoever is further away from him is lost. So get far, fast. The first u, the nearest one, has to be taken before the first torch is out: while it still lies there he stays `wait` squares away from it and saves nobody. After that he comes no closer to where it lay than `halt` squares, so you go up to him.
//            It's a surprise, so nothing on the screen speaks of him before he has come once. Lines that do are called later, whoLater and laterCards.
//      last   who goes out last. joins: who comes with the light. ready: after how many turns he can burst again.
//      bolt   how far a Crossbowman on the far bank shoots along the bridge, once it's whole. The shield stops him.
//      fuel   how many turns a torch burns. after: the same once the Wizard's light has come.
//             by: n of them come at a time (1). Beside soldiers they keep coming until the last soldier is gone, or with thin: n until n or fewer are left. front: [row, ...squares]: hounds that come toward them after that, once somebody is as far up as row. tail: [every, behind, most, row], then, once somebody is as far up as `row`, they come up behind whoever goes last.
//      hints  true: a road in parts says in words what fire can do. Only on Easy: on the other levels the board shows it.
//      weeds  true: nobody carries a torch into dry grass, and everybody takes it a square at a time.
//      flame  how many turns brush and grass burn, on a map that has them. Every enemy turn the fire goes one square further.
//      reach  from how many squares away a hound jumps. far: one that's further away than this loses you.
//      start  on which turn the first hound comes. every: how many turns until the next. cap: how many there can be at once. then, most: the same two after the Wizard's light.
//      stay   how many hounds stay after the Wizard's light, stunned for `daze` turns. The others run off.
//      jailer after that light the guard with the shield leaves his square and comes for you, from turn `wake` on: a square every `pace` turns, toward whoever he reaches first. The shield covers his front even
//             while he's stunned. Every `whistle` turns he calls another hound, up to `pack` at once, and nothing else brings any. When he falls they run, and for `calm` turns none come.
//      parts  a long road in stages, for a map that can be over 50 rows tall. It replaces start, every, cap, walk, ring and the Wizard's walk above. A part begins once the torch with that number
//             (from the bottom, 0 is the first) is taken, or once a hero gets as far up as `row`, whichever is first. The hounds of the part before run off, and its own come: hounds, then one more every `every` turns
//             from the first free square in `from`, up to `most` at once. men: skeletons on foot who set off for `home` on turn `drum` of the part, a square a turn, and strike slantwise. They don't
//             mind the light, and their shield covers the front. last: the last stand. When its torch has gone out there are `rounds` turns in the dark, then `ring` hounds open their eyes,
//             and the Wizard saves whoever is within `save` squares of the bridge. That wins the level.
//             together: the pack only runs off when everybody stands in the light of the new torch. is: which lines the screen shows then.
//      fuels  how many turns each torch burns, from the bottom up. ember: for how many turns ash glows after a fire. No hound comes onto it.
//             An arrow burns when the Archer shoots from beside a torch, flames or glowing ash, or on it, and sets fire to what it hits.
//   w        a footbridge. It burns too, and then nobody gets over. o: flat stones over a creek, which don't. F: a fallen tree, like stone. Only with parts.
//   ashes    on a thing that lies `at` a square of dry grass: nobody sees it until that has burned down.
//   road     where the road is drawn, as lists of points, when it isn't one line from the heroes to the bridge.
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
      stuck: "Only your Wizard is left. He always lands on the same color, and the chest lies on the other one.",
    },
    hint: "The dragon falls to one hit, like any other enemy",
    told: {
      mission: ["The gate is behind you. The chest is at the far end of this dungeon.", "Find it, and bring it back here to the door."],
      won: "The Prism of Light is yours.",
      on: "Back to the map", // the last level so far
      // The Archer is the princess there. The other pieces keep what words.js says.
      words: { arc: { name: "Princess", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "She goes 1 square in any direction, and can capture that way.",
        "She can also jump 2 squares forward, back or sideways, but she can't capture that way.",
        "Instead of moving, she can shoot an enemy 2 or 3 squares away diagonally. She stays where she is.",
        "The arrow flies over other pieces, but stone stops it."] } },
    },
    // The short intro on the board, see lesson() in game.js. on: what lights up. say: before the tap.
    // knew: said instead to somebody who learned to tap and walk in the practice yard (yard.js). He's chosen already, so it's one tap.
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
    loops: [96, 106.6667, 106.6667],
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
      { is: "x", walk: [[1, 3], [1, 6]], look: [4], beam: true },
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
          { is: "x", walk: [[10, 6], [10, 4]], look: [0], beam: true },
          { is: "s", walk: [[4, 5], [7, 5]] },
          { is: "s", walk: [[7, 6], [4, 6]] },
          { is: "s", walk: [[4, 1], [4, 4]] },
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
          // Never on the row of your own door, so there is a moment to slip out.
          { is: "s", walk: [[9, 3], [6, 3]] },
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
    faces: { mission: "captive", armed: "sword" },
    hint: "The Crossbowman has no shield. The Princess can shoot him",
    prizes: { easy: "Bronze key", normal: "Silver key", hard: "Gold key" },
    // What it says under each level, and in the menu.
    tell: { easy: "4 guards. Unlimited take backs.", normal: "5 guards, closer together. 2 take backs.", hard: "6 guards who run after you. 6 minute clock, no take backs." },
    menu: {
      easy: "Easy has 4 guards, and you can take back as often as you like.",
      normal: "Medium is another puzzle, with 5 guards. Two of them are Crossbowmen, one at each end of the corridor. You get 2 take backs a game.",
      hard: "Hard is another puzzle, with 6 guards who run 2 squares a turn once they see you. Two of them are Crossbowmen at the gate. There are no take backs, and you have 6 minutes. The clock runs only on your turns.",
    },
    story: {
      aim: "Get your sword. Free the Princess. Get out.",
      heading: "Your quest",
      mission: ["You woke up in a cell, without your sword or your shield.", "It's dark down here, and the guards carry lanterns. Stay out of their light.", "Pry your door open with the loose bar, get your sword, free the Princess, and get both of you out of the gate."],
      armed: ["You have your sword", "Now you can attack. Come at the guards from the side."],
      freed: "The Princess is free. Her arrows are silent",
      freedLast: "The Princess is free. Now get out together",
      won: "The castle is behind you.",
      late: "The gate is locked for the night.",
      lost: "They put you both back in your cells.",
    },
    // The painted opening, once for every player, and again from How to play. at: seconds. from, to: where the camera looks on the 1080x1350 picture, and how close.
    opening: { title: 14.6, end: 17.2, shots: [
      { pic: "1-castle", at: 0, from: [540, 675, 1.02], to: [543, 560, 1.17], say: "The castle fell in a single night." },
      { pic: "2-capture", at: 3.7, from: [540, 640, 1.2], to: [540, 690, 1.03], say: "You are the Warrior who tried to hold it." },
      { pic: "3-cell", at: 7.4, from: [520, 700, 1.02], to: [560, 650, 1.19], say: "At dawn, you join the army of the dead." },
      { pic: "4-loose-bar", at: 11.1, from: [560, 690, 1.03], to: [600, 640, 1.2], say: "But one bar is loose." },
    ] },
    // go: a real turn, played on the Easy board, which is the same every time. The hero is tapped first, as in play. rest: turns go by until no guard is after you.
    // more: still the step before it, with the same words, and it goes on by itself.
    intro: [
      { on: "go", at: [9, 1], say: "This is you, the Warrior. Tap him, then the glowing bar", knew: "You're the Warrior. Tap the glowing bar" },
      { on: "light", say: "Guards only see what their lanterns light. Stay out of it" },
      { on: "go", at: [10, 2], say: "Pry your door open. A guard will hear it" },
      { on: "go", at: [9, 3], say: "Run to the next cell! You take 2 steps, he takes 1" },
      { on: "go", at: [8, 2], more: true },
      { on: "rest", more: true },
      { on: ["sword", "key", "cell", "door"], say: "Get your sword and the key, free the Princess, and get out of the gate" },
    ],
    guide: [
      "You move one hero, or wait. Then every guard takes one step. Get both heroes out of the gate to win. If either one is taken, it's over.",
      "Take the loose bar and pry your door open. The noise brings the nearest guard to your cell, so get out and hide in another one.",
      "Each guard walks the same round over and over. The arrow shows his next step, and tapping him shows the whole round.",
      "It's dark, and each guard carries a lantern. He sees only what it lights up. End your turn in his light and he comes after you. Walls and bars block it.",
      "A red ! means he sees you. You take 2 steps a turn and he takes 1, so run. Out of his light it turns into a ?. He walks to where he saw you last, looks around for 2 turns, and gives up. On Hard the guards run too.",
      "The Crossbowman paces at one end of the corridor, and his light is one long line. If he aims at you, end your next turn out of that line, or he shoots. On Medium there is one at each end.",
      "Guards carry shields, so take them from the side or from behind. A sword fight brings the next guard. An arrow makes no noise.",
      "A guard who falls is replaced through the gate 8 turns later.",
      "You can't attack without your sword. The sword or the Princess: you choose which comes first. The gate opens once you have both.",
      "On a computer you can drag a hero to a square. A tap still works.",
      "Tap the bar under the board for more.",
    ],
    who: ["war", "arc", "ske", "bow", "sword", "key", "bar", "door"],
    // What reads differently here than in words.js.
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn, and can attack on both. No shield yet.", bare: "Up to 2 steps a turn. No sword yet, so he can't attack.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction.",
        "Without his sword he can't attack. Once he has it, he can take a guard on either step, from the side or from behind.",
        "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap him again to stay there.",
        "His shield is gone, so he can be taken from any side."] },
      arc: { name: "Princess", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "She goes 1 square in any direction, and can capture that way.",
        "She can also jump 2 squares forward, back or sideways, but she can't capture that way.",
        "Instead of moving, she can shoot a guard 2 or 3 squares away diagonally. She stays where she is, and nobody hears it.",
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
        // How he is on the levels where he paces, see beam above.
        beam: { short: "Paces from side to side. He sees and shoots along one long line.", hunt: "He's aiming! End your turn out of his line, or he shoots.", search: "You got out of his line. He lowers his crossbow.", lines: [
          "He paces side to side at one end of the corridor. His lantern lights one long line, all the way to the other end.",
          "End your turn in his line and he stops and aims. If you end your next turn there too, he shoots.",
          "Get out of his line and he goes back to pacing. He never leaves his post.",
          "Walls, bars and anyone standing in between stop his bolts. He has no shield, so rush him from the side, or let the Princess shoot him."] } },
      door: { name: "The gate", short: "Get both heroes out here to win. It opens once you have your sword and the Princess.", lines: [
        "Both heroes have to go out here. The first one out is safe and waits for the other.",
        "You can't leave without your sword, or while the Princess is locked in.",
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
      key: { name: "The key", short: "Step on it to pick it up. It opens the Princess's cell.", lines: [
        "Step on it to pick it up. That ends your turn, and then you can open the Princess's cell.",
        "Guards leave it where it is."] },
      cell: { name: "The Princess's cell", short: "Find the key, then step on this door to free the Princess.", lines: [
        "It's locked until you have the key. Then step on the door and the Princess is free. That ends your turn, and she joins you.",
        "Guards can't take her while she's locked in."] },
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
      aim: "Fire is all they fear. Make every torch count.",
      heading: "Your quest",
      mission: ["You got out of the castle, and now the hounds are after you.", "They fear fire, but no torch burns for long. Get from one to the next.", "And stay close to each other."],
      next: "Run for the next torch!", again: "Your torch burns again. Run!", bridge: "A bridge of light", dead: "The wind blew it out",
      out: "The Wizard saved you!", caught: "The hounds got you",
      wonHead: "The Wizard found you", lostHead: "The hounds got you",
      won: "His light bridges the river, and now there are three of you.",
      late: "The hounds closed in.",
      lost: "The Wizard's bridge goes dark.", lostEarly: "The Wizard's light goes out.", // before they've seen the bridge
    },
    powers: { Z: { name: "Burst of light", call: "Burst", range: 4, turns: 2, recharge: 6, first: 0 } },
    // One long road in four parts (see parts in engine.js), the same on every level. From the bottom up: around the trees to the next torch, through the brush with fire, the skeletons in the burning corridor, the last stand at the bridge.
    // The levels differ only in the hunt: this one is Easy's. It has hints, longer torches, fewer hounds and four skeletons in place of five.
    map: [
      "    D  ",
      "~~~~=~~",
      "~~~~=~~",
      "~~~~=~~",
      "T......",
      "...u.R.",
      "......T",
      ".......",
      "T......",
      ".R.....",
      "......T",
      "TT.TTTT",
      "TT.TTTT",
      "TT.TTTT",
      "TT.TTTT",
      "TT.TTTT",
      "TT:TTTT",
      "TT:~TTT",
      "TT:~TTT",
      "TT:~TTT",
      "TT:~TTT",
      "TT:~TTT",
      "TT:~..T",
      "TT.~T.T",
      "...o.uT",
      "...~~~~",
      ".......",
      ".......",
      "R..u..T",
      "R.....T",
      "~~~~w~~",
      "R.....T",
      "R:::.RT",
      "R:::..T",
      "RR.....",
      "T.::::T",
      "T..:::T",
      "R....RT",
      "R::::FF",
      "R:::FFF",
      "R:::.FF",
      "R.....T",
      "~~w~~~~",
      "..u....",
      ".......",
      "T.T...T",
      "TT....T",
      "T..TT.T",
      "T....TT",
      "T....RT",
      "TT.Tu.T",
      "TT...TT",
      "T...T.T",
      "T.T...T",
      "T..R.TT",
      "T.T..TT",
      "T..u..T",
      "T.....T",
      "ThT..hT",
      "T...T.T",
      "T.....T",
      "T..t..T",
      "T.AW..T",
      "T.....T",
    ],
    things: [{ at: [20, 2], is: "shield", gives: "shield", by: "W", ashes: true, extra: true, got: "Your shield! One of them was carrying it" }],
    road: [[[64.4, 3], [60, 3], [56, 3], [54.6, 3.8], [53, 4], [51.6, 5], [50, 4], [49, 2.6], [48, 1], [46.6, 1.8], [45, 2.4], [43.6, 2.4], [42, 2], [41, 3.4], [40.4, 4.6]], [[34, 7.4], [34, 6], [34, 4.6], [33.6, 3.6]], [[30, 4], [29.4, 3.8], [28, 3], [26, 2.4]], [[29.4, 4.6], [28, 3], [26, 2.4], [24, 2], [22, 2], [16, 2], [11, 2], [8.6, 3], [6, 3.7], [4, 4]]],
    hunt: { joins: "Z", last: "Z", ready: 0, hints: true, weeds: true, flame: 2, ember: 4, fuels: [11, 13, 15, 16, 8, 6, 10], reach: 2, save: 9, stay: 0, daze: 0, parts: [
      { is: "walk", every: 4, most: 2, from: [[63, 1], [63, 5]] },
      { is: "walk", torch: 1, together: true, hounds: [[51, 3], [53, 1]], every: 5, most: 3, from: [[58, 1], [58, 5], [58, 3]] },
      { is: "walk", torch: 2, together: true, hounds: [[47, 5]], every: 5, most: 3, from: [[53, 4], [52, 2], [52, 5]] },
      { is: "brush", torch: 3, row: 41, together: true, hounds: [[45, 1], [33, 3], [31, 4], [36, 1]], every: 3, most: 4, from: [[34, 6]] },
      { is: "road", torch: 4 },
      { is: "men", row: 24, men: [[13, 2], [14, 2], [15, 2], [16, 2]], drum: 8, home: [24, 4], hounds: [[28, 1], [28, 4]], every: 6, most: 3, from: [[29, 1], [29, 5], [29, 3]], thin: 2, tail: [6, 3, 1, 20] },
      { is: "stand", torch: 6, last: true, rounds: 2, ring: 6, hounds: [[8, 3], [7, 5]], every: 4, most: 3, from: [[10, 1], [9, 5], [7, 0], [9, 3], [7, 6]] },
    ] },
    levels: {
      normal: {
        hunt: { joins: "Z", last: "Z", ready: 0, weeds: true, flame: 2, ember: 3, fuels: [8, 10, 12, 12, 5, 4, 8], reach: 2, save: 9, stay: 0, daze: 0, parts: [
          { is: "walk", every: 3, most: 3, from: [[63, 1], [63, 5]] },
          { is: "walk", torch: 1, together: true, hounds: [[51, 3], [53, 1], [52, 3]], every: 4, most: 5, from: [[58, 1], [58, 5], [58, 3]] },
          { is: "walk", torch: 2, together: true, hounds: [[47, 5], [44, 1]], every: 4, most: 5, from: [[53, 4], [52, 2], [52, 5]] },
          { is: "brush", torch: 3, row: 41, together: true, hounds: [[45, 1], [45, 3], [33, 3], [35, 4], [31, 4], [36, 1]], every: 2, most: 6, from: [[34, 6]] }, // two behind them, the rest ahead, and more down the trail out of the forest
          { is: "road", torch: 4 },
          { is: "men", row: 24, men: [[12, 2], [13, 2], [14, 2], [15, 2], [16, 2]], drum: 8, home: [24, 4], hounds: [[28, 1], [28, 4]], every: 6, by: 2, most: 4, from: [[29, 1], [29, 5], [29, 3]], thin: 2, front: [20, [11, 2]], tail: [4, 3, 2, 20] }, // they come in twos
          { is: "stand", torch: 6, last: true, rounds: 2, ring: 6, hounds: [[8, 3], [7, 5], [7, 2], [9, 0]], every: 2, most: 5, from: [[10, 1], [9, 5], [7, 0], [9, 3], [7, 6]] },
        ] },
      },
      // Shorter torches, more hounds, and three at once beside the skeletons. It has a clock, so whoever loses starts over.
      hard: {
        hunt: { joins: "Z", last: "Z", ready: 0, weeds: true, flame: 2, ember: 3, fuels: [8, 9, 11, 11, 5, 4, 7], reach: 2, save: 9, stay: 0, daze: 0, parts: [
          { is: "walk", every: 2, most: 4, from: [[63, 1], [63, 5]] },
          { is: "walk", torch: 1, together: true, hounds: [[51, 3], [53, 1], [52, 3]], every: 3, most: 6, from: [[58, 1], [58, 5], [58, 3]] },
          { is: "walk", torch: 2, together: true, hounds: [[47, 5], [44, 1], [45, 3]], every: 3, most: 6, from: [[53, 4], [52, 2], [52, 5]] },
          { is: "brush", torch: 3, row: 41, together: true, hounds: [[45, 1], [45, 3], [33, 3], [35, 4], [31, 4], [36, 1]], every: 2, most: 7, from: [[34, 6]] },
          { is: "road", torch: 4 },
          { is: "men", row: 24, men: [[12, 2], [13, 2], [14, 2], [15, 2], [16, 2]], drum: 8, home: [24, 4], hounds: [[28, 1], [28, 4]], every: 7, by: 3, most: 5, from: [[29, 1], [29, 5], [29, 3]], thin: 2, front: [20, [11, 2]], tail: [4, 3, 2, 20] },
          { is: "stand", torch: 6, last: true, rounds: 2, ring: 6, hounds: [[8, 3], [7, 5], [7, 2], [9, 0], [10, 3]], every: 2, most: 7, from: [[10, 1], [9, 5], [7, 0], [9, 3], [7, 6]] },
        ] },
      },
      first: {
        map: [
          "  D    ",
          "~~=~~~~",
          "~~=~~~~",
          "~~=~~~~",
          "......T",
          "T..R...",
          "......K",
          "......K",
          ".......",
          "h..t...",
          "..W.A..",
          "T.....T",
        ],
        things: [{ at: [0, 0], is: "shield", gives: "shield", by: "W", extra: true }], road: null,
        hunt: { joins: "Z", last: "Z", ready: 0, fuel: 12, save: 5, ring: 6, reach: 2, far: 9, start: 99, every: 99, cap: 7, stay: 2, daze: 3, then: 99, most: 8 },
      },
    },
    clock: 15 * 60,
    prizes: { easy: "Bronze shield", normal: "Silver shield", hard: "Gold shield" },
    tell: { easy: "Hints, longer torches, fewer hounds. Unlimited take backs.", normal: "Lose, and you go on from your last torch. 2 take backs.", hard: "Shorter torches, more hounds. 15 minute clock. Lose, and you start over." },
    menu: {
      easy: "On Easy you get hints where they matter. Torches burn longer, fewer hounds come, and you can take back as often as you like. When you lose, you go on from your last torch.",
      normal: "On Medium you go on from your last torch when you lose. You get 2 take backs a game.",
      hard: "On Hard torches burn shorter and more hounds come. When you lose, you start over. There are no take backs, and you have 15 minutes. The clock runs only on your turns.",
    },
    // The first steps, on the board called first above.
    intro: [
      { on: "go", by: "W", at: [9, 3], say: "Tap the Warrior, then the torch. Its number is the turns it has left" },
      { on: "go", by: "W", at: [9, 2], say: "A hound, crouched to jump! Step closer, and your light drives it back" },
      { on: "go", by: "A", at: [7, 1], say: "Now the Princess. Shoot it, 3 squares away" },
      { on: ["hero"], say: "Stay together in the light. Reach the next torch before yours goes out" },
    ],
    guide: [
      "You move one hero, or wait. Then every hound comes one square closer.",
      "A hound that gets near you crouches, and its eyes turn red. On its next turn it jumps at a hero up to 2 squares away.",
      "Step on a torch to take it. No hound goes into its light or takes anybody who stands in it: the hero who carries it, and every square around.",
      "A torch that still stands in the ground doesn't keep them away. It burns down only once somebody has taken it, and its number is how many turns it has left.",
      "Whoever carries a torch goes 1 square a turn, any way, and can take a hound that way. The Princess can't shoot and the Warrior can't use his shield meanwhile. Handing the torch to the hero beside you takes a turn, and so does putting it down.",
      "Take a new torch while you stand together, and the pack runs off. It comes back.",
      "If a hound gets anyone, it's over. You go on from your last torch.",
      "On a computer you can drag a hero to a square. A tap still works.",
      "Tap the bar under the board for more.",
    ],
    dry: { who: ["grass", "ember", "planks"], guide: [ // only on a level whose hunt has a flame
      "You can walk through brush, 1 square a turn, but nobody carries a torch into it. Hand the torch over or stand it in the ground first.",
      "The Princess's arrow burns when she stands beside a torch, beside flames, or on or beside glowing ash. Then she can set brush on fire with it.",
      "The fire goes 1 square further every turn, through brush and footbridges. The squares that glow orange burn next, so don't be there.",
      "Where it has burned, the ash glows for a few turns. No hound comes onto glowing ash or beside flames.",
      "A footbridge burns too. Once it's gone, nobody gets over anymore. Whoever has the torch burns it from the square beside it."] },
    who: ["war", "arc", "hound", "ske", "torch", "shield", "door"],
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", bare: "Up to 2 steps a turn, and he can take a hound on either one.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction. He can take an enemy on either step.",
        "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap him again to stay there.",
        "He has no shield. If he finds it, it points the way he last stepped, and nothing gets past it from the front or from either front corner.",
        "A hound that jumps into the shield is stunned for 2 turns.",
        "With a torch in his hand he goes 1 square a turn, and the shield is down."] },
      arc: { name: "Princess", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
        "She goes 1 square in any direction, and can take an enemy that way.",
        "She can also jump 2 squares forward, back or sideways, but she can't take anyone that way.",
        "Instead of moving, she can shoot an enemy 2 or 3 squares away diagonally. She stays where she is.",
        "The arrow flies over other pieces, over water and over brush. Trees and rocks stop it.",
        "Beside a torch, beside flames, or on or beside glowing ash, her arrow burns. Then it can also hit brush or a footbridge, and sets it on fire.",
        "With a torch in her hand she goes 1 square a turn, and she can't shoot."] },
      wiz: { name: "Wizard", short: "Any distance diagonally, or straight in jumps of 2.", lines: [
        "He goes any distance diagonally. In a straight line he lands only on every second square, and jumps over the ones in between.",
        "On his bridge he can also go 1 square at a time.",
        "The bridge is his light, so he has to cross last.",
        "With a torch in his hand he goes 1 square a turn, and his staff stays dark."] },
      ske: { name: "Skeleton", short: "Goes straight ahead, strikes diagonally. His shield covers his front.", lines: [
        "He goes 1 square a turn, straight ahead, and strikes 1 square diagonally.",
        "He doesn't mind the light.",
        "His shield covers his front and both front corners, against swords and arrows. Take him from the side or from behind.",
        "It doesn't help him against fire."] },
      hound: { name: "Hound", short: "Comes 1 square closer every turn. Near you, it crouches.", low: "It's crouched. Next turn it jumps at a hero on a red square.", lines: [
        "It comes 1 square closer to you every turn, around trees and rocks.",
        "Once it's near enough, it crouches and its eyes turn red. On its next turn it jumps at a hero up to 2 squares away.",
        "It never goes into the light of a torch, and it can't take anybody who stands in it. If the light reaches it, it backs away.",
        "The shield stops it too, and that stuns it for 2 turns.",
        "Any of your heroes can take it. If you get far enough away, it loses you."] },
      brush: { name: "Dry brush", short: "Nobody gets through. Light it with a torch from the square beside it.", lines: [
        "Nobody gets through dry brush, and no hound does either.",
        "Stand beside it with a torch and tap it to set it on fire. That takes a turn.",
        "The fire goes 1 square further every turn, through brush and dry grass. Where it has burned down, the way is open."] },
      grass: { name: "Brush", short: "Walk through it, but not with a torch. It burns.", lines: [
        "Anybody can walk through brush, 1 square a turn, and so can they.",
        "Nobody carries a torch into it. Hand the torch over, or stand it in the ground, before you go in.",
        "When there's a fire on a square next to it, it glows orange and burns next turn. Whoever still stands there then is lost."] },
      blaze: { name: "Fire", short: "Nobody gets through until it burns down. Squares that glow orange burn next.", lines: [
        "Nobody gets through the flames, and no hound comes next to them.",
        "It goes 1 square further every turn, through brush. The squares that glow orange burn next.",
        "A square burns down in 2 or 3 turns. Then its ash glows, and the way is open."] },
      ember: { name: "Glowing ash", short: "No hound comes here while it glows. It lights an arrow too.", lines: [
        "The fire has burned down here. Anybody can walk on it.",
        "No hound comes onto it while it glows, and that lasts only a few turns.",
        "The Princess's arrow catches fire on it, and beside it."] },
      planks: { name: "Footbridge", short: "Over the creek. It burns, and then nobody gets over anymore.", lines: [
        "The only way over the creek, for the hounds too.",
        "Whoever has the torch can burn it from the square beside it: tap that hero, then Burn it. That takes a turn.",
        "Once it has burned down, nobody follows you over it."] },
      stumps: { name: "Burnt footbridge", short: "Nobody gets over the creek here anymore.", lines: ["It burned down. Nobody gets over the creek here anymore, and no hound does either."] },
      torch: { name: "Torch", short: "Step on it to take it. No hound goes into its light.", cold: "The wind blew it out.", held: "The number is how many turns it still burns.", burns: "Yours goes out in $N. The next one is up the road.", final: ["Yours goes out in $N. There is no other.", "That was the last one."], lines: [
        "Any hero takes a burning torch by stepping on it. That ends your turn, and from then on that hero carries it.",
        "Then it lights that square and every square around it. No hound goes in there or takes anybody there.",
        "While it stands in the ground it keeps nobody away. But the Princess can light her arrow at it from the square beside it.",
        "A hero can also stand it in the ground again, and take it up later. That takes a turn each time, and it keeps burning down.",
        "The number is how many turns it still burns. Some have more left than others. When it's out, the hero moves the usual way again.",
        "Whoever carries it goes 1 square a turn, any way, and can take an enemy that way.",
        "Instead of moving, a hero can hand it to another one right beside, who has none."] },
      door: { name: "The bridge", short: "It's broken. Nobody gets across.", mended: "A bridge of light.", lines: ["It's the only way over the river, and it's broken in the middle."], later: ["The Wizard's light carries you across."] },
      stone: { name: "Tree or rock", short: "Nobody gets through. It stops arrows too.", lines: [
        "Nobody can walk through trees, rocks or the fallen tree. Hounds have to go around them too.",
        "They stop arrows."] },
      shield: { name: "Your shield", short: "The Warrior picks it up by stepping on it.", lines: [
        "It stops a hound that jumps at him from the front, and that stuns it for 2 turns.",
        "It covers his front and both front corners, but not while he carries a torch."] },
    },
  },
  {
    id: "the-gate",
    name: "The Gate",
    look: "night road field",
    loops: [96, 96, 88.8889],
    goal: "gate",
    wide: 9,
    // Every word of the story is here and in `words` below, so it can change without touching the game.
    story: {
      aim: "They won't stay down.",
      heading: "Your quest",
      mission: ["The king rode to this mountain, and he never came back.", "Soldiers stand in front of the gate. They're dead, and they won't stay down.", "The gate hangs on three chains. Each of you has to pull one, and you're in."],
      out: "The gate is open!", caught: "The gate stays shut",
      wonHead: "The gate is open", lostHead: "The gate stays shut",
      won: "The way into the mountain is open.",
      late: "There were too many of them, and none of them got tired.",
      lost: "It takes all three of you to open it.",
    },
    hint: "Your Wizard can't land on the middle stone. Take him to the left or the right one",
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
      { on: "go", by: "W", at: [4, 2], say: "Tap the Warrior, then the soldier. Standing on him keeps him down" },
      { on: "go", by: "A", at: [1, 6], say: "Have the Princess shoot him. Nobody's on him, so he's up in 5 turns" },
      { on: "go", by: "A", at: [1, 4], say: "Get her to the gate. End your turn on a stone square to pull a chain" },
      { on: ["gate", "hero"], say: "It stays pulled. The other two must each pull one before they fall" },
    ],
    guide: [
      "You move one hero, or wait. Then one soldier moves. On Hard two of them move.",
      "Whoever falls leaves bones with a number on them. That's how many moves you have before he gets up again.",
      "While one of your heroes stands on the bones, the number stands still and he stays down. Everybody can walk over bones.",
      "Your Warrior and your Wizard land on whoever they take, so they can hold him down right away. An arrow leaves the bones free, so the count starts.",
      "A soldier who falls again gets up a turn sooner than the last time.",
      "The gate hangs on three chains. The Warrior, the Princess and the Wizard each have to pull one, and it doesn't matter who pulls which.",
      "To pull a chain, end your turn with that hero on one of the three stone squares in front of the gate. If they're still there after the soldiers move, they've pulled one.",
      "A pulled chain stays pulled, and shows who pulled it. That hero gets a gold ring, and can hold somebody down or clear the way for the others.",
      "If a hero falls before pulling a chain, it's over.",
      "If a hero falls after that, the chain stays pulled, but they get up as one of the soldiers, unless somebody stands on the bones.",
      "The soldiers near the gate don't go far from it. The others come for whoever still has to pull a chain.",
      "The Wizard's burst of light stops soldiers who are standing. It doesn't stop the count on bones.",
      "A ring or a dot in red means somebody could be taken right after that move. Tap a soldier to see where he can strike.",
      "On a computer you can drag a hero to a square. A tap still works.",
      "Tap the bar under the board for more.",
    ],
    who: ["war", "arc", "wiz", "ske", "bones", "door"],
    words: {
      war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", freed: "He's pulled a chain. Now he can hold the dead down.", lines: [
        "He takes up to 2 steps each turn, 1 square at a time in any direction. He can take a soldier on either step.",
        "He lands on whoever he takes, so he can stay there and hold him down.",
        "The gold arc is his shield. It points the way he last stepped, and no soldier can take him from the front or from either front corner.",
        "To turn around on the spot, step out and back.",
        "He has to pull a chain at the gate. If he falls before that, it's over. If he falls later, he gets up as one of them, unless somebody stands on his bones."] },
      arc: { name: "Princess", short: "The king's daughter. 1 square, a jump of 2, or an arrow.", freed: "She's pulled a chain. Now she can clear the way.", lines: [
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
