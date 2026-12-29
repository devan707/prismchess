/** What a wish names first, without "make me a": "ninja chess game" out of "make me a ninja chess game with lakes". */
const LEAD = /^(?:(?:please|can you|could you|i want|i'd like|i would like|i need|let's|lets|to|make|create|build|design|give|set up|me|us|a|an|the|my|one|new|whole|full|custom|another)\s+)*/;
const head = (text: string) => text.trim().toLowerCase().replace(/’/g, "'").replace(LEAD, "")
  .split(/[,.:;!?]|\b(?:that|where|which|who|whose|with|without|for|in|on|from|and|but|to|instead|called)\b/)[0].trim();

/** Asked for in the piece maker, and it's plainly a whole game. When it isn't plain, it's a piece. */
export const isGameWish = (text: string) => {
  const it = head(text);
  return /\b(?:games?|variants?|chess)$/.test(it) && !/^(?:once|twice|\w+ times?)\b|\b(?:per|a|an|every|each|this|the|whole) games?$/.test(it);
};

/** Asked for on Create, and it's plainly one piece: "a piece with wings", "a dragon that burns a line". */
export const isPieceWish = (text: string) => {
  const it = head(text), t = text.trim().toLowerCase().replace(/’/g, "'");
  if (/\b(?:games?|variants?|chess|boards?|race|war|battle|fight|match|map|world|level|puzzle|story|sides?|teams?|army|armies)$/.test(it)) return false;
  if (/(?:^|\s)piece$/.test(it)) return !/\b(?:every|each|any|all|no|per)\b/.test(it);
  // One thing, and then what it does.
  return new RegExp(`\\b(?:a|an|one)\\s+${it.replace(/[^\w\s'-]/g, ".")}\\s+(?:that|who|which)\\b`).test(t) && !!it && it.split(/\s+/).length <= 4;
};

const KEY = "wizard:words:";
/** What they said on the other page comes along. */
export const carryWords = (to: "piece" | "game", text: string) => { try { sessionStorage.setItem(KEY + to, text); } catch { /* private mode */ } };
export const wordsFor = (to: "piece" | "game") => { try { return sessionStorage.getItem(KEY + to) ?? ""; } catch { return ""; } };
export const dropWords = (to: "piece" | "game") => { try { sessionStorage.removeItem(KEY + to); } catch { /* private mode */ } };
