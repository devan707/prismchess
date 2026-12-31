import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Throws for everybody who isn't an admin. */
export async function onlyAdmins(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId).eq("role", "admin").limit(1);
  if (!data?.length) throw new Error("Admin only");
}
/** For a server function that only admins may call. */
export const adminOnly = createMiddleware({ type: "function" }).middleware([requireSupabaseAuth]).server(async ({ next, context }) => {
  await onlyAdmins(context);
  return next();
});
