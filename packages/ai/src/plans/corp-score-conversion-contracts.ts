export type CorpScoreConversionStepKind =
  | "rez_score_support"
  | "install_score_support"
  | "recover_score_support"
  | "gain_action_capacity"
  | "install_score_target"
  | "place_advancement"
  | "move_advancement"
  | "basic_advance"
  | "score_ready";

export type CorpScoreConversionStep = {
  kind: CorpScoreConversionStepKind;
  actionId?: string;
  sourceCardId?: string;
  recoveredCardId?: string;
  targetCardId: string;
  targetServerId: string;
  advancementAmount: number;
  offTargetAdvancementAmount?: number;
  offTargetCardId?: string;
  sourceOpportunityCost?: number;
  sacrificedCardId?: string;
  removedInstalledCardIds?: string[];
  clickCost: number;
  creditCost: number;
  generatedClicks: number;
  evidence: string[];
};
