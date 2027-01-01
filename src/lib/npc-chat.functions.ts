import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminOnly } from "@/lib/admin-only";
import { CHAT_MOST, type NpcTalkPage } from "@/lib/npc-chat";

const key = z.enum(["blacksmith", "jester", "gatekeeper"]), about = z.string().uuid().optional();

/** My conversation with one of them, or only what was said about one draft. */
export const readNpcTalk = createServerFn({ method: "GET" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key, about }).parse(i))
  .handler(async ({ data, context }): Promise<NpcTalkPage> => (await import("@/lib/npc-chat.server")).readTalk(data.key, context.userId, data.about));

/** I say something and it answers. Null answers what I said last, after something went wrong. */
export const talkToNpc = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key, about, text: z.string().trim().min(1).max(CHAT_MOST).nullable() }).parse(i))
  .handler(async ({ data, context }): Promise<NpcTalkPage> => {
    const chat = await import("@/lib/npc-chat.server");
    try {
      await chat.talkWith(data.key, context.userId, data.text, data.about);
    } catch (e) {
      const { GatewayError } = await import("@lovable.dev/ai-gateway");
      if (!(e instanceof GatewayError)) throw e;
      console.warn("[npc chat] AI:", e.code, e.message);
      throw new Error("No answer came. What you said is kept, so you can try again.");
    }
    return chat.readTalk(data.key, context.userId, data.about);
  });

export const clearNpcTalk = createServerFn({ method: "POST" })
  .middleware([adminOnly])
  .inputValidator((i: unknown) => z.object({ key }).parse(i))
  .handler(async ({ data, context }) => {
    await (await import("@/lib/npc-chat.server")).forgetTalk(data.key, context.userId);
    return { ok: true };
  });
