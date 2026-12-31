/** What the owner's try-outs answer. Players never see any of it. */
export const ASKED_BLACKSMITH = [
  "How do I get more shards? Mine are all gone.",
  "Can I take back a move when I play against the computer?",
  "I shared a game with a mistake in it. How do I change it?",
] as const;
/** Private messages from makers, and what's true about each. */
export const WROTE_GATEKEEPER = [
  { wrote: "Why can nobody see my Stone Guard?", facts: "What you hold back of theirs, and why. It shows again as soon as they save the change, or tap Check again on its page:\n- Their piece \"Stone Guard\": It moves exactly like a normal Rook. Give it one move or ability that a Rook doesn't have." },
  { wrote: "I fixed my game. Do I have to share it again?", facts: "What you hold back of theirs, and why. It shows again as soon as they save the change, or tap Check again on its page:\n- Their game \"Tiny War\": White has no King, so the game can't be played. Put a King on White's side." },
  { wrote: "What do you look for before a piece can be shared?", facts: "You hold nothing of theirs back right now." },
] as const;
