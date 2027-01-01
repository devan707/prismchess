// The story of Dark Prism, card by card. A card is a painted picture and what somebody says over it.
//   pic    which painting, see PAINTED. A card without one stays on the picture before it.
//   lines  [who, words]. The words are typed under the picture, so they can change without a new painting.
//          SCENE is for what can be heard or seen and nobody says. QUIET is a beat with no words at all.
// The words stand in a box under the painting, never on it. Beside them is a small face of whoever speaks (who-*.webp), unless the painting is a portrait of them already, see shows in PAINTED.
//   title  a last card, with its name on it.
//   dusk   the picture goes dark while this card is on it.
//   past   a look back: somebody remembers this. It looks and sounds different from what happens now, see tale.js.
// While a quest is played, a line is left out once whoever says it has fallen. `without` lists other cards for that.
// When each one comes is in game.js (see story there) for the quests, and on the map for the other two.
export const SCENE = "*", QUIET = "";
export const SPEAKERS = { princess: "Princess", warrior: "Warrior", wizard: "Wizard", king: "The king", queen: "The queen", brother: "The king's brother" };
/** At the beginning nobody has met them yet, so there they're called what they are. */
const NEWCOMERS = { ...SPEAKERS, princess: "The princess", warrior: "The Warrior" };

/** Each painting, by what it shows: its file in img/, and how it's framed (centre and closeness, from and to, on 1080x1350).
 *  takes: how long the camera needs for it, in ms, on a card with no words. It fades in slowly then, and the next card comes just before it's there.
 *  shows: the only one in it, and up close. When that's who speaks, no small face comes with the words.
 *  vivid: keeps its colors in a look back, because the light in it is what matters.
 *  melts: it comes up over the last one, for two paintings that only differ in a detail. All the others go through the dark.
 *  moves: what moves in it, see tale.js. under and grows: the painting it starts from and how the change spreads, for one that changes before your eyes. */
