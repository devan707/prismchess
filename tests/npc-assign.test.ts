import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { onlyAdmins } from "../src/lib/admin-only";
import { BUG_FIXED, BUG_PASSED, sortBug } from "../src/lib/bug-sort";
import {
  askedPlainly,
  claimsBugFixed,
  hasAssignOutcome,
  keepBugHonest,
  packAssignOutcome,
  personLine,
  readAssignOutcome,
  spokenFacts,
  staffDraft,
  tooUnclear,
} from "../src/lib/npc-assign";

test("the staff read what the player asked and what the Blacksmith will answer", () => {
  const draft = staffDraft("The rook vanished after I moved it.", BUG_PASSED);
  expect(draft.asked).toContain("rook vanished");
  expect(draft.answer).toBe(BUG_PASSED);
  expect(askedPlainly("help")).toContain("hard to tell");
  expect(tooUnclear("help")).toBe(true);
  expect(personLine(true)).toBe(BUG_PASSED);
});

test("a bug draft does not say fixed when it is not", () => {
  const sorted = sortBug({
    text: "The rook vanished after I moved it.",
    details: null,
    open: [],
  });
  expect(sorted.say).toBe(BUG_PASSED);
  expect(sorted.say.toLowerCase()).not.toContain("fixed");
  expect(claimsBugFixed(BUG_FIXED)).toBe(true);
  expect(keepBugHonest(BUG_FIXED, false)).toBe(BUG_PASSED);
  expect(keepBugHonest(BUG_FIXED, false).toLowerCase()).not.toContain("fixed");
  expect(keepBugHonest("This is fixed. Thank you for telling us.", false)).toBe(BUG_PASSED);
  expect(keepBugHonest("The bug is now fixed.", false)).toBe(BUG_PASSED);
  expect(keepBugHonest("I cannot confirm this is fixed.", false)).toBe("I cannot confirm this is fixed.");
  expect(claimsBugFixed("The bug is now fixed.")).toBe(true);
  expect(claimsBugFixed("I cannot confirm this is fixed.")).toBe(false);
  expect(claimsBugFixed("I cannot confirm this is fixed. It is fixed now.")).toBe(true);
  expect(claimsBugFixed("This is fixed. We couldn't reproduce it before, so it's fixed.")).toBe(true);
  expect(keepBugHonest("I cannot confirm this is fixed. It is fixed now.", false)).toBe(BUG_PASSED);
  expect(keepBugHonest("This is fixed. We couldn't reproduce it before, so it's fixed.", false)).toBe(
    BUG_PASSED,
  );
  expect(keepBugHonest(BUG_PASSED, false)).toBe(BUG_PASSED);
  expect(keepBugHonest(BUG_FIXED, true)).toBe(BUG_FIXED);
});

test("a new draft records an explicit no-outcome state", () => {
  const packed = packAssignOutcome("The rook can jump.", null);
  expect(hasAssignOutcome(packed)).toBe(true);
  expect(readAssignOutcome(packed)).toBeNull();
  expect(spokenFacts(packed)).toBe("The rook can jump.");
  expect(hasAssignOutcome("The rook can jump.")).toBe(false);
});

test("a player cannot assign: only an admin gets through", async () => {
  const roles = (rows: unknown[]) => {
    const q: any = { from: () => q, select: () => q, eq: () => q, limit: async () => ({ data: rows }) };
    return q;
  };
  await expect(onlyAdmins({ supabase: roles([]), userId: "player" })).rejects.toThrow("Admin only");
  await onlyAdmins({ supabase: roles([{ role: "admin" }]), userId: "staff" });
  const file = readFileSync("src/lib/npcs.functions.ts", "utf8");
  expect(file).toContain("export const assignNpcReply");
  expect(file).toContain("export const sendNpcReply");
  const assign = file.slice(file.indexOf("export const assignNpcReply"), file.indexOf("export const sendNpcReply"));
  const send = file.slice(file.indexOf("export const sendNpcReply"), file.indexOf("export const askPerson"));
  expect(assign).toContain("onlyAdmins");
  expect(send).toContain("onlyAdmins");
  expect(assign).not.toContain("deliverNpc");
});

test("assign and send run against a stand-in database", () => {
  const ran = Bun.spawnSync(["bun", "test", "./tests/fixtures/npc-assign-server.ts"], {
    env: { ...process.env, PATH: `${process.env.HOME}/.bun/bin:${process.env.PATH}` },
  });
  const said = `${ran.stdout.toString()}\n${ran.stderr.toString()}`;
  if (ran.exitCode !== 0) console.error(said);
  expect(said).toContain("17 pass");
  expect(ran.exitCode, said).toBe(0);
}, 60_000);

test("the reports screens keep the typed reply and add Assign", () => {
  const ticket = readFileSync("src/components/admin/SupportTicket.tsx", "utf8");
  const reports = readFileSync("src/routes/_authenticated/admin.reports.tsx", "utf8");
  const ui = readFileSync("src/components/admin/AssignNpc.tsx", "utf8");
  expect(ticket).toContain("AssignNpc");
  expect(ticket).toContain("Send answer");
  expect(ticket).toContain("Already done");
  expect(reports).toContain("AssignNpc");
  expect(reports).toContain("Send reply");
  expect(reports).toContain("Approve");
  expect(reports).toContain("Decline");
  expect(ui).toContain("Assign to an NPC");
  expect(ui).toContain("Send");
  expect(ui).toContain("Nothing is sent until you tap Send.");
  expect(ui).toContain("got.options");
  expect(ui).toContain("Send will also give these choices:");
  expect(ui).toContain("Assign keeps those words.");
  expect(ui).toContain("already recorded");
  expect(ticket).toContain("can't be assigned to an NPC");
  expect(ticket).toContain("You can still type a reply.");
  expect(ticket).toContain("Send answer");
});
