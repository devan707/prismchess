import { createServerFn } from "@tanstack/react-start";
import { generateText } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { AI_RESTING, AI_UNAVAILABLE, claimAiCall } from "@/lib/ai-budget.server";

const SlideSchema = z.object({
  title: z.string().min(1).max(80),
  body: z.string().max(800).optional(),
  bullets: z.array(z.string().max(200)).max(8).optional(),
  pieceId: z.string().max(40).nullish().transform((v) => v || undefined),
});

const TutorialSchema = z.object({
  slides: z.array(SlideSchema).min(3).max(12),
});

const DescriptionInput = z.object({
  name: z.string().min(1).max(80),
  pieceLegend: z.string().max(2000),
  rows: z.number().int().min(3).max(20),
  cols: z.number().int().min(3).max(20),
});

const TutorialInput = z.object({
  name: z.string().min(1).max(80),
  description: z.string().max(2000),
  pieceLegend: z.string().max(2000),
  rows: z.number().int().min(3).max(20),
  cols: z.number().int().min(3).max(20),
  customPieces: z
    .array(z.object({
      id: z.string().max(60),
      name: z.string().max(80),
      description: z.string().max(2000).optional(),
      /** How it moves, worked out from the piece. */
      moves: z.string().max(2000).optional(),
    }))
    .max(20)
    .default([]),
  /** The game's rules, worked out from the board. */
  rules: z.array(z.string().max(400)).max(12).default([]),
});

function stripFences(s: string): string {
  return s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
}

function extractJson(text: string): unknown | null {
  const cleaned = stripFences(text.trim());
  const start = cleaned.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === "\\") { esc = true; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(cleaned.slice(start, i + 1)); } catch { return null; }
      }
    }
  }
  return null;
}

export const suggestGameDescription = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => DescriptionInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) return { ok: false as const, error: AI_UNAVAILABLE };
    if (!(await claimAiCall())) return { ok: false as const, error: AI_RESTING };
    try {
      const gateway = createLovableAiGatewayProvider(key);
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        system:
          "You write short, punchy descriptions for chess variants (1–2 sentences, ≤220 chars). No markdown, no quotes around the result.",
        prompt: `Game name: ${data.name}\nBoard: ${data.rows}×${data.cols}\nPieces: ${data.pieceLegend}\n\nWrite a friendly description that hints at the variant's flavor without listing every rule.`,
        maxOutputTokens: 200,
      });
      const description = text.trim().replace(/^["'`]+|["'`]+$/g, "").slice(0, 240);
      return { ok: true as const, description };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/402/.test(msg)) return { ok: false as const, error: AI_UNAVAILABLE };
      if (/429/.test(msg)) return { ok: false as const, error: "AI rate limit hit — try again in a moment." };
      return { ok: false as const, error: "Couldn't generate a description right now." };
    }
  });

export const generateGameTutorial = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => TutorialInput.parse(input))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) return { ok: false as const, error: AI_UNAVAILABLE };
    if (!(await claimAiCall())) return { ok: false as const, error: AI_RESTING };

    const customList = data.customPieces.length
      ? data.customPieces
          .map((p) => `- id "${p.id}", ${p.name}. Moves: ${p.moves || "see the author's words"} Author's words: ${p.description || "(none)"}`)
          .join("\n")
      : "(none — all standard chess pieces)";

    const system = `You design first-time-player tutorials for a chess-variant app called Prism Chess.
Output ONLY a single JSON object — no markdown, no commentary — matching this exact shape:
{
  "slides": [
    { "title": "string", "body": "string (optional)", "bullets": ["string", ...] (optional), "pieceId": "string (optional, the id of a special piece, copied exactly, if the slide is about one)" }
  ]
}

Rules:
- Slide 1: a welcome to the named variant, from the author's description.
- Then a slide "The board" about the starting position.
- Then ONE slide for each special piece, titled with its name, with its id in "pieceId". The app shows how it moves above your words, so don't repeat that. Say in 1 or 2 sentences what it is good at and what to watch out for, and only what follows from the moves given.
- Then a final slide "Tips for new players" with 3 or 4 bullets.
- The app adds its own page with the rules. Never state a rule that isn't in the facts below, and never guess one.
- Plain, short sentences for someone who only knows normal chess. No em dashes, no exclamation marks, no markdown.
- Keep each "body" under 400 characters and titles short.`;

    const prompt = `Variant name: ${data.name}
Board: ${data.rows}×${data.cols}
Author's description: ${data.description || "(none provided)"}

Pieces used in this variant (legend):
${data.pieceLegend}

Special pieces in this game:
${customList}

Rules of this game:
${data.rules.map((r) => `- ${r}`).join("\n") || "- As in normal chess."}

Write the tutorial JSON now.`;

    try {
      const gateway = createLovableAiGatewayProvider(key);
      const { text } = await generateText({
        model: gateway("google/gemini-3-flash-preview"),
        system,
        prompt,
        maxOutputTokens: 2200,
      });
      const parsed = extractJson(text);
      if (!parsed) return { ok: false as const, error: "AI returned unparseable tutorial." };
      const validated = TutorialSchema.safeParse(parsed);
      if (!validated.success) return { ok: false as const, error: "AI tutorial failed validation." };
      return { ok: true as const, slides: validated.data.slides };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/402/.test(msg)) return { ok: false as const, error: AI_UNAVAILABLE };
      if (/429/.test(msg)) return { ok: false as const, error: "AI rate limit hit — try again in a moment." };
      return { ok: false as const, error: "Couldn't generate a tutorial right now." };
    }
  });