export const PAINTED = {
  // Close, because there's a sword at the bottom of it and the Warrior may not have found his yet.
  freed: { file: "tale-escape-princess-freed", from: [540, 480, 1.3], to: [540, 460, 1.4] },
  out: { file: "tale-escape-end-1" },
  run: { file: "tale-escape-end-2-hound", from: [540, 600, 1.02], to: [620, 520, 1.14] },
  road: { file: "tale-road-start" },
  shield: { file: "tale-road-shield", to: [640, 560, 1.16] },
  // The road in parts: his shield in the ashes, the river with no way over it, and the moment the last torch dies.
  ashes: { file: "tale-road-shield-back", to: [600, 640, 1.12] },
  river: { file: "tale-road-bridge-gone", from: [540, 675, 1], to: [540, 620, 1.06] },
  eyes: { file: "tale-road-torch-dead", to: [540, 560, 1.1] },
  late: { file: "tale-road-wizard", shows: "wizard", to: [560, 520, 1.14] },
  across: { file: "tale-road-end" },
  fire: { file: "tale-campfire-3-fire" },
  close: { file: "tale-campfire-4-closer" },
  wall: { file: "tale-campfire-5-wall", to: [540, 520, 1.2] },
  embers: { file: "tale-campfire-6-embers" },
  mountain: { file: "tale-campfire-7-mountain", to: [620, 560, 1.12] },
  // He finds his armor here. Before it he wears the torn shirt, on the board too (see TORN in page.ts).
  camp: { file: "tale-campfire-8-camp", shows: "warrior", from: [540, 660, 1.02], to: [500, 600, 1.12] },
  gate: { file: "tale-gate-start" },
  risen: { file: "tale-gate-gets-up" },
  // The same one, without the Warrior in it.
  "risen-alone": { file: "tale-gate-gets-up", from: [760, 560, 1.6], to: [760, 540, 1.72] },
  opened: { file: "tale-gate-end" },
  dungeon: { file: "tale-raid-start" },
  king: { file: "tale-raid-father", to: [540, 580, 1.1] },
  // The same one, without the princess in it.
  "king-alone": { file: "tale-raid-father", from: [270, 480, 1.7], to: [270, 430, 1.86] },
  crowned: { file: "tale-raid-father", from: [270, 400, 1.7], to: [270, 340, 1.95] },
  // The Lich King's face was a mask. It came off.
  fallen: { file: "tale-raid-fall", from: [540, 675, 1.02], to: [490, 540, 1.2] },
  still: { melts: true, file: "tale-raid-fall-still", from: [490, 540, 1.2], to: [480, 500, 1.32] },
  // First what fell off him: the skull was a mask.
  mask: { file: "tale-raid-fall", from: [330, 990, 1.85], to: [440, 1000, 2.05] },
  // Without the princess. The two differ only in his eyes, so the first ends close to him and the second stays there.
  "fallen-alone": { file: "tale-raid-fall-alone", shows: "king", from: [480, 675, 1.06], to: [400, 470, 1.7] },
  "still-alone": { melts: true, file: "tale-raid-fall-still-alone", from: [400, 470, 1.7], to: [400, 455, 1.8] },
  // Back from his look back, as close as before it.
  "fallen-after": { file: "tale-raid-fall", from: [490, 540, 1.2], to: [488, 528, 1.25] },
  "fallen-alone-after": { file: "tale-raid-fall-alone", shows: "king", from: [400, 470, 1.7], to: [400, 462, 1.75] },
  // At the mountain's gate, with his brother.
  "at-the-gate": { file: "tale-look-gate-1", to: [600, 600, 1.14] },
  "in-the-dark": { file: "tale-look-gate-2", to: [551, 600, 1.12], vivid: true, moves: "drains" },
  // The Dark Prism closes over him by itself: his gray face first, then the skull grows across it.
  "it-takes-him": { file: "tale-look-turning", under: "tale-look-turning-before", grows: "tale-look-turning-grows", from: [540, 600, 1.04], to: [540, 560, 1.22], takes: 5600, vivid: true, moves: "closes" },
  "made-to-guard": { file: "tale-look-lich-king", from: [555, 640, 1.04], to: [540, 590, 1.15], vivid: true },
  chest: { file: "tale-raid-end" },
  // The hall after everybody left. Slowly in to his eyes, and on by itself.
  "eyes-open": { file: "tale-raid-king-eyes-open", from: [540, 675, 1.02], to: [440, 420, 1.45], takes: 5200 },
  "journey-chest": { file: "tale-journey-1-chest" },
  "journey-king-out": { file: "tale-journey-2-king-out" },
  "journey-king-back": { file: "tale-journey-3-king-back" },
  "journey-map": { file: "tale-journey-4-map" },
  "journey-camp": { file: "tale-journey-5-camp" },
  // The king thanks the Warrior, a few steps behind her. Then she looks back at the two of them, and nobody says a word.
  "journey-walk": { file: "tale-journey-5a-walk", from: [540, 640, 1.02], to: [540, 560, 1.1] },
  "journey-glance": { file: "tale-journey-5b-glance", from: [540, 620, 1.02], to: [700, 480, 1.16], takes: 4200 },
  "journey-river": { file: "tale-journey-6-river" },
  "journey-castle": { file: "tale-journey-7-castle" },
  "ending-prisms": { file: "tale-ending-prisms", shows: "wizard" },
  "ending-morning": { file: "tale-ending-morning" },
  "ending-rainbow": { file: "tale-ending-rainbow" },
  // The Princess comes over to the Warrior, once the king is inside.
  training: { file: "tale-begin-2-training", from: [540, 660, 1.02], to: [520, 540, 1.14] },
  // The king and his brother in his chamber beside the yard, before they turn to the window.
  chamber: { file: "tale-begin-1a-brothers", from: [540, 640, 1.02], to: [560, 560, 1.1] },
  noon: { file: "tale-begin-1-window" },
  // The princess hears it from the doorway: it's her who remembers this.
  study: { file: "tale-look-room" },
  // The courtyard: everybody first, in one slow look. Then one pair at a time, so it's clear who is spoken to.
  yard: { file: "tale-begin-3-courtyard", from: [540, 660, 1.02], to: [520, 560, 1.12], takes: 3600 },
  "yard-queen": { file: "tale-begin-3a-queen", from: [530, 620, 1.04], to: [520, 540, 1.14] },
  "yard-princess": { file: "tale-begin-3b-princess", from: [580, 620, 1.06], to: [640, 520, 1.18] },
  "yard-warrior": { file: "tale-begin-3c-warrior", from: [500, 620, 1.04], to: [540, 520, 1.14] },
  "yard-ride": { file: "tale-begin-3d-ride", from: [560, 640, 1.03], to: [570, 520, 1.14] },
  "hawk-near": { file: "tale-begin-5a-hawk", shows: "princess", from: [560, 675, 1.02], to: [600, 690, 1.12] },
  "hawk-flies": { file: "tale-begin-5b-hawk", shows: "princess", from: [580, 640, 1.03], to: [600, 560, 1.14] },
  ride: { file: "tale-begin-4-raven", from: [420, 620, 1.04], to: [660, 600, 1.18] },
  "long-1": { file: "tale-begin-video-1-prisms" },
  "long-2": { file: "tale-begin-video-2-day-and-night" },
  "long-3": { file: "tale-begin-video-3-dragon" },
  "long-4": { file: "tale-begin-video-4-gate" },
  "long-5": { file: "tale-begin-video-5-trust" },
  // On their own, for when somebody in the painting has fallen.
  "the-princess": { file: "face-princess", shows: "princess" },
  "the-warrior": { file: "face-armed", shows: "warrior" },
  "the-wizard": { file: "face-wizard", shows: "wizard" },
};

