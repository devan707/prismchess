// What every piece is called and does. short: the line under the board. lines: the full card.
const WORDS = {
  war: { name: "Warrior", short: "Up to 2 steps a turn. Nothing gets past the gold shield.", lines: [
    "It takes up to 2 steps each turn, 1 square at a time in any direction. It can capture on either step.",
    "Tap a square 2 steps away to go there at once. Or go 1 step, then choose the second, or tap it again to stay there.",
    "The gold arc is its shield. It points the way the Warrior last stepped, and stays there until its next turn.",
    "Nothing can take the Warrior from the 3 sides the shield covers: straight ahead and both front corners. That goes for arrows and spells too.",
    "To turn around on the spot, step out and back.",
    "The shield is down while it carries the chest."] },
  arc: { name: "Archer", short: "Steps 1 or jumps 2. Shoots diagonally, 2 or 3 squares away.", lines: [
    "It goes 1 square in any direction, and can capture that way.",
    "It can also jump 2 squares forward, back or sideways, but it can't capture that way.",
    "Instead of moving, it can shoot an enemy 2 or 3 squares away diagonally. It stays where it is.",
    "The arrow flies over other pieces, but stone stops it.",
    "Archers in other Prism Chess games move differently."] },
  wiz: { name: "Wizard", short: "Any distance diagonally, or straight in jumps of 2.", lines: [
    "It goes any distance diagonally.",
    "It also goes any distance in a straight line, but it lands only on every second square.",
    "It jumps over the squares in between. Stone stops it, and so do pieces it would land on.",
    "It never leaves the color it started on, unless it carries the chest."] },
  ske: { name: "Skeleton", short: "Steps 1 square straight. Takes 1 square diagonally.", lines: [
    "It steps 1 square forward, back or sideways, but only onto an empty square.",
    "It captures 1 square diagonally, in any direction."] },
  nec: { name: "Necromancer", short: "Steps 1 square diagonally. Can raise the fallen next to it.", lines: [
    "It goes 1 square diagonally, and can capture that way.",
    "Instead of moving, it can raise a piece that fell right next to it. Your fallen heroes come back on its side.",
    "Raised pieces are green. Once they fall again, they stay down.",
    "The faint shapes on the floor show who it could raise. It can't raise the Lich King."] },
  ass: { name: "Assassin", short: "Creeps 1 square a turn, but strikes from 3 steps away.", lines: [
    "It creeps 1 square each turn, in any direction.",
    "To strike, it takes 3 quick steps and captures on the third. They can't go in one straight line or turn back sharply.",
    "It can't pass a square next to one of your heroes, except the hero it's striking. So heroes near each other protect one another.",
    "It can't take a piece right next to it, so close in on it.",
    "Assassins in other Prism Chess games move differently."] },
  lich: { name: "Lich King", short: "Up to 2 steps a turn, and can take on both. Guards the chest.", lines: [
    "It takes up to 2 steps each turn, 1 square at a time in any direction. It can capture on either step.",
    "It guards the chest. You can win without beating it, but it's faster than a hero with the chest.",
    "If it falls, it stays down."] },
  dra: { name: "Dragon", short: "Flies up to 3 squares. Takes 1 square away. Fire hits exactly 2 squares away.", lines: [
    "It flies to an empty square up to 3 squares away, over anything in between. It can't capture that way.",
    "It can take a hero 1 square away, in any direction.",
    "Instead of moving, it can breathe fire on a hero exactly 2 squares away, straight or diagonally. It stays where it is.",
    "Stone or a piece in between stops the fire. So does the Warrior's shield.",
    "It can't carry the chest, and once it falls it stays down."] },
  chest: { name: "The chest", short: "Land on it to pick it up. Then get back to the door.", lines: [
    "Land on it to pick it up. That ends your turn.",
    "Whoever carries it goes 1 square a turn, in any direction, and can still capture. It can't use its own powers.",
    "If the carrier is taken, the chest drops right there. A piece that lands on it picks it up at once.",
    "Enemies carry it back to where it stood. You can take it from them the same way."] },
  door: { name: "The door", short: "Bring the chest here to win. Enemies can't stand here.", lines: [
    "Bring the chest here and you win.",
    "Your heroes can stand here. Enemies can't."] },
  stone: { name: "Stone", short: "Nobody walks through it. It stops arrows and spells too.", lines: [
    "Nobody can stand on it, walk through it or jump over it.",
    "It stops arrows and spells, so it's a good place to hide."] },
};
