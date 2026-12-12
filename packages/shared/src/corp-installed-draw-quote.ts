import type { CardDefinitionId, CardInstanceId } from "./identifiers";

/** Corp-private count facts shared by committed and prepared draws. */
export type CorpDrawCountFacts = {
  baseDrawCount: number;
  grossDrawCount: number;
  rdCardsReturnedAfterDrawCount: number;
  netRdConsumption: number;
  nextMandatoryBaseDrawCount: number;
  nextMandatoryGrossDrawCount: number;
  requiredRdCount: number;
};

/** Preparation is assumed, never executed. */
export type CorpInstalledDrawQuote = CorpDrawCountFacts & {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  capabilityKey: string;
  stateVersion: number;
  assumption: "source_operational";
};
