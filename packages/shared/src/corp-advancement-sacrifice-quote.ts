import type { CardInstanceId } from "./identifiers";

export type CorpAdvancementSacrificeStep = {
  kind:
    | "install_score_support"
    | "rez_score_support"
    | "place_advancement"
    | "basic_advance";
  sourceCardId: CardInstanceId;
  sacrificedCardId?: CardInstanceId;
  removedInstalledCardIds: CardInstanceId[];
  advancementAmount: number;
  clickCost: number;
  creditCost: number;
};
export type CorpAdvancementSacrificeQuote = {
  schemaVersion: "corp-advancement-sacrifice-v1";
  actionId: string;
  stateVersion: number;
  sourceCardId: CardInstanceId;
  assumption: "same_turn_after_exact_native_costs_and_target_choices";
  routes: Array<{
    targetCardId: CardInstanceId;
    serverId: string;
    advancementRequirement: number;
    initialAdvancementCounters: number;
    finalAdvancementCounters: number;
    steps: CorpAdvancementSacrificeStep[];
  }>;
  unknownReason?: "private_background" | "interrupted_preparation";
};
