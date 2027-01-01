import type {
  ChronicleFlowCursor,
  CompletionDrawPhase,
  CompletionDrawProfile,
} from "./chronicle-sequence";
import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { Side, ActionType, TimingPointId } from "./game-types";
import type { ServerId } from "./server-ids";
import type { CorpScoreDevelopmentQuote } from "./corp-score-development-quote";
import type { RunnerPostPassDerezQuote } from "./runner-post-pass-derez-quote";
import type { RunnerRunActionQuote } from "./runner-run-action-quote";
import type { AbilityRef } from "./card-definitions";
import type {
  PassIceProgramTrashStep,
  ResolvedGameEffect,
  PublicCounterMutation,
  PublicCounterThresholdVisibilityTransition,
} from "./events";
import type {
  Cost,
  LegalActionPayload,
  CorpRootRezCreditOutcomeQuote,
} from "./action-payload";
import type { VisibleCorpRezCostQuote } from "./rez-quotes";

import type {
  ChoiceRequirement,
  EncounterActionTargets,
  TargetRequirement,
} from "./action-binding";
export type {
  ChoiceRequirement,
  EncounterActionTargets,
  TargetRequirement,
} from "./action-binding";

export type RunnerMaintenanceHandRepairQuote = {
  schemaVersion: "runner-maintenance-hand-repair-v1";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  cost: { clicks: number; credits: number };
  handLimitBefore: number;
  handLimitAfter: number;
};

/** Private current Engine receipt for one prebound program exchange. */
export type RunnerProgramSwapQuote = {
  schemaVersion: "runner-program-swap-v1";
  actionId: string;
  stateVersion: number;
  sourceCardId: CardInstanceId;
  returnedProgramId: CardInstanceId;
  programCardId: CardInstanceId;
  normalInstallActionId: string;
  removedInstalledCardIds: CardInstanceId[];
  memoryUsedAfterReturn: number;
  memoryLimitAfterReturn: number;
  installCredits: number;
  /** Present only for a free return-and-reinstall; this actor-only receipt does not expose hidden cards. */
  reinstallGuaranteedTagAvoidance?: 0 | 1;
};

export type CorpInstalledCardCostQuote = {
  schemaVersion: "corp-installed-card-cost-v1";
  actionId: string;
  stateVersion: number;
  sourceCardId: CardInstanceId;
  sacrificedCardId: CardInstanceId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  /** Only the paid-cost state is certified; effect choices remain boundaries. */
  assumption: "after_full_activation_costs_before_effect";
  targets: Array<{ cardId: CardInstanceId; advancementRequirement?: number }>;
  removedInstalledCardIds: CardInstanceId[];
  handLimitBefore: number;
  handLimitAfter: number | null;
  cleanupOptionIds?: string[];
};

export type CorpTurnCompletionQuote = {
  /** All native prefixes through the last counter permit only another payout or normal exit. */
  payoutOnly?: {
    actionId: string;
    source: CardInstanceId;
    ability: AbilityRef["sourceAbilityId"];
    counters: number;
    creditsPerCounter: number;
  };
  actionId: string;
  stateVersion: number;
} & (
  | {
      transition:
        | "corp_discard"
        | "runner_turn_start"
        | "obligation_debt_unpaid";
      creditsPaid: number;
    }
  | { transition: "engine_continuation" }
);

/** Only scalar choices present on the original offer identify a route.
 * Fixed payouts, derived costs and amounts added by resolution are results. */
export function actionAmountParameterKey(
  type: ActionType,
  payload: LegalActionPayload | undefined,
) {
  if (!payload) return undefined;
  if (
    type === "activated_card_ability" &&
    payload.hostedCreditTakeMode === "chosen_up_to_amount"
  )
    return "hostedCreditTakeAmount";
  if (
    payload.cardImplementationTagMode === "up_to_amount" &&
    (type === "activated_card_ability" ||
      (type === "play_event" && payload.removeTagAmount !== undefined))
  )
    return "removeTagAmount";
  if (type === "play_operation" && payload.iceRepairAmount !== undefined)
    return "iceRepairAmount";
  if (type === "rez_ice" && payload.variableRezKind !== undefined)
    return "variableRezValue";
  if (type === "pump_breaker" && payload.pumpAmount !== undefined)
    return "pumpAmount";
  if (
    (type === "play_operation" ||
      type === "play_event" ||
      type === "activated_card_ability") &&
    typeof payload.xValue === "number"
  )
    return "xValue";
  return undefined;
}

