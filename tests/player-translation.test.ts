import { expect, test } from "bun:test";
import { playerWords, readTranslation, translationInput } from "../src/lib/player-translation";
import { translateForStaff } from "../src/lib/player-translation.server";
import { asking } from "../src/game/wizard-talk";
import { makeGame, makePiece } from "../src/lib/wizard-make";
import { alike, lookedOver, truthful } from "../src/game/wish-check";

const id = "00000000-0000-4000-8000-000000000001";
const input = { kind: "request" as const, id };
const russian = "Создай фигуру, которая ходит как королева.";
function setup(options: { role?: string; roleError?: boolean; missing?: boolean; rowError?: boolean; allowed?: boolean; limitError?: boolean; result?: unknown; providerError?: boolean } = {}) {
  const reads: string[] = [], limits: string[] = [], prompts: any[] = [];
  const ctx = { userId: "staff", supabase: { from(table: string) {
    reads.push(table);
    const value = table === "user_roles"
      ? { data: [{ role: options.role ?? "admin" }], error: options.roleError ? {} : null }
      : { data: options.missing ? null : { request_text: `Please help\nAsked the Wizard for: ${russian}\nHe can't do yet: push`, message: "Hola, no puedo jugar.", reason: "Это спам.", details: { wish: russian } }, error: options.rowError ? {} : null };
    const query = { select: (_: string) => query, eq: (_: string, __: string) => query, maybeSingle: async () => value, then: (resolve: (v: unknown) => unknown) => Promise.resolve(value).then(resolve) };
    return query;
  } } };
  const deps = {
    withinLimit: async (key: string) => { limits.push(key); if (options.limitError) throw new Error("Limit storage unavailable"); return options.allowed !== false; },
    ask: async (system: string, prompt: string) => {
      prompts.push({ system, ...JSON.parse(prompt) });
      if (options.providerError) throw new Error("Provider detail that should stay private");
      return options.result ?? { text: "Create a piece that moves like a queen.", language: "Russian" };
    },
  };
  return { ctx, deps, reads, limits, prompts };
}

test("only staff can translate, even when they know a message ID", async () => {
  for (const options of [{ role: "player" }, { roleError: true }]) {
    const s = setup(options);
    await expect(translateForStaff(s.ctx, input, s.deps)).rejects.toThrow("Forbidden");
    expect(s.reads).toEqual(["user_roles"]);
    expect(s.limits).toEqual([]);
    expect(s.prompts).toEqual([]);
  }
});
test("moderators read an existing row without writing or sending anything", async () => {
  const s = setup({ role: "moderator" });
  expect(await translateForStaff(s.ctx, input, s.deps)).toEqual({ text: "Create a piece that moves like a queen.", language: "Russian" });
  expect(s.reads).toEqual(["user_roles", "piece_ability_requests"]);
  expect(s.limits).toEqual(["staff-translation:staff", "staff-translation:all"]);
  expect(s.prompts[0]).toMatchObject({ playerWords: russian, maxCharacters: 6000 });
  expect(s.prompts[0].draft).toBeUndefined();
});
test("support and report translations read their own tables", async () => {
  for (const [kind, table] of [["support", "support_messages"], ["report", "reports"]] as const) {
    const s = setup();
    await translateForStaff(s.ctx, { kind, id }, s.deps);
    expect(s.reads).toEqual(["user_roles", table]);
  }
});
test("missing or inaccessible rows never call the provider", async () => {
  for (const options of [{ missing: true }, { rowError: true }]) {
    const s = setup(options);
    await expect(translateForStaff(s.ctx, input, s.deps)).rejects.toThrow("no longer available");
    expect(s.prompts).toEqual([]);
  }
});
test("rate limits and rate-limit outages fail closed before AI", async () => {
  for (const options of [{ allowed: false }, { limitError: true }]) {
    const s = setup(options);
    await expect(translateForStaff(s.ctx, input, s.deps)).rejects.toThrow();
    expect(s.prompts).toEqual([]);
  }
});
test("reply translation uses the actual wish as its language sample and respects the send limit", async () => {
  const s = setup({ result: { text: "Спасибо за идею.", language: "Russian" } });
  const draft = "Thank you for the idea.";
  expect(await translateForStaff(s.ctx, { ...input, draft }, s.deps)).toEqual({ text: "Спасибо за идею.", language: "Russian" });
  expect(s.prompts[0]).toMatchObject({ draft, playerWords: russian, maxCharacters: 1000 });
  const support = setup();
  await translateForStaff(support.ctx, { kind: "support", id, draft }, support.deps);
  expect(support.prompts[0].maxCharacters).toBe(2000);
});
test("English request labels don't override the player's language", () => {
  expect(playerWords(`Help\nAsked the Wizard for: ${russian}\nHe can't do yet: teleport`)).toBe(russian);
  expect(playerWords("Can you help?", { wish: "¿Cómo cambio mi pieza?" })).toBe("¿Cómo cambio mi pieza?");
  expect(playerWords("مرحبا، لا أستطيع اللعب")).toBe("مرحبا، لا أستطيع اللعب");
});
test("bad input and unreadable or oversized replies cannot become a sendable translation", async () => {
  expect(translationInput.safeParse({ ...input, id: "not-an-id" }).success).toBe(false);
  expect(translationInput.safeParse({ ...input, draft: " " }).success).toBe(false);
  expect(translationInput.safeParse({ ...input, draft: "x".repeat(1001) }).success).toBe(false);
  expect(translationInput.safeParse({ kind: "report", id, draft: "hello" }).success).toBe(false);
  for (const raw of [null, {}, { text: "", language: "Russian" }, { text: "x".repeat(1001), language: "Russian" }, { text: "Hello", language: "Unknown" }]) {
    expect(() => readTranslation(raw, 1000, true)).toThrow();
  }
  const s = setup({ providerError: true });
  await expect(translateForStaff(s.ctx, input, s.deps)).rejects.toThrow("Translation is unavailable right now");
});
test("non-English Wizard answers pass through both makers without adding a translation call", async () => {
  for (const text of ["Что ты умеешь?", "¿Qué puedes crear?", "何ができますか？"]) {
    let calls = 0;
    const say = "Я могу помочь создать шахматную фигуру.";
    const ask = async () => { calls++; return { say }; };
    expect((await makePiece({ text }, ask, null))?.made).toEqual({ spell: null, say });
    expect((await makeGame({ text }, ask, null))?.made).toEqual({ answer: null, say });
    expect(calls).toBe(2);
  }
  expect(asking("何ができますか？")).toBe(true);
});
test("reviewing non-Latin wishes doesn't treat every wish as the same empty string", async () => {
  expect(alike("прыгает", "летает")).toBe(false);
  expect(alike("凍結", "瞬間移動")).toBe(false);
  expect(alike("يمكنها القفز", "القفز")).toBe(true);
  expect(alike("café", "cafe\u0301")).toBe(true);
  expect(alike("...", "anything")).toBe(false);
  expect(truthful("Она летает. Она прыгает.", ["Она летает"])).toBe("Она прыгает.");
  expect(await lookedOver({ missing: "летает" }, {
    look: async () => [{ wish: "прыгает", now: "" }], again: async () => null,
  })).toEqual({ missing: "летает, прыгает" });
});
