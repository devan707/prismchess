/** A countdown has to say the same on both phones, and a phone's clock can be off by minutes.
 *  So every answer about a game brings the server's time along, and this keeps the difference. */
let ahead = 0;
let best = Infinity;

/** `sent` is when we asked, by this device's clock. The quickest answer is the closest one. */
export function heardServerTime(server: number, sent: number, now = Date.now()): void {
  const took = now - sent;
  if (took < 0 || took > best) return;
  best = took;
  ahead = server + took / 2 - now;
}

export const serverNow = () => Date.now() + ahead;
