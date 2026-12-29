import { expect, test } from "bun:test";
import { GAME_IDEAS } from "../src/game/game-ideas";
import { IDEAS } from "../src/game/ideas";
import { isGameWish, isPieceWish } from "../src/game/which-maker";

test("a whole game asked for in the piece maker is told apart from a piece", () => {
  for (const t of ["make me a ninja chess game", "a jungle game", "chess with ninjas instead of knights", "Christmas chess", "I want to create a variant where pawns move backwards", "a 5 by 6 quick game with only pawns", "Can you make a game?"]) expect([t, isGameWish(t)]).toEqual([t, true]);
  for (const t of ["Once per game it can take any player on the board", "once per game, it can bring back any piece that has been lost", "a chess piece that goes in a zig zag", "it can win the game", "twice a game it freezes", "promote to any piece (fairy or not) that the chess game recognizes", "a piece for my game", "freezes once a game", "a healer that brings back pawns twice a game", "anything", "a bird", "spiderman", "a ghost that can't be seen and walks through everybody"]) expect([t, isGameWish(t)]).toEqual([t, false]);
  for (const i of IDEAS) expect([i.text, isGameWish(i.text)]).toEqual([i.text, false]);
});

test("one piece asked for on Create is told apart from a game", () => {
  for (const t of ["a piece that jumps 3 squares", "make me a chess piece with wings", "a griffin that freezes a piece beside it", "A ninja that jumps 2 squares forward, 1 left", "an ice queen who moves like a queen", "a wizard’s apprentice who teleports"]) expect([t, isPieceWish(t)]).toEqual([t, true]);
  for (const t of ["a jungle game", "chess with ninjas instead of knights", "a race where the first king to reach the other side wins", "a big war with 3 lakes and castles", "zombie apocalypse: white has normal pieces, black has a horde of zombie pawns that infect", "my sister is 6, make something simple", "bee queens that put down bees", "normal chess but pawns can move backwards", "every piece can jump", "a board that wraps around", "a game that ends in 10 moves", "chess where every piece has a sword", "(", ""]) expect([t, isPieceWish(t)]).toEqual([t, false]);
  for (const i of GAME_IDEAS) expect([i.text, isPieceWish(i.text)]).toEqual([i.text, false]);
});
