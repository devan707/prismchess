import { expect, test } from "bun:test";
import { FACING_TURN, juggernautPose } from "@/components/chess/juggernautPose";

const facing = (rows: number, cols: number, turned?: boolean) =>
  (["w", "b"] as const).map((c) => juggernautPose(rows, cols, c, turned).facing);

test("Juggernauts face the enemy, and whoever is at the bottom faces up", () => {
  expect(facing(12, 12)).toEqual(["up", "down"]);
  expect(facing(12, 12, true)).toEqual(["down", "up"]);
});

test("on a wide board they face across it", () => {
  expect(facing(8, 12)).toEqual(["right", "left"]);
  expect(facing(8, 12, true)).toEqual(["left", "right"]);
});

test("the art, whose face is at the bottom, turns to point that way", () => {
  // Clockwise, as on screen: a quarter turn takes the bottom to the left.
  expect(FACING_TURN).toEqual({ down: 0, left: 90, up: 180, right: -90 });
});
