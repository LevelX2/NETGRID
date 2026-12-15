import type { CardDefinitionId } from "./identifiers";

export type CorpRunRezSurchargeDefinition =
  | { kind: "matching_printed_rez_cost" }
  | { kind: "fixed"; amount: number }
  | { kind: "per_other_fort_with_rezzed_ice"; amountPerFort: number };

export type CorpRunRezSurcharge = CorpRunRezSurchargeDefinition & {
  sourceDefinitionId: CardDefinitionId;
};
