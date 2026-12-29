// Server-only. Looks at a picture a player uploaded before anyone else sees it.
import { failed, readAnswer, RULES, secondQuestion, settleTwo, type Verdict } from "./picture-verdict";

const DAY = 86_400;
const WAIT_MS = 15_000;
type Type = "image/png" | "image/jpeg";
type Ask = (key: string, question: string, bytes: Uint8Array, type: Type) => Promise<{ text: string; finishReason: string }>;

const askModel: Ask = async (key, question, bytes, type) => {
  const { generateText } = await import("ai");
  const { createLovableAiGatewayProvider } = await import("./ai-gateway.server");
  return generateText({
    model: createLovableAiGatewayProvider(key)("google/gemini-3-flash-preview"),
    system: RULES,
    messages: [{ role: "user", content: [{ type: "text", text: question }, { type: "image", image: bytes, mediaType: type }] }],
    temperature: 0,
    // It thinks before it answers, and that counts too. With too little room a hard picture gets no answer.
    maxOutputTokens: 2500,
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(WAIT_MS),
  });
};

/** Never throws. When the check can't run, the answer is "failed" and says why, so it can be tried
 *  again. Anything but a clear yes gets a second look straight away, so a person only sees what's
 *  still unclear after that. Only the picture itself is sent: no name, no account, no address. */
export async function checkPicture(bytes: Uint8Array, type: Type, ask: Ask = askModel): Promise<Verdict> {
  const first = await look("Check this picture.", bytes, type, ask);
  if (first.answer === "fine" || first.answer === "failed") return first;
  return settleTwo(first, await look(secondQuestion(first), bytes, type, ask));
}

async function look(question: string, bytes: Uint8Array, type: Type, ask: Ask): Promise<Verdict> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) return failed("the check isn't set up here");
  try {
    // All players together, in a day, and each look counts. Its own count, apart from the AI helpers.
    const { limitFor, withinLimit } = await import("./rate-limit.server");
    const most = await limitFor("picture_check", DAY);
    if (!most || !(await withinLimit("picture-check", most, DAY))) return failed("too many pictures today");
    const { text, finishReason } = await ask(key, question, bytes, type);
    if (finishReason === "length") return failed("it ran out of room before it answered");
    if (finishReason !== "stop") return failed("no answer came back");
    return readAnswer(text);
  } catch (e) {
    const { name, message, statusCode } = e as Error & { statusCode?: number };
    console.warn("[pictures] automatic check failed:", message);
    if (/timeout|abort/i.test(`${name} ${message}`)) return failed("it took too long");
    if (statusCode === 402) return failed("the AI credit ran out");
    if (statusCode === 429) return failed("the AI was too busy");
    return failed("the AI couldn't be reached");
  }
}
