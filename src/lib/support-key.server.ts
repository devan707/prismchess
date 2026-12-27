// Server-only. The key that lets someone without an account open the answer to
// their support message, on the device they wrote from.
import { createHash, randomBytes } from "node:crypto";

/** How long a device can open an answer, counted from the message. */
export const KEY_DAYS = 90;
/** An answer stays readable at least this long, even when it came late. */
export const AFTER_ANSWER_DAYS = 30;

/** 256 random bits, so it can't be guessed. Given to the device once and never stored here. */
export const newSupportKey = () => randomBytes(32).toString("base64url");
export const hashSupportKey = (key: string) => createHash("sha256").update(key).digest("hex");
export const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