const MASK = { pic: "mask", lines: [[QUIET]] };
/** His last words, and between them what he remembers: the Dark Prism takes the light out of him and closes over him like a shell.
 *  His brother never touches him. The skull breaks off when he falls. here: the picture they're said over. */
const lastWords = (who, here) => [
  { pic: here, lines: [who, ["king", "My brother did this to me."]] },
  { past: true, pic: "at-the-gate", lines: [["king", "The light is under this mountain. Stay close."], ["brother", "I'm right behind you."]] },
  { past: true, pic: "in-the-dark", lines: [["king", "Brother?", "dusk"], ["brother", "You were never coming home."]] },
  { past: true, pic: "it-takes-him", lines: [[QUIET]] },
  { past: true, pic: "made-to-guard", lines: [["brother", "You serve me now. Guard the light."]] },
  { pic: `${here}-after`, lines: [["king", "He left me here to guard the one thing that can stop him. Take it to him."]] },
];
const LAST_STAND = [[SCENE, "The Lich King comes after you."], [SCENE, "The light from the chest falls on him, and he goes down."]];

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
    // Comes when the Warrior steps on his shield:
    found: [{ pic: "ashes", lines: [["warrior", "That's my shield!"], ["warrior", "He took it when he threw me in that cell."]] }],
    // At the river with the last torch, and the moment that torch dies:
    river: [{ pic: "river", lines: [["princess", "The bridge is gone."], ["warrior", "Then we hold here."]] }],
    dark: [{ pic: "eyes", lines: [["warrior", "Stay behind me."]] }],
    late: [{ pic: "late", lines: [["wizard", "A hawk brought me your message."], ["princess", "My hawk found you."], ["warrior", "You're late."], ["wizard", "I know."]] }],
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
    // He stands on the board from the first turn, so they meet him right here. What he was stays unsaid.
    start: [
      { pic: "dungeon", lines: [["wizard", "The Prism of Light is in the chest at the far end."], ["warrior", "And the dragon is guarding it."]] },
      { pic: "crowned", lines: [["warrior", "That's no dragon."], ["wizard", "No. He serves the Dark Prism."]] },
    ],
    // The Lich King falls, and only now do they see who he is. Nothing before this may give it away, and nobody
    // in this quest may say that he could get back up: they leave him for dead. Only the player sees his eyes open, once they're gone.
    fell: {
      without: {
        "princess warrior": [MASK, ...lastWords(["wizard", "Your Majesty?"], "fallen-alone"), { pic: "still-alone", lines: [[QUIET]] }],
        princess: [MASK, ...lastWords(["warrior", "My king?"], "fallen-alone"), { pic: "still-alone", lines: [[QUIET]] }],
      },
      cards: [MASK, ...lastWords(["princess", "Father?"], "fallen"), { pic: "still", lines: [[QUIET]] }],
    },
    // He's still standing when they reach the way out. Comes right before the cards of his fall, then the ending.
    behind: {
      without: { princess: [{ pic: "king-alone", lines: LAST_STAND }] },
      cards: [{ pic: "king", lines: LAST_STAND }],
    },
    won: [
      { pic: "chest", lines: [["princess", "He came all this way for the light."], ["warrior", "And he never got it home."], ["princess", "Then we will."]] },
      { pic: "eyes-open", lines: [[QUIET]] },
    ],
  },
  // On the map, with no play. The first comes before the map does, the second lies between The Road and The Gate.
  // Nothing in the first may make the king's brother look bad: what he did comes out at the campfire.
  beginning: {
    name: "How it began",
    names: NEWCOMERS,
    film: { title: 24.8, end: 27.4, shots: [
      { pic: "long-1", at: 0, from: [540, 640, 1.02], to: [540, 520, 1.16], say: "One prism gave light. The other took it." },
      { pic: "long-2", at: 4.4, from: [500, 620, 1.14], to: [580, 640, 1.02], say: "Together, they made day and night." },
      { pic: "long-3", at: 8.8, from: [580, 700, 1.03], to: [560, 470, 1.2], say: "Then a dragon stole the light." },
      { pic: "long-4", at: 13.2, from: [540, 690, 1.02], to: [540, 560, 1.2], say: "Many went to bring it back. None returned." },
      // One picture for two lines: the second goes on where the first is when it leaves, at the same pace.
      { pic: "long-5", at: 17.4, from: [540, 656, 1.03], to: [540, 622.8, 1.1], say: "The dark one stayed in the castle." },
      { pic: "long-5", at: 21, from: [540, 627.2, 1.0907], to: [540, 576, 1.1987], say: "The king trusted his brother to guard it." },
    ] },
    // The first thing you play, between the film and the cards, see yard.js. You play the Warrior, then the Princess, then the king. Nothing here may hint at what comes: the king is only a man at home.
    yard: [
      { who: "king", line: "Warrior." },
      { tap: "warrior", say: "You're the Warrior. Tap him, then walk to the king" },
      { go: [2, 2], say: "Walk to the king" },
      { who: "king", line: "You've been my most trusted soldier. And you've taught my daughter well." },
      { who: "warrior", line: "She learns quickly, my king." },
      { who: "king", line: "Daughter, take the far target." },
      { tap: "princess", say: "Now the Princess. Tap her" },
      { go: [6, 1], say: "Walk one square" },
      { shoot: [2, 5] },
      { who: "warrior", line: "Nice shot." },
      { who: "princess", line: "Thanks." },
      { who: "king", line: "Now. Spar with me." },
      { strike: "king", block: true, say: "You're the Warrior. Tap the king to strike" },
      { tap: "king", say: "Now the king. Tap him" },
      { strike: "warrior", say: "Strike back. Tap the Warrior" },
      { who: "brother", line: "Brother, come and see this." },
      { walks: "king", to: [1, 4] },
      { inside: true },
      { walks: "princess", to: [3, 2] },
    ],
    cards: [
      { pic: "training", lines: [["princess", "You let him win."], ["warrior", "Did I?"], ["princess", "I hope you're not going easy on me too."], ["warrior", "Of course not, Princess."], ["princess", "Meet me at the stables in the morning. I want to show you something."], ["warrior", "What could you possibly want to show me at the stables?"], [SCENE, "She laughs."], ["princess", "We're going to ride."], ["warrior", "Your father wouldn't like that."], ["princess", "He won't know."]] },
      // The day goes only now, over the two of them in the yard, while the king is inside.
      { dusk: true, lines: [[SCENE, "The daylight fades.", "dusk"], ["warrior", "It's barely past noon."]] },
      { pic: "chamber", lines: [["king", "What is it?"], ["brother", "Look outside. The light is leaving the day."]] },
      { pic: "noon", lines: [["king", "The days are getting shorter."], ["brother", "It's the dark sorcerer. Only the light can stop him."], ["king", "And the dragon that stole it still guards it, under the mountain."], ["brother", "No one has ever come back from there."], ["king", "Then ride with me, brother. We have a dragon to slay."], ["brother", "I'll bring the dark one. They belong together."]] },
      { pic: "yard", lines: [[QUIET]] },
      { pic: "yard-queen", lines: [["queen", "Come home before dark."]] },
      { pic: "yard-princess", lines: [["king", "Daughter, stay by your mother."]] },
      { pic: "yard-warrior", lines: [["king", "Warrior, keep them both safe."], ["warrior", "With my life, my king."]] },
      { pic: "yard-ride", lines: [["king", "To the mountain."]] },
    ],
  },
  campfire: {
    name: "The campfire",
    torn: true, // he finds his armor at the end of it
    cards: [
      // The prisms and the dragon were in the film at the beginning, so nobody tells it over.
      { pic: "fire", lines: [["princess", "My father rode out to bring back the light."], ["princess", "My uncle was supposed to send his raven for you."]] },
      { past: true, pic: "study", lines: [["king", "You've kept the Dark Prism safe for years, brother."], ["king", "Now I'll bring back the light. The light needs a wizard too. Send for him."], ["brother", "My raven leaves tonight."]] },
      { past: true, pic: "ride", lines: [[QUIET]] },
      { past: true, pic: "hawk-near", lines: [["princess", "His raven never left."]] },
      { past: true, pic: "hawk-flies", lines: [["princess", "Fly, my hawk. Find the Wizard."]] },
      { pic: "fire", lines: [["wizard", "No raven ever came."]] },
      { pic: "close", lines: [["wizard", "Nights only grow this long when someone uses the Dark Prism."], ["wizard", "It doesn't only take daylight."], ["wizard", "It takes the light out of people, and then they serve whoever holds it."], ["princess", "My uncle keeps it."]] },
      { past: true, pic: "wall", lines: [["warrior", "I was on the wall that night. I saw who led the dead."], ["princess", "Don't."], ["warrior", "It was your uncle."]] },
      { pic: "embers", lines: [["princess", "He rode out beside my father."], ["warrior", "And came back without him."]] },
      { pic: "mountain", lines: [["princess", "Then we go where they went."]] },
      { pic: "camp", lines: [["princess", "My father's camp."], ["warrior", "Nobody came back for this."]] },
    ],
  },
  // After Dungeon Raid, on the way home. The lines are the ones already agreed.
  "journey-back": {
    name: "The journey back",
    cards: [
      { pic: "journey-chest", lines: [["wizard", "These lay beside the prism. A sword and a bow, made of the same light."]] },
      { pic: "journey-king-out", lines: [["princess", "Father?"], ["wizard", "The dark has him. Shoot him with the bow."], ["princess", "I can't shoot my own father."], ["wizard", "It won't hurt him. The light will bring him back."]] },
      { pic: "journey-king-back", lines: [["king", "Where's your mother?"], ["princess", "Still in the castle."], ["king", "Then take me home."], ["wizard", "The light can hold him. Only both prisms can free him."]] },
      { pic: "journey-map", lines: [[QUIET]] },
      { pic: "journey-camp", lines: [["king", "He told me it was a dark sorcerer."], ["princess", "It was him."], ["king", "And I gave him the prism."]] },
      { pic: "journey-walk", lines: [["king", "Thank you, Warrior. For pulling me out of that… and for keeping her safe."], ["warrior", "I was only doing my duty."], ["king", "I think she's fond of you."], ["warrior", "…I… um…"], ["king", "It's okay. You've earned it."], ["warrior", "Thank you, my king. But we still have a castle to take back."]] },
      { pic: "journey-glance", lines: [[QUIET]] },
      { pic: "journey-river", lines: [["warrior", "They walked right through our torches."], ["wizard", "This isn't a torch."]] },
      { pic: "journey-castle", lines: [["warrior", "The sun is going down."], ["wizard", "It may not come up again. Hurry."]] },
    ],
  },
  // After the castle. The morning lines were already chosen. The stables lines close the thread from the yard.
  ending: {
    name: "The ending",
    cards: [
      { pic: "ending-prisms", lines: [["wizard", "They belong together."]] },
      { pic: "ending-morning", lines: [["queen", "I told you to come home before dark."], ["king", "Look outside. It's morning."], ["princess", "The stables. We never got there."], ["warrior", "No."], ["princess", "Come on. I'll show you now."]] },
      { pic: "ending-rainbow", lines: [[SCENE, "Together, they make day and night."]] },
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
