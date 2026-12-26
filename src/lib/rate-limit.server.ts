// Server-only. Limits for forms that work without signing in.
import { getRequestHeader } from "@tanstack/react-start/server";
import { createHash } from "node:crypto";

/** Tells visitors apart by a one-way hash, so no address is stored. */
export function visitorMark(): string {
  const address = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return createHash("sha256").update(`${salt}:${address}`).digest("hex").slice(0, 32);
}

/** True while `name` is within `max` uses per `seconds`, counted per visitor. */
export const withinVisitorLimit = (name: string, max: number, seconds: number): Promise<boolean> =>
  withinLimit(`${name}:${visitorMark()}`, max, seconds);

export async function withinLimit(key: string, max: number, seconds: number): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("take_rate_limit", { _key: key, _max: max, _seconds: seconds });
  if (error) throw new Error(error.message);
  return data === true;
}

/** The most uses the limits table allows, or null when it doesn't say. */
export async function limitFor(what: string, seconds: number): Promise<number | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("use_limits" as never).select("most").eq("what", what).eq("seconds", seconds).maybeSingle();
  return (data as { most: number } | null)?.most ?? null;
}
