import type { SupabaseClient } from "@supabase/supabase-js";

/** Live updates only carry what the asking player may see. The first request
 *  goes out the moment a page subscribes, and the library fills in who is
 *  asking a little later, so without this the server answers a stranger and
 *  sends nothing: moves, draw offers and chat only showed after a reload. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function signLiveUpdates(client: Pick<SupabaseClient<any>, "realtime">): Promise<void> {
  try {
    await client.realtime.setAuth();
  } catch {
    /* offline: pages also ask the server now and then */
  }
}
