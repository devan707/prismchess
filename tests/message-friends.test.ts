import { expect, test } from "bun:test";
import { messageFriends } from "../src/lib/message-friends";

const rows = [
  { id: "pending", status: "pending", other: { username: "pendingpal", display_name: "Pending Pal" } },
  { id: "zoe", status: "accepted", other: { username: "zoe_plays", display_name: "Zoe" } },
  { id: "alex", status: "accepted", other: { username: "alex_makes", display_name: null } },
];

test("the new-message picker lists accepted friends alphabetically", () => {
  expect(messageFriends(rows, "").map((row) => row.id)).toEqual(["alex", "zoe"]);
});

test("friend search matches display names and usernames, ignoring case and spaces", () => {
  expect(messageFriends(rows, "  ZOE ").map((row) => row.id)).toEqual(["zoe"]);
  expect(messageFriends(rows, "ALEX_MAKES").map((row) => row.id)).toEqual(["alex"]);
  expect(messageFriends(rows, "nobody")).toEqual([]);
});
