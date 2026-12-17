import type { canonicalCapabilityId } from "@netgrid/cards/planning";
import type { CardDefinitionId, Side } from "@netgrid/shared";

import type { AiHintOntologyExtension } from "./hint-ontology";

export {
  AI_ACTION_PLAN_OWNERS,
  AI_ACTION_PLAN_OWNER_ROUTES,
  validateAiHintActionPlanOwnerBindings,
} from "./action-plan-owner-contracts";
export type {
  AiActionPlanOwner,
  AiActionPlanOwnerRoute,
  AiHintActionPlanOwnerBinding,
  AiHintActionPlanOwnerBindingIssue,
} from "./action-plan-owner-contracts";

export type AiCardHint = AiHintOntologyExtension & {
  printedOptionalDraws?: readonly { subroutineId: string; amount: number }[];
  printedDieRewards?: readonly {
    subroutineId: string;
    creditOnResults: readonly number[];
    creditAmount: number;
    drawAmount: number;
  }[];
  reserveTrade?: {
    capabilityKey: Parameters<typeof canonicalCapabilityId>[1];
    target: readonly ("program" | "hardware")[];
    actions: number;
    saleCredits: number | null;
    fromZone: "grip" | "heap";
    trashGripSubtype?: string;
    decline: "keep" | "return" | "none";
    installDiscount: number;
  };
  sparePartMemory?: {
    capabilityKey: Parameters<typeof canonicalCapabilityId>[1];
    target: "hardware" | "program";
    actions: number;
    memoryBonus: number;
  };
  iceReserve?: {
    capabilityKey: Parameters<typeof canonicalCapabilityId>[1];
    installDiscount: number;
    prepareActions: number;
    capacity: number;
    availability: "installed" | "corp_score_area";
    preparation: "action" | "on_score";
    installWindow:
      | "before_successful_run_finalizes_on_this_fort"
      | "start_of_owner_turn";
  };
  programReserve?: {
    capabilityKey: Parameters<typeof canonicalCapabilityId>[1];
    server: "archives" | "hq" | "rd";
    installDiscount: number;
    installActions: 1;
    wait: "before_current_turn";
  };
  strengthCounterTransfer?: {
    capabilityKey: Parameters<typeof canonicalCapabilityId>[1];
    counterType: "puzzle" | "acid" | "leech";
    removeAmount: number;
    transferAmount: number;
    amountPerCounter: number;
    alternativeCredits: number;
    forgoNextAction: true;
    onEmpty: "trash_unpreventably";
  };
  cardId: CardDefinitionId;
  side: Side;
  cardType?: string;
  roles: string[];
  planRoles: string[];
  strategicRole?: string[];
  riskTags?: string[];
  requiredMechanics?: string[];
  aiSupportStatus: "none" | "hinted_only" | "scenario_ready" | "ai_supported";
  valueHints?: AiRuntimeValueHints;
  manualNotes?: string[];
  strategicNotes?: string[];
  descriptorGaps?: string[];
  opponentSignals?: Array<
    Record<string, unknown> & { visibleEvidenceOnly: true }
  >;
  scenarioRefs?: string[];
};

export type AiRuntimeValueHintKey =
  | "damage"
  | "economy"
  | "installCreditGain"
  | "leavePlayPayCost"
  | "remoteRootValue"
  | "startOfTurnCreditLoss";

export type AiRuntimeValueHints = Partial<
  Record<AiRuntimeValueHintKey, number>
>;

export const CARD_SPEC_AI_HINT_COMPILER_VERSION =
  "card-spec-ai-hint-compiler-v2" as const;
export const CARD_SPEC_AI_HINT_ARTIFACT_SCHEMA_VERSION =
  "card-spec-ai-hint-artifact-v2" as const;

export type CardSpecAiHintArtifact = {
  schemaVersion: typeof CARD_SPEC_AI_HINT_ARTIFACT_SCHEMA_VERSION;
  compilerVersion: typeof CARD_SPEC_AI_HINT_COMPILER_VERSION;
  evidence: {
    scenarioPackId: string;
    scenarioId: string;
    status: "ai_supported";
    fingerprint: string;
  };
  cardIds: CardDefinitionId[];
  cards: Array<{
    cardId: CardDefinitionId;
    cardRulesFingerprint: string;
    planningAnnotationsFingerprint: string;
    hint: AiCardHint;
  }>;
};
