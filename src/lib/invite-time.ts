const DAY = 24 * 60 * 60 * 1000;
/** Slow games wait a week for someone: nobody has to be there at the same time. */
export const DAILY_INVITE_MS = 7 * DAY;
/** Lobby challenges with a clock vanish within the hour when nobody joins. */
export const LOBBY_INVITE_MS = 60 * 60 * 1000;
/** A link sent to a friend waits. */
export const LINK_INVITE_MS = 7 * DAY;
