// Server-only. Every failure the server writes to its log is also counted, so the daily check can tell
// the admins. Before this, a feature could fail for months and only the log knew.
import { problemName } from "@/lib/problems";

export const PROBLEM = "problem:";

/** Counted under its name in the limits table, which already keeps a name with a number for two days. */
async function count(name: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.rpc("take_rate_limit", { _key: PROBLEM + name, _max: 1, _seconds: 172_800 });
}

function noted(args: unknown[]): void {
  const name = problemName(args);
  if (!name || !process.env.LOVABLE_API_KEY) return;
  const work = count(name).catch(() => { /* the log has it */ });
  void import("@tanstack/react-start/server").then(({ getRequest }) => {
    (getRequest() as Request & { waitUntil?: (work: Promise<unknown>) => void }).waitUntil?.(work);
  }).catch(() => { /* not in a request */ });
}

const mark = Symbol.for("prism.watch");
const g = globalThis as unknown as Record<symbol, boolean>;
if (!g[mark]) {
  g[mark] = true;
  for (const how of ["warn", "error"] as const) {
    const write = console[how].bind(console);
    console[how] = (...args: unknown[]) => { write(...args); noted(args); };
  }
}
