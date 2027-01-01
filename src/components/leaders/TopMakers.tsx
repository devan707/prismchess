import { Section } from "@/components/home/Section";
import { Plays } from "./LeaderList";
import { useLeaders } from "./useLeaders";

/** The first few makers, on Create. Nothing at all until there are enough of them. */
export function TopMakers() {
  const rows = useLeaders("makers", 5).data?.boards.makers;
  if (!rows?.length) return null;
  return <Section title="Top makers" to="/leaderboard" search={{ show: "makers" }}><Plays rows={rows} /></Section>;
}
