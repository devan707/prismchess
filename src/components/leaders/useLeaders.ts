import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { BoardId } from "@/lib/leaders";
import { getLeaders } from "@/lib/leaders.functions";

/** All the boards that show, or `only` one of them. */
export function useLeaders(only?: BoardId, most?: number) {
  const read = useServerFn(getLeaders);
  return useQuery({ queryKey: ["leaders", only ?? "all", most ?? 25], queryFn: () => read({ data: { only, most } }), staleTime: 60_000 });
}
