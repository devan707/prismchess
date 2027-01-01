/** UTC: January 1–14. The first drawing and the first saved cover are separate. */
export const COVER_OFFER_END = "2027-01-15T00:00:00Z";
export const COVER_OFFER_LINE = "Your first cover is free through January 14. Upload a picture or let the Wizard draw it.";
export function firstCoverFree(firstCoverAt: string | null, now = Date.now()): boolean {
  return !firstCoverAt && now >= Date.parse("2027-01-01T00:00:00Z") && now < Date.parse(COVER_OFFER_END);
}