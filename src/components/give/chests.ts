import wood from "@/quests/frame/img/chest-easy.webp";
import silver from "@/quests/frame/img/chest-normal.webp";
import gold from "@/quests/frame/img/chest-hard.webp";
import crystal from "@/quests/frame/img/chest-impossible.webp";
import { chestOfSize, type ChestId } from "@/lib/gifts";

export const CHEST_PICTURES: Record<ChestId, string> = { wood, silver, gold, crystal };
/** How a player's own chest looks, by what it holds. */
export const chestPicture = (size: number) => CHEST_PICTURES[chestOfSize(size).id];
