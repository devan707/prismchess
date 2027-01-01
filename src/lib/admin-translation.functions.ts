import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { translationInput } from "@/lib/player-translation";

export const adminTranslateMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => translationInput.parse(input))
  .handler(async ({ data, context }) => {
    const [{ translateForStaff }, { askAi, HE }, { withinLimit }] = await Promise.all([
      import("@/lib/player-translation.server"), import("@/lib/ask-ai.server"), import("@/lib/rate-limit.server"),
    ]);
    return translateForStaff(context, data, {
      withinLimit,
      ask: (system, prompt) => askAi(HE, system, prompt, 8192, AbortSignal.timeout(30_000), 0),
    });
  });
