// Server-only. One question to the AI, answered with one JSON object. Who answers is decided here.
import { generateText } from "ai";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

/** The one who makes things, and the small one that thinks a little and looks over what he made. A look
 *  costs a twentieth of a cent at most. */
export const HE = "google/gemini-3-flash-preview", LOOKS = "openai/gpt-6-luna";

export async function askAi(model: string, system: string, prompt: string, most: number, until: AbortSignal, temperature = 0.3): Promise<unknown> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("The AI isn't set up.");
  const { text } = await generateText({
    model: createLovableAiGatewayProvider(key)(model),
    system, prompt, maxOutputTokens: most,
    // The ones that think take no temperature.
    ...(model.startsWith("openai/") ? { providerOptions: { lovable: { reasoningEffort: "low" } } } : { temperature }),
    // Nobody waits long for a second try.
    maxRetries: 0, abortSignal: until,
  });
  return JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
}
