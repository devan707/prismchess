// Server-only. The pair of keys that notifications are signed with.
import { createECDH, createHmac } from "node:crypto";

export interface PushKeys { publicKey: string; privateKey: string }

/** Made from a secret the server always has, so there's nothing to set up or to forget.
 *  If that secret ever changes, each device gets the new key on its next visit. */
export function pushKeysFrom(secret: string): PushKeys {
  const pair = createECDH("prime256v1");
  // Nearly every 32 bytes are a valid key. The rare ones that aren't throw, and the next ones do.
  for (let i = 0; ; i++) {
    const bytes = createHmac("sha256", secret).update(`push-key:${i}`).digest();
    try {
      pair.setPrivateKey(bytes);
      return { publicKey: pair.getPublicKey("base64url"), privateKey: bytes.toString("base64url") };
    } catch (e) {
      if (i >= 3) throw e;
    }
  }
}

let keys: PushKeys | undefined;
export function pushKeys(): PushKeys {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  return (keys ??= pushKeysFrom(secret));
}
