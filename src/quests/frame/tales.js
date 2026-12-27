// The story of Dark Prism, card by card. A card is a painted picture and what somebody says over it.
//   pic    which painting, see PAINTED. A card without one stays on the picture before it.
//   lines  [who, words]. The words are typed over the picture, so they can change without a new painting.
//          SCENE is for what can be heard or seen and nobody says. QUIET is a beat with no words at all.
//   title  a last card, with its name on it.
// While a quest is played, a line is left out once whoever says it has fallen. `without` lists other cards for that.
// When each one comes is in game.js (see story there) for the quests, and on the map for the other two.
export const SCENE = "*", QUIET = "";
export const SPEAKERS = { princess: "Princess", warrior: "Warrior", wizard: "Wizard", king: "The king", queen: "The queen", brother: "The king's brother" };

/** Each painting, by what it shows: its file in img/, and how it's framed (centre and closeness, from and to, on 1080x1350). */
export const PAINTED = {
  freed: { file: "tale-escape-princess-freed" },
  out: { file: "tale-escape-end-1" },
  run: { file: "tale-escape-end-2-hound", from: [540, 600, 1.02], to: [620, 520, 1.14] },
  road: { file: "tale-road-start" },
  shield: { file: "tale-road-shield", to: [640, 560, 1.16] },
  late: { file: "tale-road-wizard", to: [560, 520, 1.14] },
  across: { file: "tale-road-end" },
  prisms: { file: "tale-begin-video-1-prisms", to: [540, 540, 1.14] },
  dragon: { file: "tale-begin-video-3-dragon", to: [560, 520, 1.16] },
  fire: { file: "tale-campfire-3-fire" },
  close: { file: "tale-campfire-4-closer" },
  wall: { file: "tale-campfire-5-wall", to: [540, 520, 1.2] },
  embers: { file: "tale-campfire-6-embers" },
  mountain: { file: "tale-campfire-7-mountain", to: [620, 560, 1.12] },
  gate: { file: "tale-gate-start" },
  risen: { file: "tale-gate-gets-up" },
  // The same one, without the Warrior in it.
  "risen-alone": { file: "tale-gate-gets-up", from: [760, 560, 1.6], to: [760, 540, 1.72] },
  opened: { file: "tale-gate-end" },
  dungeon: { file: "tale-raid-start" },
  king: { file: "tale-raid-father", to: [540, 580, 1.1] },
  // The Lich King's face was a mask. It came off.
  fallen: { file: "tale-raid-fall", from: [540, 675, 1.02], to: [480, 560, 1.16] },
  "fallen-alone": { file: "tale-raid-fall-alone", from: [540, 675, 1.02], to: [480, 560, 1.16] },
  chest: { file: "tale-raid-end" },
  castle: { file: "tale-castle-to-be-continued" },
  noon: { file: "tale-begin-1-window" },
  study: { file: "tale-begin-2-brothers-room" },
  courtyard: { file: "tale-begin-3-courtyard" },
  ride: { file: "tale-begin-4-raven", from: [420, 620, 1.04], to: [660, 600, 1.18] },
  "long-1": { file: "tale-begin-video-1-prisms" },
  "long-2": { file: "tale-begin-video-2-day-and-night" },
  "long-3": { file: "tale-begin-video-3-dragon" },
  "long-4": { file: "tale-begin-video-4-gate" },
  // On their own, for when somebody in the painting has fallen.
  "the-princess": { file: "face-princess" },
  "the-warrior": { file: "face-armed" },
  "the-wizard": { file: "face-wizard" },
};