export type LegalAction = EncounterActionTargets & {
  /** Native result only; never supplied by a player. */
  rezzedIceRewind?: import("./run-state").RezzedIceRewindReceipt;
  /** Engine-declared scalar execution selectors, bound to equal current payload
   * values. Quotes and presentation/provenance metadata do not belong here. */
  executionParameters?: Record<string, string | number | boolean>;
  /** Result-only; populated after validated break payment. */
  breakCostReceipt?: import("./events").PublicBreakCostReceipt;

  /** Actor-private fact for the current Corp action-window exit. */
  corpTurnCompletionQuote?: CorpTurnCompletionQuote;
  corpDrawHorizonQuote?: import("./corp-draw-horizon").CorpDrawHorizonQuote;
  corpRootInstallOptionQuotes?: import("./corp-root-rez-preparation").CorpRootRezPreparationQuote[];
  runnerDrawTaxQuote?: import("./runner-draw-tax-quote").RunnerDrawTaxQuote;
  runnerInstalledCardCostQuote?: import("./runner-installed-card-cost-quote").RunnerInstalledCardCostQuote;
  passIceProgramTrash?: PassIceProgramTrashStep[];
  normalAdvanceOutcomes?: Array<{
    sourceDefinitionId: CardDefinitionId;
    status: "paid" | "declined";
    paidCredits: number;
    placementEffectId?: string;
  }>;
  corpAdvancementSacrificeQuote?: import("./corp-advancement-sacrifice-quote").CorpAdvancementSacrificeQuote;
  corpInstalledCardCostQuote?: CorpInstalledCardCostQuote;
  runnerEncounterIceStrengthQuote?: import("./runner-encounter-ice-strength-quote").RunnerEncounterIceStrengthQuote;
  runnerStrengthBoostQuote?: import("./runner-strength-boost-quote").RunnerStrengthBoostQuote;
  runnerSparePartMemoryQuote?: {
    schemaVersion: "runner-spare-part-memory-v1";
    boundary: "after_current_reserve_placement";
    actionId: string;
    stateVersion: number;
    sourceCardId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetCardId: CardInstanceId;
    targetDefinitionId: CardDefinitionId;
    capabilityId: number;
    memoryLimitBefore: number;
    memoryLimitAfter: number;
    memoryUsed: number;
  };
  runnerProgramSwapQuote?: RunnerProgramSwapQuote;
  corpIceRezReservePreparationQuote?: import("./corp-ice-rez-payment").CorpIceRezReservePreparationQuote;
  corpIceRezPaymentQuote?: import("./corp-ice-rez-payment").CorpIceRezPaymentQuote;
  corpIceSaleQuote?: import("./corp-board-run-projection").CorpIceSaleQuote;
  corpRezStateCostQuote?: import("./corp-rez-state-cost-quote").CorpRezStateCostQuote;
  runEncounterProjectionQuote?: import("./run-encounter-projection-quote").RunEncounterProjectionQuote;
  runnerLicenseEncounterBreakQuote?: {
    actionId: string;
    stateVersion: number;
    mode: "install" | "start" | "break";
    sourceInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    targetServerId: Exclude<ServerId, "new_remote">;
    agendaDefinitionId: CardDefinitionId;
    creditsAfterSteal: number;
    terminal: boolean;
  };
  runnerLicenseRdDeckPressureQuote?: {
    actionId: string;
    stateVersion: number;
    sourceDefinitionId: CardDefinitionId;
    corpDeckCountBefore: 1;
    kind: "install" | "mill";
  };
  runnerAgendaSubtypePreparationQuote?: {
    stateVersion: number;
    preparationActionId: string;
    sourceDefinitionId: CardDefinitionId;
    subtype: "black_ops" | "gray_ops" | "research";
    targetServerId: Exclude<ServerId, "new_remote">;
    agendaDefinitionId: CardDefinitionId;
    creditsAfterVictory: number;
  };
  runnerTagClearInstallationQuote?: {
    stateVersion: number;
    installActionId: string;
    sourceDefinitionId: CardDefinitionId;
    activationAbilityId: number;
    removableTags: number;
    totalClickCost: number;
    totalCreditCost: number;
  };
  runnerProtectedRunInstallationQuote?: import("./run-encounter-projection-quote").RunnerProtectedRunInstallationQuote;
  runnerActivatedDrawQuote?: import("./runner-activated-draw-quote").RunnerActivatedDrawQuote;
  runnerInstallationRewardQuote?: import("./runner-installation-reward-quote").RunnerInstallationRewardQuote;
  runnerNormalMaintenancePreparationQuote?: import("./runner-normal-maintenance-preparation-quote").RunnerNormalMaintenancePreparationQuote;
  corpHandPreparationQuote?: import("./corp-hand-preparation-quote").CorpHandPreparationQuote;
  corpScoreDrawQuote?: import("./corp-score-draw-quote").CorpScoreDrawQuote;
  corpScoreDevelopmentQuote?: CorpScoreDevelopmentQuote;
  runnerInstallDiscountQuote?: import("./runner-install-discount-quote").RunnerInstallDiscountQuote;
  runnerProgramSearchPreparationQuote?: import("./runner-program-search-preparation-quote").RunnerProgramSearchPreparationQuote;
  corpActivatedDrawQuote?: import("./corp-activated-draw-quote").CorpActivatedDrawQuote;
  runnerMaintenanceHandRepairQuote?: RunnerMaintenanceHandRepairQuote;
  runnerPostPassDerezQuote?: RunnerPostPassDerezQuote;
  runnerInitialPoolInstallQuote?: import("./runner-initial-pool-install-quote").RunnerInitialPoolInstallQuote;
  runnerPreEncounterInstallQuote?: import("./runner-pre-encounter-install-quote").RunnerPreEncounterInstallQuote;
  runnerPrivateRdOrderQuote?: import("./runner-private-rd-order-quote").RunnerPrivateRdOrderQuote;
  runnerRunActionQuote?: RunnerRunActionQuote;
  runnerTagActionQuote?: import("./runner-tag-receipt-quote").RunnerTagActionQuote;
  runnerSelfDamageEconomyQuote?: import("./runner-self-damage-economy-quote").RunnerSelfDamageEconomyQuote;
  runnerProgramPreservationQuote?: import("./runner-program-preservation-quote").RunnerProgramPreservationQuote;
  runnerTagCreditExchangeQuote?: import("./runner-tag-credit-exchange-quote").RunnerTagCreditExchangeQuote;
  runnerTagCreditExchangeRunQuotes?: import("./runner-tag-credit-exchange-quote").RunnerTagCreditExchangeQuote[];
  /** Corp-private current access cost projection; never a public offer field. */
  corpRootToHqQuote?: import("./corp-root-to-hq-quote").CorpRootToHqQuote;
  corpAccessRecoveryQuote?: import("./corp-access-recovery-quote").CorpAccessRecoveryQuote;
  corpAccessDamagePaymentQuote?: import("./corp-access-damage-payment-quote").CorpAccessDamagePaymentQuote;
  corpAccessDamagePaymentOptionQuotes?: import("./corp-access-damage-payment-quote").CorpAccessDamagePaymentQuote[];
  corpMaintenanceAccessQuote?: import("./maintenance-access-quote").CorpMaintenanceAccessQuote;
  corpMaintenancePreparationQuote?: import("./maintenance-preparation-quote").CorpMaintenancePreparationQuote;
  /** Conditional runner-only budget after a repair or repeatable income.
   * Each later activation still requires a fresh offer. */
  runnerIncomeRunPreparation?: {
    actionId: string;
    stateVersion: number;
    sourceCardInstanceId: string;
    clicksBefore: number;
    creditsBefore: number;
    routes: {
      incomeSourceId: string;
      targetServerId: string;
      repairClicks: number;
      repairCredits: number;
      incomeClicks: number;
      incomeCredits: number;
      activationCredits: number;
      creditedGain: number;
      entryCost: number;
      remainingCredits: number;
    }[];
  };
  runnerPrepaidRunQuote?: import("./runner-prepaid-run-quote").RunnerPrepaidRunQuote;
  maintenanceIncomeRepairQuote?: import("./maintenance-income-repair-quote").MaintenanceIncomeRepairQuote;
  corpIceMaintenanceRepairQuote?: import("./corp-ice-maintenance-repair-quote").CorpIceMaintenanceRepairQuote;
  /** Actor-private Engine certificate for one exact Archives root installation. */
  corpArchivesRootInstallQuote?: CorpArchivesRootInstallQuote;
  /** Actor-private Engine quote for recovery of unconditional score support. */
  corpScoreRecoveryQuote?: import("./corp-score-recovery-quote").CorpScoreRecoveryQuote;
  actionId: string;
  side: Side;
  type: ActionType;
  label: string;
  source: CardInstanceId | "basic_action" | "game_rule";
  timingPoint: TimingPointId;
  costs: Cost[];
  targetRequirements: TargetRequirement[];
  choiceRequirements?: ChoiceRequirement[];
  abilityRef?: AbilityRef;
  effectRef?: string;
  resolvedEffects?: ResolvedGameEffect[];
  /** Internal result provenance, produced during execution, never an offered payload. */
  drawInstallChronicle?: ChronicleFlowCursor;
  revealedStackInstallChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; phase: import("./chronicle-sequence").RevealedStackInstallReceiptPhase };
  revealedSearchInstallChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; receipt: import("./chronicle-sequence").RevealedSearchInstallReceipt };
  discardPriceHqChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; phase: import("./chronicle-sequence").DiscardPriceHqReceiptPhase };
  temporaryProgramInstallPaid?: {credits: number; clicks: number};
  runnerGripReturnPaid?: {credits:number;clicks:number};
  runnerGripReturnChronicle?: {cursor:ChronicleFlowCursor;sourceDefinitionId:CardDefinitionId;receipt:import("./chronicle-sequence").RunnerGripReturnReceipt};
  corpArchivesRecoveryChronicle?: {cursor:ChronicleFlowCursor;sourceDefinitionId:CardDefinitionId;receipt:import("./chronicle-sequence").CorpArchivesRecoveryReceipt};
  temporaryProgramInstallChronicle?: {cursor:ChronicleFlowCursor;sourceDefinitionId:CardDefinitionId;receipt:import("./chronicle-sequence").TemporaryProgramInstallReceipt};
  directStackInstallChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; receipt: import("./chronicle-sequence").DirectStackInstallReceipt };
  agendaPurgeChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; receipt: import("./chronicle-sequence").AgendaPurgeReceipt };
  exposureChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; phase: import("./chronicle-sequence").ExposureReceiptPhase; scopeReceipt?: import("./chronicle-sequence").ScopedExposureReceipt; scopeReactionSourceId?: string; measurementIndex?: number; targets?: import("./chronicle-sequence").ExposureTarget[]; breach?: import("./run-state").HqBreachExposureOrigin & {observations?: import("./chronicle-sequence").ExposureTarget[]} };
  freeMaintenanceChronicle?: { cursor: ChronicleFlowCursor; sourceDefinitionId: CardDefinitionId; phase: import("./chronicle-sequence").FreeMaintenanceReceiptPhase; effectIds: number[] };
  completionDrawChronicle?: Partial<Record<CompletionDrawProfile, Partial<Record<CompletionDrawPhase, ChronicleFlowCursor>>>>;
  counterMutations?: PublicCounterMutation[];
  publicVisibilityTransitions?: PublicCounterThresholdVisibilityTransition[];
  visibility: "public" | "private_to_actor";
  expiresAtStateVersion: number;
  payload?: LegalActionPayload;
};

