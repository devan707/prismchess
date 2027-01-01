/** A story or an embedded quest owns the soundtrack while it is on screen.
 * Shared chess music must not compete with it, even during route handoffs. */
const owners = new Set<symbol>();
const listeners = new Set<() => void>();
export const hasScore = () => owners.size > 0;
export function onScoreChange(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function claimScore() {
  const owner = Symbol();
  owners.add(owner);
  listeners.forEach((listener) => listener());
  return () => {
    if (!owners.delete(owner)) return;
    listeners.forEach((listener) => listener());
  };
}