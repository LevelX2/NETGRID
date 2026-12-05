import type { CardDefinitionId, CardInstanceId } from "./index";

/** Corp-private count-only quote. Preparation is assumed, never executed. */
export type CorpInstalledDrawQuote = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  capabilityKey: string;
  stateVersion: number;
  assumption: "source_operational";
  baseDrawCount: number;
  grossDrawCount: number;
  rdCardsReturnedAfterDrawCount: number;
  netRdConsumption: number;
  nextMandatoryBaseDrawCount: number;
  nextMandatoryGrossDrawCount: number;
  requiredRdCount: number;
};
