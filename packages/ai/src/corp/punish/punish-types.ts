import type { GuaranteeLevel } from "../../plans/plan-assessment";
import {
  compactCampaignId,
  type CampaignIdentity,
} from "../../plans/compact-plan-identity";

export const PUNISH_PAYOFF_CAMPAIGN_ID = compactCampaignId({
  ownerModuleId: "corp.punish_campaign",
  objectiveKey: "engine-certified-payoff",
});

export type CorpPunishDrawNeed = Readonly<{
  needId: string;
  turnKey: string;
  stateVersion: number;
  actionId: string;
  remainingAttempts: 0 | 1;
  protectedHqCardIds: readonly string[];
  hits: number;
  population: number;
  missingRoles: readonly ("tag" | "damage")[];
  /** Keep both costs with the same conditional hit. The sampling click is separate. */
  lineCosts: readonly Readonly<{
    definitionId: number;
    credits: number;
    clicks: number;
  }>[];
  nextMandatoryDrawCount: number | undefined;
}>;

export type CorpPunishCampaignSignal = PunishSignal & {
  /** Equally urgent heads under the same execution need, before selection only. */
  executionAlternatives?: PunishSignal[];
  displacedActionIds?: string[];
};

type PunishSignal = {
  campaignId: string;
  identity: CampaignIdentity;
  phase:
    | "prepare"
    | "watch_window"
    | "assemble_components"
    | "fund"
    | "trace"
    | "tag"
    | "damage"
    | "kill";
  sourceDefinitionIds: number[];
  actionIds?: string[];
  initiatingSemanticActionType?: string;
  feasible: boolean;
  guarantee: GuaranteeLevel;
  terminalCondition?: "runner_flatline" | "runner_deckout";
  visibleTerminalProjection: boolean;
  priorityClass?: "P3" | "P4" | "P5";
  value: number;
  evidenceCode: string;
  evidenceCodes?: string[];
  developmentDrawNeed?: CorpPunishDrawNeed;
  startTagRollChoice?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    originActionId: string;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    selectedOptionId: "use" | "decline";
    runAttempts: number;
    tagOn: number;
  };
  stackRecallChoice?: import("./runner-stack-recall").RunnerStackRecallBinding;
  negotiatedChoice?: import("../../actions/negotiated-choice-facts").NegotiatedChoiceBinding;
  optionalTraceChoice?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    selectedOptionId: "trace" | "decline";
    optionsFingerprint: string;
  };
  fortTrashDamageChoice?: {
    actionId: string;
    choiceId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    selectedOptionId: "pay_damage" | "decline";
    optionsFingerprint: string;
  };
  resourceTrashChoiceBinding?: {
    sourceActionId: string;
    selectedAtStateVersion: number;
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    targetSlotIds: string[];
  };
  routeContract?: {
    contractVersion: "corp_punish_route_signal_v1";
    quoteStatus: "complete" | "unknown";
    quoteStateVersion: number;
    routeId: string;
    /** Ordered physical sources, without any future execution authority. */
    order?: ReturnType<typeof import("./punish-outlook").punishOrder>;
    totalClicks: number;
    totalActionCredits: number;
    corpResponseCredits: number;
    totalCorpCredits: number;
    fundingGap: number;
    fundingActionIds: string[];
    horizon: "execute" | "fund" | "wait";
    executionNeedId: string;
    fundingNeedId: string;
    currentHeadStepId?: string;
    currentHeadActionId?: string;
    currentSourceInstanceId?: string;
    currentSourceDefinitionId?: number;
    outcome?: {
      damage: number;
      tags: number;
      creditsLost: number;
      hardwareLost: number;
      hardwareInstallCost: number;
    };
    traceBidBinding?: {
      sourceCardInstanceId: string;
      sourceDefinitionId: number;
      quotedAtStateVersion: number;
      amount: number;
    };
  };
};

export type PunishState = {
  kind: "punish_campaign" | "punish_sequence";
  signal: CorpPunishCampaignSignal;
};
