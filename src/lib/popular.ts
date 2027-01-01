/** With fewer than this many there's nothing to rank, so Popular isn't shown. */
export const LEAST_POPULAR = 3;

/** The rows in the order of these ids. What's gone since is left out. */
export const inOrder = <T extends { id: string }>(rows: T[], ids: string[]): T[] => {
  const by = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => by.get(id) ?? []);
};
