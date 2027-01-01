/** Questions in the feed that start a forum post. Add new ones at the end: a link keeps its number. */
export const QUESTIONS: readonly string[] = [
  "Which chess piece would you change, and how?",
  "What's the strangest chess piece you ever thought of?",
  "Which game on Prism Chess should more people try?",
  "What makes a chess variant fun for you?",
  "What rule would you add to normal chess?",
  "What's the best move you ever played here?",
  "Which game here is the hardest to win?",
  "What are you making right now?",
  "If your favorite movie were a chess game, what would its pieces do?",
  "Big board or small board, and why?",
  "Which piece here is too strong?",
  "How did you get into chess?",
  "What should we build next?",
];
/** Another one each day, the same for everyone. */
export const questionOf = (now = Date.now()) => Math.floor(now / 86_400_000) % QUESTIONS.length;