export const TALES = {
  "the-escape": {
    freed: [{ pic: "freed", lines: [["princess", "Any word from my father?"], ["warrior", "None, my princess. The king should be home by now."]] }],
    won: [
      { pic: "out", lines: [["princess", "My mother is still in there."], ["warrior", "Two of us can't take back a castle."], ["princess", "Then we find my father."]] },
      { pic: "run", lines: [["warrior", "There's something you need to know."], [SCENE, "A hound howls.", "hound-howl"], ["warrior", "Later. Run."]] },
    ],
  },
  "the-road": {
    start: [{ pic: "road", lines: [["princess", "My father took this road."], ["warrior", "Then so do we. Stay in the light."]] }],
    shield: [{ pic: "shield", lines: [["warrior", "That's my shield!"], ["warrior", "He took it when he threw me in that cell. I'm getting it back."]] }],
    late: [{ pic: "late", lines: [["wizard", "A hawk brought me your message."], ["warrior", "You're late."], ["wizard", "I know."]] }],
    won: [{ pic: "across", lines: [["princess", "Will they come after us?"], ["wizard", "Not tonight. Make a fire."], ["warrior", "Good. There's something I have to tell you both."]] }],
  },
  "the-gate": {
    start: [{ pic: "gate", lines: [["wizard", "The light is under that mountain."], ["princess", "And my father?"], [QUIET]] }],
    risen: {
      without: { warrior: [{ pic: "risen-alone", lines: [["wizard", "He can't rest. Hold him down."]] }] },
      cards: [{ pic: "risen", lines: [["warrior", "I know that man. I trained him."], ["wizard", "He can't rest. Hold him down."]] }],
    },
    won: {
      without: {
        "princess warrior": [{ pic: "the-wizard", lines: [["wizard", "These are the king's men. All of them."]] }],
        warrior: [{ pic: "the-princess", lines: [["princess", "These are my father's men. All of them."], ["princess", "Then where is he?"]] }],
        princess: [{ pic: "the-warrior", lines: [["warrior", "These are the king's men. All of them."], ["wizard", "Then where is he?"]] }],
      },
      cards: [{ pic: "opened", lines: [["warrior", "These are the king's men. All of them."], ["princess", "Then where is he?"]] }],
    },
  },
  // Only for somebody who has won The Gate. Everybody else plays Dungeon Raid without a word of this.
  "dungeon-raid": {
    start: [{ pic: "dungeon", lines: [["wizard", "The Prism of Light is in the chest at the far end."], ["warrior", "And something is guarding it."]] }],
    // The Lich King falls, and only now do they see who he is. Nothing before this may give it away.
    fell: {
      without: {
        "princess wizard": [{ pic: "fallen-alone", lines: [["warrior", "My king."], ["warrior", "He'll get back up. I have to move."]] }],
        princess: [{ pic: "fallen-alone", lines: [["warrior", "That's the king."], ["wizard", "He isn't dead. The turned always get back up. Get the chest out."]] }],
        wizard: [{ pic: "fallen", lines: [["princess", "Father?"], ["warrior", "They always get back up, princess. We have to move."]] }],
      },
      cards: [{ pic: "fallen", lines: [["princess", "Father?"], ["wizard", "He isn't dead. The turned always get back up."], ["princess", "Then we can still save him."], ["wizard", "Not here. Get the chest out."]] }],
    },
    // He never fell, or only on the last move: she knows him on the way out, right before the ending.
    behind: [{ pic: "king", lines: [["princess", "Father?"], ["wizard", "He's been turned. He doesn't know you."]] }],
    won: [
      { pic: "chest", lines: [["princess", "We're leaving him down there."], ["wizard", "It takes both prisms to free him. The other one is in the castle."], ["warrior", "Then we go home."]] },
      { pic: "castle", title: "The Castle", lines: [[SCENE, "To be continued"]] },
    ],
  },
  // On the map, with no play. The first is there for whoever wants it, the second lies between The Road and The Gate.
  beginning: {
    name: "How it began",
    film: { title: 17.4, end: 20, shots: [
      { pic: "long-1", at: 0, from: [540, 640, 1.02], to: [540, 520, 1.16], say: "One prism gave light. The other took it." },
      { pic: "long-2", at: 4.4, from: [500, 620, 1.14], to: [580, 640, 1.02], say: "Together, they made day and night." },
      { pic: "long-3", at: 8.8, from: [580, 700, 1.03], to: [560, 470, 1.2], say: "Then a dragon stole the light." },
      { pic: "long-4", at: 13.2, from: [540, 690, 1.02], to: [540, 560, 1.2], say: "Many went to bring it back. None returned." },
    ] },
    cards: [
      { pic: "noon", lines: [["king", "The days are getting shorter."], ["brother", "They will, until both prisms are home."]] },
      { pic: "study", lines: [["king", "Then I'll bring it back. Send for the Wizard, brother."], ["brother", "My raven leaves tonight."]] },
      { pic: "courtyard", lines: [["queen", "Come home before dark."], ["king", "If I don't come back, it's up to you two."]] },
      { pic: "ride", lines: [[QUIET]] },
    ],
  },
  campfire: {
    name: "The campfire",
    cards: [
      { pic: "prisms", lines: [["wizard", "One prism gives light. The other takes it."], ["wizard", "Together, they made day and night."]] },
      { pic: "dragon", lines: [["wizard", "Then a dragon stole the light."], ["princess", "My father rode out to bring it back."]] },
      { pic: "fire", lines: [["princess", "My uncle was supposed to send his raven for you."], ["wizard", "No raven came."], ["princess", "It never left its cage. So I sent my hawk."]] },
      { pic: "close", lines: [["wizard", "Nights only grow this long when someone uses the Dark Prism."], ["princess", "My uncle keeps it."]] },
      { pic: "wall", lines: [["warrior", "I was on the wall that night. I saw who led the dead."], ["princess", "Don't."], ["warrior", "It was your uncle."]] },
      { pic: "embers", lines: [["princess", "He rode out beside my father."], ["warrior", "And came back without him."]] },
      { pic: "mountain", lines: [["princess", "Then we go where they went."]] },
    ],
  },
};

/** The cards to show now. gone: who has fallen. Their lines are left out, unless there are other cards for it. */
export function cardsFor(tale, gone = []) {
  if (!tale) return [];
  const own = Object.entries(tale.without ?? {}).find(([who]) => who.split(" ").every((x) => gone.includes(x)));
  const list = own ? own[1] : tale.cards ?? tale;
  return list.map((c) => ({ ...c, lines: c.lines.filter(([who]) => !gone.includes(who)) })).filter((c) => c.title || c.lines.length);
}
