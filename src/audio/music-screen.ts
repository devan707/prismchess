/** Shared chess music belongs only to the two screens that call useMusic.
 * A retained callback must never revive it on a map, quest or story. */
export function isChessMusicScreen(path: string) {
  return /^\/play\/?$/.test(path) || /^\/multiplayer\/[^/]+\/?$/.test(path);
}