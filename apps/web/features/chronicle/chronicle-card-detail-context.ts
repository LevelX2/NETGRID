import type { CardDefinitionId } from "@netgrid/shared";
import { createContext } from "react";

export type ChronicleCardDetailRequests = {
  failedDetailIds: ReadonlySet<CardDefinitionId>;
  requestCardDetail(cardId: CardDefinitionId): void;
};

export const ChronicleCardDetailContext =
  createContext<ChronicleCardDetailRequests | null>(null);
