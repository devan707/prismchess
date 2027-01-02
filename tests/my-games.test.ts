import { describe, expect, it } from "vitest";
import { myGames } from "@/lib/my-games";

const saved = (id: string, createdAt: number, sharedId?: string) => ({ id, createdAt, name: "My chess", ...(sharedId ? { sharedId } : {}) });
const shared = (id: string, at: number) => ({ id, created_at: new Date(at).toISOString(), name: "My chess" });
const ids = (list: ReturnType<typeof myGames>) => list.map((x) => `${x.shared?.id ?? "-"}/${x.saved?.id ?? "-"}`);

describe("the games on Create", () => {
  it("shows a game that's saved and shared once", () => {
    expect(ids(myGames([saved("s", 2, "g")], [shared("g", 1)]))).toEqual(["g/s"]);
  });
  it("never joins two games because of their name", () => {
    expect(ids(myGames([saved("s", 2)], [shared("g", 1)]))).toEqual(["-/s", "g/-"]);
  });
  it("loses none: a second copy, and one whose shared game is gone", () => {
    expect(ids(myGames([saved("old", 2, "g"), saved("new", 3, "g"), saved("left", 9, "gone")], [shared("g", 1)]))).toEqual(["-/left", "g/new", "-/old"]);
  });
});
