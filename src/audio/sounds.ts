/** Every sound the game knows. The file is src/assets/sfx/<name>.mp3. */
interface Spec {
  /** Loudness beside the others, 0 to 1 for a file at full volume. Moves are the softest. */
  level: number;
  /** What plays while there is no file. Null is nothing at all. */
  instead: "move" | "capture" | null;
}

export const SOUNDS = {
  // Every game
  move: { level: 0.35, instead: null },
  capture: { level: 0.55, instead: null },
  check: { level: 0.5, instead: null },
  checkmate: { level: 0.7, instead: null },
  // Online: someone sat down, or is ready for you. Soft tones, no file.
  joined: { level: 0.5, instead: null },
  ready: { level: 0.5, instead: null },
  // When a shot leaves
  "launch-arrow": { level: 0.5, instead: null },
  "launch-boulder": { level: 0.6, instead: null },
  "launch-cannon": { level: 0.7, instead: null },
  "launch-fireball": { level: 0.6, instead: null },
  "launch-ice": { level: 0.5, instead: null },
  "launch-magic": { level: 0.5, instead: null },
  "launch-dagger": { level: 0.45, instead: null },
  "launch-snowball": { level: 0.45, instead: null },
  // When it lands
  "hit-arrow": { level: 0.6, instead: "capture" },
  "hit-stone": { level: 0.75, instead: "capture" },
  "hit-fire": { level: 0.65, instead: "capture" },
  "hit-magic": { level: 0.6, instead: "capture" },
  "hit-blade": { level: 0.6, instead: "capture" },
  "hit-snowball": { level: 0.65, instead: "capture" },
  explosion: { level: 0.8, instead: "capture" },
  // Attacks with no shot
  lightning: { level: 0.75, instead: "capture" },
  chomp: { level: 0.7, instead: "capture" },
  shark: { level: 0.7, instead: "capture" },
  "fire-breath": { level: 0.7, instead: "capture" },
  "magic-burst": { level: 0.7, instead: "capture" },
  // How a captured piece leaves, under the sound of the hit
  fall: { level: 0.4, instead: null },
  shatter: { level: 0.4, instead: null },
  crumble: { level: 0.45, instead: null },
  frost: { level: 0.4, instead: null },
  burn: { level: 0.35, instead: null },
  dissolve: { level: 0.35, instead: null },
  sink: { level: 0.4, instead: null },
  // Pieces with their own move
  sparkle: { level: 0.4, instead: "move" },
  portal: { level: 0.55, instead: "move" },
  raise: { level: 0.55, instead: "move" },
  charge: { level: 0.7, instead: "move" },
  jingle: { level: 0.4, instead: "move" },
  "step-stone": { level: 0.4, instead: "move" },
  hop: { level: 0.3, instead: "move" },
  gallop: { level: 0.35, instead: "move" },
  wings: { level: 0.35, instead: "move" },
  // Rewards. Their files are quieter than the others, and in balance with each other.
  "reward-points": { level: 1.7, instead: null },
  "reward-shard": { level: 1.7, instead: null },
  "reward-open": { level: 1.7, instead: null },
  "reward-shut": { level: 1.7, instead: null },
  "reward-badge": { level: 1.7, instead: null },
  "reward-badge-next": { level: 1.7, instead: null },
  "reward-level": { level: 1.7, instead: null },
  "reward-give": { level: 1.7, instead: null },
} as const satisfies Record<string, Spec>;

export type SoundName = keyof typeof SOUNDS;
