// Server-only. Fills every chest whose week is over, also when its player isn't here, and tells them.
import { count } from "@/lib/shards";

/** Called every few minutes. The database fills them and puts one line in the bell, both or neither, so nobody hears
 *  about shards that didn't come, or twice. This adds the phone, for who turned that on. Answers with how many. */
export async function chestRound(): Promise<number> {
  const { shards } = await import("@/lib/shards.server");
  const full = await shards<{ user: string; holds: number }[]>("fill_due_chests");
  if (!full.length) return 0;
  const { sendPushToUser } = await import("@/lib/push.server");
  await Promise.all(full.map((f) => sendPushToUser(f.user, { title: "Your chest is full again", body: `${count(f.holds)} shards are ready to use.`, url: "/create", tag: "chest" })));
  return full.length;
}
