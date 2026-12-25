import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const IdSchema = z
  .string()
  .regex(/^[\w:-]{1,60}$/)
  .nullable();
const LookPrefsSchema = z.object({
  set: IdSchema,
  board: IdSchema,
});

/** The set and board this player chose for their own screen, or null. */
export const getMyLookPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("get_my_profile");
    if (error) throw new Error(error.message);
    const saved = (data as { look_prefs?: unknown } | null)?.look_prefs;
    const parsed = LookPrefsSchema.safeParse(saved);
    return parsed.success ? parsed.data : null;
  });

export const saveMyLookPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => LookPrefsSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({ look_prefs: data } as never)
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
