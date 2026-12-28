// VAPID public key — safe to ship to the browser. The matching private key
// lives in server-only secrets and is never exposed.
// Test copy only: a key of its own, so nothing here can reach a real player's device.
export const VAPID_PUBLIC_KEY =
  "BCb2eyUZKJhowC6JiVcZLCKu7ezHiSzDNaNfgGLEyyFH7OY4as5OV002ENAIOGkWt4YAYchZsMeK8U267GAx0L4";

export const VAPID_SUBJECT = "mailto:notifications@prismchess.app";
