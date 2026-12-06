import type { CorpPunishDrawNeed } from "../punish/punish-types";

export type CorpHandManagementSignal = {
  handPlanId: string;
  parentPlanInstanceId?: string;
  parentNeedId?: string;
  punishDrawNeed?: CorpPunishDrawNeed;
  phase:
    | "unique_cleanup"
    | "draw_for_plan"
    | "develop_card"
    | "resolve_hq_overflow"
    | "agenda_flood_relief"
    | "discard_window"
    | "draw_filter_window"
    | "hq_shuffle_window"
    | "rd_reorder_window"
    | "score_build_window"
    | "hq_upgrade_install"
    | "optional_start_draw_window"
    | "hand_archive_window"
    | "hand_archive_restoration"
    | "hand_archive_preparation"
    | "preserve_draw_horizon";
  sourceDefinitionIds?: number[];
  uniqueCleanupChoice?: import("../../actions/unique-cleanup-facts").UniqueCleanupBinding;
  handArchiveChoiceBinding?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceId: string;
    selectedOptionIds: string[];
  };
  sourceInstanceId?: string;
  actionIds?: string[];
  exactActionRoute?: boolean;
  agendaCount: number;
  handSize: number;
  maximumHandSize: number;
  concretePurposeCode: string;
  priorityClass?: "P2" | "P3" | "P5" | "P6";
  routeAllowed?: boolean;
  uncertainty?: {
    kind: "draw_then_observe";
    unknownOutcome: "drawn_card_identity";
    revalidateAfterCurrentHead: true;
  };
  drawAttemptState?: {
    turnKey: string;
    remainingAttempts: 0 | 1;
    selectedAtStateVersion?: number;
  };
  overflowResolutionState?: {
    turnKey: string;
    initialOverflowCount: number;
    maximumConversions: number;
    remainingConversions: number;
    selectedAtStateVersion?: number;
    expectedOverflowAfterSelectedConversion?: number;
  };
  discardChoiceBinding?: {
    actionId: string;
    choiceId: string;
    observedAtStateVersion: number;
    selectedOptionIds: string[];
    discardedCardInstanceIds: string[];
    retainedCardInstanceIds: string[];
    evidenceCodes: string[];
  };
  drawFilterChoiceBinding?: {
    actionId: string;
    choiceId: string;
    observedAtStateVersion: number;
    selectedOptionIds: string[];
    bottomedCardInstanceIds: string[];
    retainedCardInstanceIds: string[];
    evidenceCodes: string[];
  };
  hqShuffleChoiceBinding?: {
    actionId: string;
    choiceId: string;
    observedAtStateVersion: number;
    selectedOptionIds: string[];
    shuffledCardInstanceIds: string[];
    retainedCardInstanceIds: string[];
    evidenceCodes: string[];
  };
  actionPriorityOrder?: string[];
  hqUpgradeChoiceBinding?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceId: string;
    fingerprint: string;
    selectedOptionIds: string[];
  };
  scoreBuildChoiceBinding?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceId: string;
    fingerprint: string;
    selectedOptionId: string;
  };
  rdReorderChoiceBinding?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    optionIds: string[];
    selectedOptionIds: string[];
    effectiveAccessCount: number;
  };
  optionalStartDrawChoiceBinding?: {
    actionId: string;
    choiceId: string;
    observedAtStateVersion: number;
    selectedOptionId: "draw" | "skip";
  };
  value: number;
  evidenceCode: string;
};
