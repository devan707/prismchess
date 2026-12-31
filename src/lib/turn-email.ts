/** What the emails about a slow game say, and what they're called while they wait. */

/** Long enough that someone who is in the game sees the move there first. */
export const TURN_WAIT_MS = 10 * 60_000;
/** One more, a day before their 3 days are over. */
export const LAST_DAY_MS = 48 * 60 * 60_000;

/** `ply` is how many moves had been played when it became their turn. */
export const turnKey = (matchId: string, ply: number, last = false) => `turn-${matchId}-${ply}${last ? "-last" : ""}`;

/** The ones this move answers. A two-step king moves twice in one turn, so a little further back too. */
export const answeredKeys = (matchId: string, ply: number) =>
  [ply, ply - 1, ply - 2].filter((p) => p >= 0).flatMap((p) => [turnKey(matchId, p), turnKey(matchId, p, true)]);

interface About { game: string; opponent: string; url: string }
export const turnMail = ({ game, opponent, url }: About) => ({
  subject: `Your move in ${game}`,
  text: `${opponent} played. It's your move in "${game}", and you have 3 days.\n\nMake your move: ${url}`,
});
export const startMail = ({ game, opponent, url }: About, yourMove: boolean) => ({
  subject: `${opponent} joined your game of ${game}`,
  text: `${opponent} joined your game of "${game}".${yourMove ? " You go first, and you have 3 days." : " They go first."}\n\nOpen the board: ${url}`,
});
export const lastDayMail = ({ game, opponent, url }: About) => ({
  subject: `One day left for your move in ${game}`,
  text: `${opponent} is waiting for your move in "${game}". You have one day left.\n\nMake your move: ${url}`,
});
export const overMail = ({ game, opponent, url }: About) => ({
  subject: `Your game of ${game} is over`,
  text: `${opponent} played the last move in "${game}".\n\nSee how it ended: ${url}`,
});
export const challengeMail = ({ game, opponent, url }: About) => ({
  subject: `${opponent} wants to play you at ${game}`,
  text: `${opponent} played your game "${game}" and wants to play you at it. You get 3 days for each move.\n\nTake the challenge: ${url}\n\nIn a day it opens to everyone.`,
});
