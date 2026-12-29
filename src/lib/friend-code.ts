/** The start of a player's own number. It goes in links they share, so a name never does. */
export const codeOf = (userId: string) => userId.replace(/-/g, "").slice(0, 12);
