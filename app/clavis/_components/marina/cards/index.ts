import type { ComponentType } from "react";

import { AssistantCard } from "./AssistantCard";
import { CheckInCard } from "./CheckInCard";
import { NightCloseCard } from "./NightCloseCard";
import { OwnerBrief } from "./OwnerBrief";
import type { CardProps } from "./parts";
import { RoomsCard } from "./RoomsCard";

export { FloorBoard } from "./FloorBoard";
export type { CardProps } from "./parts";

/** The night's screens, one per chapter inside the hotel (the hub has the tower instead). */
export const CARDS: Record<"desk" | "room" | "request" | "close" | "morning", ComponentType<CardProps>> = {
  desk: CheckInCard,
  room: RoomsCard,
  request: AssistantCard,
  close: NightCloseCard,
  morning: OwnerBrief,
};