export type CorpArchivesRootInstallQuote = {
  schemaVersion: "corp-archives-root-install-v1";
  sourceCardInstanceId: CardInstanceId;
  sourceCapabilityKey: string;
  actionId: string;
  expiresAtStateVersion: number;
  targetCardInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  targetServerId: ServerId;
  normalInstallCredits: number;
  mandatoryRezOnInstall: boolean;
  normalRezCostQuote: VisibleCorpRezCostQuote;
  normalRezCreditOutcome?: Pick<
    CorpRootRezCreditOutcomeQuote,
    "resolution" | "grossCreditGain" | "netCreditGain"
  >;
};

/** Binding only; Score evaluates sacrifices, target value and optional use. */
export function corpAdvancementSacrificeQuote(action: LegalAction) {
  const q = action.corpAdvancementSacrificeQuote;
  if (!q) return;
  if (
    q.schemaVersion !== "corp-advancement-sacrifice-v1" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    q.sourceCardId !== action.source ||
    action.side !== "corp" ||
    q.assumption !== "same_turn_after_exact_native_costs_and_target_choices" ||
    (q.unknownReason && q.routes.length) ||
    q.routes.some(
      (r) =>
        !r.targetCardId ||
        !r.serverId ||
        !r.steps.length ||
        ![
          r.advancementRequirement,
          r.initialAdvancementCounters,
          r.finalAdvancementCounters,
        ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        r.finalAdvancementCounters < r.advancementRequirement ||
        r.steps.some(
          (s) =>
            !s.sourceCardId ||
            ![s.advancementAmount, s.clickCost, s.creditCost].every(
              (n) => Number.isSafeInteger(n) && n >= 0,
            ),
        ),
    )
  )
    throw Error("corp_advancement_sacrifice_quote_binding_invalid");
  return q;
}
