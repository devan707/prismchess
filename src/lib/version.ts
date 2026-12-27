/** What players see at the bottom of More and on About. A release changes this
 *  one line. A small fix changes only the date. */
export const RELEASE = { number: "1.2.2", updated: "Dec 26" };

export const releaseLine = ({ number, updated } = RELEASE) => `Version ${number}, updated ${updated}`;
