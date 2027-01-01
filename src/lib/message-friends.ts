type NamedPlayer = { username: string; display_name: string | null };

/** Accepted friends, easy to scan and find by either name they go by. */
export function messageFriends<T extends { status: string; other: NamedPlayer }>(rows: readonly T[], query: string): T[] {
  const wanted = query.trim().toLowerCase();
  return rows
    .filter((row) => row.status === "accepted")
    .filter((row) => !wanted || `${row.other.display_name ?? row.other.username} ${row.other.username}`.toLowerCase().includes(wanted))
    .slice()
    .sort((a, b) => (a.other.display_name ?? a.other.username).localeCompare(b.other.display_name ?? b.other.username));
}
