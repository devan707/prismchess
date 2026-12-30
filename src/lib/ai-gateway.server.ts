// Server-only: never import it from client code, and never show a key to the browser.
// Where the AI's answers come from, and which model does which job.
//
// AI_THROUGH picks the way (server environment, never in the repo):
//   not set    through Lovable, with the LOVABLE_API_KEY the project already has
//   "openai"   straight from OpenAI, with OPENAI_API_KEY
//   "vercel"   the same models as through Lovable, by way of Vercel's AI Gateway, with AI_GATEWAY_API_KEY
// To go back, take AI_THROUGH away. Without the key for it, everything stays with Lovable.
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

/** What the AI is asked to do. */
export type AiJob =
  /** Making a piece or a game from a wish. */
  | "wizard"
  /** The second look at what he made. */
  | "check"
  /** One question before he draws. */
  | "question"
  /** Looking at a picture a player uploaded. */
  | "picture"
  | "coach" | "guide"
  /** An emoji, or one line about a game. */
  | "small"
  /** How a piece moves, when the rules alone can't say it. */
  | "moves"
  /** A forum post for a piece or game we feature. */
  | "news";

/** `effort`: for models that think, how much. They take no temperature. `room`: words for those thoughts, on top of the answer. */
interface Model { id: string; effort?: "none" | "low"; room?: number }
interface Way { name: string; url: string; secret: string; headers: (key: string) => Record<string, string>; models: Record<AiJob, Model>; pictures: string }

const bearer = (key: string) => ({ Authorization: `Bearer ${key}` });
const LUNA: Model = { id: "openai/gpt-6-luna", effort: "low" };
const today = (flash: string): Record<AiJob, Model> => {
  const one: Model = { id: flash };
  return { wizard: one, check: LUNA, question: LUNA, picture: one, coach: one, guide: one, small: one, moves: one, news: one };
};
const WAYS = {
  lovable: {
    name: "lovable", url: "https://ai.gateway.lovable.dev/v1", secret: "LOVABLE_API_KEY", headers: (key) => ({ "Lovable-API-Key": key }),
    models: today("google/gemini-3-flash-preview"), pictures: "openai/gpt-image-2.5-flare",
  },
  vercel: {
    name: "vercel", url: "https://ai-gateway.vercel.sh/v1", secret: "AI_GATEWAY_API_KEY", headers: bearer,
    models: today("google/gemini-3-flash"), pictures: "openai/gpt-image-2.5-flare",
  },
  openai: {
    name: "openai", url: "https://api.openai.com/v1", secret: "OPENAI_API_KEY", headers: bearer,
    models: {
      // On 43 wishes of players, the small one got five wrong and this one got one wrong.
      wizard: { id: "gpt-6.1-terra", effort: "low", room: 2_800 },
      check: { id: "gpt-6-luna", effort: "low" },
      question: { id: "gpt-6-luna", effort: "low" },
      picture: { id: "gpt-6.1-terra", effort: "low" },
      coach: { id: "gpt-6-luna", effort: "low", room: 2_000 },
      guide: { id: "gpt-6-luna", effort: "low", room: 2_000 },
      small: { id: "gpt-6-luna", effort: "none" },
      moves: { id: "gpt-6-luna", effort: "none" },
      news: { id: "gpt-6-luna", effort: "none" },
    },
    pictures: "gpt-image-2.5-flare",
  },
} satisfies Record<string, Way>;

function way(): Way {
  const asked = process.env.AI_THROUGH?.trim() ?? "";
  if (!Object.hasOwn(WAYS, asked)) return WAYS.lovable;
  const it: Way = WAYS[asked as keyof typeof WAYS];
  if (process.env[it.secret]) return it;
  console.warn(`[ai] AI_THROUGH is ${asked}, but there's no ${it.secret}. Still going through Lovable.`);
  return WAYS.lovable;
}

/** The key everything the AI does needs. Without one the game says it isn't available. */
export const aiKey = (): string | undefined => process.env[way().secret] || undefined;

/** Which model does this job, ready for generateText. `words` is the longest answer. */
export function askAi(job: AiJob, { words, temperature }: { words: number; temperature?: number }) {
  const { name, url, secret, headers, models } = way(), { id, effort, room = 0 } = models[job];
  const provider = createOpenAICompatible({
    name, baseURL: url, headers: headers(process.env[secret] ?? ""),
    // OpenAI's models that think want the limit under its newer name.
    ...(name === "openai" ? { transformRequestBody: ({ max_tokens, ...rest }: Record<string, unknown>) => ({ ...rest, max_completion_tokens: max_tokens }) } : {}),
  });
  return {
    model: provider(id),
    maxOutputTokens: words + room,
    ...(effort ? { providerOptions: { [name]: { reasoningEffort: effort } } } : temperature === undefined ? {} : { temperature }),
  };
}

/** Where pictures are drawn, and by which model. */
export function pictureAi(key: string) {
  const { name, url, headers, pictures } = way();
  return { url: `${url}/images`, headers: { ...headers(key), ...(name === "lovable" ? bearer(key) : {}) }, model: pictures };
}
