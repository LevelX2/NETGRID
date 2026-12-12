import { validateRunnerSparePartMemoryQuote } from "./actions/runner-spare-part-memory-facts";
import { sanitizeShellHardwareQuotes } from "./runner/shell-traders/shell-traders-hardware";
import { sanitizeCorpScoreDevelopmentQuote } from "./corp/score/score-development-quote";
import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  isRemoteServerId,
  readCorpSuccessfulRunInterventionSource,
} from "@netgrid/shared";
import { sanitizeRunnerTraceExitQuote } from "./actions/runner-trace-exit-facts";
import { sanitizeRunnerAccessAgendaImpactQuote } from "./actions/runner-access-agenda-impact-facts";
import { sanitizeRunnerTrashPreventionQuote } from "./actions/runner-trash-prevention-quote";
import { currentSelfDamageEconomyQuote } from "./actions/runner-self-damage-economy-quote";
import { currentProgramPreservationQuote } from "./actions/runner-program-preservation-quote";
import { validateRunnerProgramSearchPreparationQuote } from "./actions/runner-program-search-preparation-facts";
import { currentActionExecutionParameters } from "./actions/action-execution-parameters";
import { currentTagCreditExchangeQuote } from "./actions/runner-tag-credit-exchange-quote";
import { validateRootRunStartMovementProjection } from "./actions/root-run-start-movement-projection";
import { sanitizeCorpStartIncomeQuote } from "./actions/corp-start-income-quote";
import { sanitizeCorpRunStartOptionQuote } from "./actions/corp-run-start-option-quote";
import type {
  RunnerRunContinuationBoard,
  CorpIceInstallChoiceQuote,
} from "@netgrid/shared";
import { sanitizeCorpRezStateCostQuote } from "./actions/corp-rez-state-cost-facts";
import { validateRunnerInstalledCardCostQuote } from "./actions/runner-installed-card-cost-quote";
import { validateRunnerDrawTaxQuote } from "./actions/runner-draw-tax-quote";
import { conditionalBreakerStrengthsForIce } from "./actions/conditional-icebreaker-strength-quote";
import { validatePostPassDerezQuote } from "./actions/post-pass-derez-quote";
import { validatePreEncounterInstallQuote } from "./actions/pre-encounter-install-quote";
import { validateInitialPoolInstallQuote } from "./actions/initial-pool-install-quote";
import { validatePrivateRdOrderQuote } from "./actions/private-rd-order-quote";
import { validateRunnerRunActionQuote } from "./actions/runner-run-action-quote";
import { validateRunnerStrengthBoostQuote } from "./actions/runner-strength-boost-quote";
import { validPostPassCounterPreparation } from "./actions/post-pass-counter-preparation";
import { sanitizeRunnerProgramTrashQuote } from "./actions/runner-program-trash-quote";
import { sanitizeRunnerTraceSupportQuote } from "./actions/runner-trace-support-quote";
import { sanitizeRunnerPreventionOptionQuote } from "./actions/runner-prevention-option-quote";
import { sanitizeRunnerRunPaymentQuote } from "./actions/runner-run-payment-quote";
import {
  sanitizeRunnerTagReceiptDamageQuote,
  sanitizeRunnerTagActionQuote,
} from "./actions/runner-tag-receipt-quote";
import { deferredNormalAdvanceActions } from "./actions/normal-advance-actions";
import { validateRunnerRunStartExposureQuote } from "./actions/runner-run-start-exposure-facts";
import { validateRunEncounterProjectionQuote } from "./actions/run-encounter-projection-facts";
import { validateRunnerActivatedDrawQuote } from "./actions/runner-activated-draw-facts";
import { validateCorpActivatedDrawQuote } from "./actions/corp-activated-draw-facts";
import { validateRunnerInstallationRewardQuote } from "./actions/runner-installation-reward-facts";
import { validateRunnerNormalMaintenancePreparationQuote } from "./actions/runner-normal-maintenance-preparation-facts";
import { validateCorpHandPreparationQuote } from "./actions/corp-hand-preparation-quote";
import { validateRunnerInstallDiscountQuote } from "./actions/runner-install-discount-facts";
import {
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  corpInstalledCardCostQuote,
  corpAdvancementSacrificeQuote,
} from "@netgrid/shared";
import { validateRunnerMaintenanceHandRepairQuote } from "./actions/runner-maintenance-hand-repair-facts";
import { validateRunnerEncounterIceStrengthQuote } from "./actions/runner-encounter-ice-strength-facts";
import {
  sanitizeVisibleEffectiveIceRunQuote,
  sanitizeVisibleIceRunQuoteUnavailable,
} from "./actions/visible-effective-ice-run-quote";
import { currentRunStartIceMoveTarget } from "./actions/run-start-ice-move-facts";
import { currentRunStartIceStrengthTarget } from "./actions/run-start-ice-strength-facts";
import { sanitizeSubroutineModeQuote } from "./actions/printed-subroutine-choice-facts";
import { validOptionalCardDefinitionIds } from "./card-definition-id-input";
import { currentTraceStartFailureQuote } from "./actions/trace-start-failure-facts";
import type { VisibleTraceStartReactionQuote } from "@netgrid/shared";
import { validCorpInstalledDrawQuote } from "./actions/corp-installed-draw-quote";
import { validCorpScoreCreditGainQuote } from "./actions/corp-score-credit-gain";
import { currentCorpDrawHorizonQuote } from "./actions/corp-draw-horizon-facts";
import {
  validateCorpDrawChoiceQuote,
  currentPrintedDrawBinding,
} from "./actions/corp-draw-choice-quote";
import { validateCorpScoreDrawQuote } from "./actions/corp-score-draw-quote";
import { currentCorpTraceStartBoostQuote } from "./actions/corp-trace-start-boost-quote";
import {
  sanitizeCorpArchivesRootInstallQuote,
  sanitizeCorpArchivesRootRezQuote,
  isCorpArchivesRootContinuation,
} from "./runtime/corp-archives-root-input";
import { toPublicEventForSide } from "@netgrid/engine";
import {
  isCardDefinitionId,
  isMatchEventId,
  isRunId,
  type RunId,
} from "@netgrid/shared";
import { sanitizeCurrentCorpPunishQuoteSet } from "./corp/punish/punish-route-quote-sanitizer";
import { sanitizeCorpStartDrawQuote } from "./runtime/corp-start-draw-quote-input";
import { validateCurrentEncounterStrengthQuote } from "./corp/defense/current-encounter-strength-quote";
import { validateEncounterStrengthPreparationQuote } from "./corp/defense/encounter-strength-preparation-quote";
import { validateIceCounterRepairQuote } from "./corp/defense/ice-counter-repair-quote";
import {
  forcedIceRezChoiceIceId,
  sanitizeForcedIceRezChoiceQuote,
} from "./runtime/forced-ice-rez-choice-quote";
import {
  ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS,
  CORP_AGENDA_INSTALL_RISK_VERSION,
  CORP_ACTION_RISK_VERSION,
  CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  isPublicResolvedGameEffectId,
  type AiDecisionInput,
  type AiDifficulty,
  type CorpOptionalRezChoiceQuote,
  type CorpAgendaInstallRiskProjection,
  type CorpActionRiskProjection,
  type CorpRunnerWindowRiskProjection,
  type CorpPunishRouteQuoteSet,
  type CounterType,
  type CounterDisplay,
  type ChoiceRequirement,
  type Cost,
  type GameState,
  type EncounterActionTargets,
  type LegalAction,
  type PlayerView,
  type PublicAbilityFamily,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
  type ResolvedGameEffect,
  type Side,
  type SubroutineType,
  type TargetRequirement,
  type TraceSuccessEffect,
  type VisibleCard,
  type VisibleChoiceRequest,
  type VisibleConditionalEncounterEffect,
  type VisibleCorpIcePostRezRunQuote,
  type VisibleCorpCounterBankPreparationQuote,
  type VisibleCorpIceRezActionResourceExchangeQuote,
  type VisibleCorpIceRezResourceExchangeQuote,
  type VisibleCorpEncounterDefenseQuote,
  type VisibleCorpRezCostQuote,
  type VisibleCorpScoreContinuationQuote,
  type VisibleEffectiveIceRunQuote,
  type VisibleEffectiveSubroutine,
  type VisibleVariableCorpRezCostParameter,
} from "@netgrid/shared";
import {
  assertAbilityRefIdentity,
  parseCanonicalCapabilityId,
} from "@netgrid/cards/planning";
import { sanitizeCorpRestrictedCreditRouteQuotes } from "./runtime/corp-restricted-credit-quote-input";
import { sanitizeCorpScoreRecoveryQuote } from "./runtime/corp-score-recovery-quote-input";
import { sanitizeInstalledAgendaScoreQuotes } from "./runner/installed-agenda/installed-agenda-signals";

export type BuildAiDecisionInputDtoParams = {
  runnerDelayedInstallHardwareQuotes?: AiDecisionInput["runnerDelayedInstallHardwareQuotes"];
  runnerInstalledAgendaScoreQuotes?: AiDecisionInput["runnerInstalledAgendaScoreQuotes"];
  corpRestrictedCreditRouteQuotes?: AiDecisionInput["corpRestrictedCreditRouteQuotes"];
  matchId?: string;
  side: Side;
  playerView: PlayerView;
  eventTail: PublicGameEvent[];
  legalActions: LegalAction[];
  difficulty: AiDifficulty;
  seed: string;
  decisionId: string;
  actionNumber: number;
  profileId: string;
};

export const AI_DECISION_INPUT_TOP_LEVEL_FIELDS = [
  "matchId",
  "corpRestrictedCreditRouteQuotes",
  "runnerInstalledAgendaScoreQuotes",
  "runnerDelayedInstallHardwareQuotes",
  "side",
  "playerView",
  "eventTail",
  "legalActions",
  "difficulty",
  "seed",
  "decisionId",
  "actionNumber",
  "profileId",
] as const;

// Nested AI-input payloads are positive allowlists. New engine/public payload
// shapes must be added here deliberately instead of being deep-copied.
const LEGAL_ACTION_PAYLOAD_KEYS = new Set<string>([
  "strengthBoostMode",
  "strengthBoostDuration",
  "strengthBoostAmount",
  "strengthBoostDieThreshold",
  "strengthBoostDieAmount",
  "sourceCardDefinitionId",
  "targetCardDefinitionId",
  "sourceServerId",
  "sourceIceIndex",
  "targetIceIndex",
  "creditCost",
  "preEncounterInstallSourceId",
  "preEncounterInstallCapabilityId",
  "preEncounterInstallContinue",
  "accessProtectionId",
  "accessIndex",
  "runId",
  "breachId",
  "corpScoreCreditOutcomeQuoteSchemaVersion",
  "corpScoreCreditOutcomeQuoteComplete",
  "corpScoreCreditOutcomeQuoteUnknownReason",
  "corpScoreCreditOutcomeQuoteSourceCardId",
  "corpScoreCreditOutcomeQuoteStateVersion",
  "corpScoreCreditOutcomeQuoteCreditsBefore",
  "corpScoreCreditOutcomeQuoteCreditsAfter",
  "corpScoreCreditOutcomeQuoteNetCreditDelta",
  "eventApproachIceExposeBeforeRez",
  "breakSubroutinePurpose",
  "runnerFortIceTrashQuoteSchemaVersion",
  "runnerFortIceTrashQuoteStateVersion",
  "runnerFortIceTrashServerId",
  "runnerFortIceTrashRezzedIceCount",
  "runnerFortIceTrashTagsAdded",
  "runnerInstallPaymentSourceIds",
  "runnerInstallPaymentSourceAmounts",
  "runnerInstallPaymentHostedCredits",
  "maintenancePaymentSourceIds",
  "maintenancePaymentSourceAmounts",
  "maintenancePaymentSourceDefinitionIds",
  "maintenancePaymentHostedCredits",
  "runnerProgramTrashBeforeInstall",
  "actionEconomyAbility",
  "restrictedActionFamily",
  "hostOnCardId",
  "restrictedCreditGainAmount",
  "restrictedCreditGainUsableFor",
  "restrictedCreditGainCleanup",
  "restrictedCreditGainComplete",
  "runnerCostPenaltySupportOpeningCreditAmount",
  "runnerCostPenaltySupportContinuation",
  "runnerCostPenaltySupportWindowId",
  "costPenaltySupportWindowId",
  "costPenaltySupportOriginalActionId",
  "costPenaltySupportRunnerCreditTarget",
  "costPenaltySupportAmountDue",
  "costPenaltySupportKind",
  "runnerDrawProjectionSchemaVersion",
  "projectedGrossDrawCount",
  "projectedPostDrawDispositionCount",
  "projectedNetHandDelta",
  "visibleDrawTaxSourceCount",
  "runnerRecycleDrawProjectionSchemaVersion",
  "runnerRecycleDrawProjectionGripBefore",
  "runnerRecycleDrawProjectionHeapBefore",
  "runnerRecycleDrawProjectionStackBefore",
  "runnerRecycleDrawProjectionSourceConsumption",
  "runnerRecycleDrawProjectionGrossDrawCount",
  "runnerRecycleDrawProjectionNetHandDelta",
  "runnerRecycleDrawProjectionNetStackDelta",
  "runnerAgendaPointTransferQuoteSchemaVersion",
  "runnerAgendaPointTransferQuoteComplete",
  "runnerAgendaPointTransferQuoteStateVersion",
  "runnerAgendaPointsTransferredToCorp",
  "corpAgendaPointsAfterRunnerTransfer",
  "serverId",
  "breakerId",
  "iceId",
  "approachIceExposeDecision",
  "approachIceExposeViewDecision",
  "approachIceExposeJackOut",
  "pumpStrengthAmount",
  "subroutineIndex",
  "placement",
  "iceInstallIndex",
  "iceInstallBaseCost",
  "iceInstallAdditionalCost",
  "iceInstallReduction",
  "iceInstallReductionSourceDefinitionIds",
  "iceInstallIncreaseSourceDefinitionIds",
  "iceInstallTotalCost",
  "agendaInstallScoreHorizonQuoteSchemaVersion",
  "agendaInstallScoreHorizonQuoteComplete",
  "agendaInstallScoreHorizonQuoteReason",
  "agendaInstallScoreHorizonQuoteCardId",
  "agendaInstallScoreHorizonQuoteTargetServerId",
  "agendaInstallScoreHorizonQuoteExpiresAtStateVersion",
  "agendaInstallScoreHorizonQuoteAdvancementRequirement",
  "agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances",
  "agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn",
  "agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks",
  "postInstallRezQuoteCardId",
  "postInstallRezQuoteDomain",
  "postInstallRezQuoteTargetServerId",
  "postInstallRezQuoteProjectedServerId",
  "postInstallEffectiveRunQuoteJson",
  "postInstallFortRunQuoteJson",
  "corpAgendaInstallRiskProjectionJson",
  "corpActionRiskProjectionJson",
  "postInstallSourceRezBranchesQuoteJson",
  "corpMobileIceMoveQuoteJson",
  "corpPostPassIceMoveQuoteJson",
  "corpTemporaryIceStrengthPulseQuoteJson",
  "corpEncounterStrengthPreparationQuoteJson",
  "corpIceCounterRepairQuoteJson",
  "corpIceCounterRepairSecondQuoteJson",
  "iceCounterSecondTargetId",
  "iceCounterSecondTargetDefinitionId",
  "iceCounterTargetBindingJson",
  "iceStrengthBefore",
  "iceStrengthAfter",
  "postInstallRezQuoteExpiresAtStateVersion",
  "postInstallRezQuoteComplete",
  "postInstallRezQuoteCostKind",
  "postInstallRezQuoteBaseCredits",
  "postInstallRezQuoteFinalCredits",
  "postInstallRezQuoteMandatoryAgendaPointCost",
  "postInstallRezQuoteMandatoryAdditionalCostKind",
  "postInstallRezQuoteReductionSourceDefinitionIds",
  "postInstallRezQuoteIncreaseSourceDefinitionIds",
  "postInstallRezQuoteVariableRezKind",
  "postInstallRezQuoteVariableAdditionalCreditsPerValue",
  "postInstallRezQuoteVariableMinValue",
  "postInstallRezQuoteVariableMaxValue",
  "postInstallRezQuoteVariableMinValueFinalCredits",
  "postInstallRezQuoteVariableMaxValueFinalCredits",
  "postInstallRezQuoteVariableEffectiveStrengthFromValue",
  "postInstallRezQuoteVariableTraceLimitFromValue",
  "postInstallRezQuoteVariableAdditionalCreditsPerSubroutine",
  "postInstallRezQuoteVariableMinSubroutines",
  "postInstallRezQuoteVariableMinSubroutinesFinalCredits",
  "postInstallRezQuoteVariableFirstEndTheRunSubroutineCount",
  "postInstallRezQuoteVariableFirstEndTheRunFinalCredits",
  "postInstallRezQuoteVariableBaseSubtypes",
  "postInstallRezQuoteVariableBaseSubtypesFinalCredits",
  "postInstallRezQuoteVariableAlternateSubtypes",
  "postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits",
  "postInstallRezQuoteVariableAlternateSubtypesFinalCredits",
  "agendaPointCost",
  "selfRezAdditionalCostKind",
  "discountedRezSourceCardId",
  "rootRezDelaysAgendaAccess",
  "rootRezDiscountedIceQuoteJson",
  "corpRootRezPreparationQuoteJson",
  "corpEconomyRootInstallationPriceJson",
  "corpTrashProtectionQuoteJson",
  "corpIceReserveQuoteJson",
  "corpStoredAccessLimitQuoteJson",
  "discountedRezSourceDefinitionId",
  "discountedRezCostBase",
  "temporaryDerezAfterRun",
  "variableRezKind",
  "baseRezCost",
  "variableRezAdditionalCost",
  "variableRezValue",
  "variableRezCap",
  "effectiveStrengthAfterRez",
  "effectiveTraceLimitAfterRez",
  "effectiveSubroutineCountAfterRez",
  "selectedSubtypesAfterRez",
  "rezCostPaid",
  "rezCostReductionAmount",
  "rezCostReductionSourceDefinitionIds",
  "corpRezCostSurchargeAmount",
  "corpRezCostSurchargeSourceDefinitionId",
  "corpRezCostSurchargeAmountPerFort",
  "corpRezCostSurchargeKind",
  "iceRezDerezSourceCardId",
  "iceRezDerezDonorIceId",
  "iceRezDerezDiscountCredits",
  "iceRezDerezDiscountApplied",
  "iceRezDerezBaseCredits",
  "rootRezCreditOutcomeQuoteSchemaVersion",
  "rootRezIceInstallCostQuoteJson",
  "hostedCreditBankCycleQuoteJson",
  "operationFreeRezRunQuoteJson",
  "operationPaidRezRunQuoteJson",
  "operationRezEffect",
  "operationRezSourceCardId",
  "operationRezSourceDefinitionId",
  "operationRezCreditReduction",
  "operationRezActionId",
  "operationRezCreditCost",
  "targetDefinitionId",
  "encounterStrengthRunId",
  "encounterStrengthStateVersion",
  "encounterStrengthSourceServerId",
  "targetRezCost",
  "rootRez",
  "runnerPostBreakTrashQuoteJson",
  "rootRezCreditOutcomeQuoteComplete",
  "rootRezCreditOutcomeQuoteSourceCardInstanceId",
  "rootRezCreditOutcomeQuoteTargetServerId",
  "rootRezCreditOutcomeQuoteStateVersion",
  "rootRezCreditOutcomeQuoteTimingPoint",
  "rootRezCreditOutcomeQuoteActionId",
  "rootRezCreditOutcomeQuoteResolution",
  "rootRezCreditOutcomeQuoteGrossCreditGain",
  "rootRezCreditOutcomeQuoteRezCredits",
  "rootRezCreditOutcomeQuoteNetCreditGain",
  "corpZoneTransitionProjectionSchemaVersion",
  "corpZoneTransitionProjectionComplete",
  "corpZoneTransitionProjectionSourceCardInstanceId",
  "corpZoneTransitionProjectionSourceDefinitionId",
  "corpZoneTransitionProjectionStateVersion",
  "corpZoneTransitionProjectionTimingPoint",
  "corpZoneTransitionProjectionActionId",
  "corpZoneTransitionProjectionKind",
  "corpZoneTransitionProjectionResolution",
  "corpZoneTransitionProjectionGrossDrawCount",
  "corpZoneTransitionProjectionSourceHqConsumptionCount",
  "corpZoneTransitionProjectionPostDrawDispositionCount",
  "corpZoneTransitionProjectionHqCardsRecycledBeforeDrawCount",
  "corpZoneTransitionProjectionArchivesCardsRecycledBeforeDrawCount",
  "corpZoneTransitionProjectionRdCardsReplenishedAfterDrawCount",
  "corpZoneTransitionProjectionNetHqDelta",
  "corpZoneTransitionProjectionNetRdDelta",
  "corpZoneTransitionProjectionNetRdConsumption",
  "corpZoneTransitionProjectionVisibleDrawReplacementSourceCount",
  "corpZoneTransitionProjectionMandatoryBaseDrawCountAfter",
  "corpZoneTransitionProjectionMandatoryGrossDrawCountAfter",
  "corpZoneTransitionProjectionMandatoryVirusDrawCountAfter",
  "cardImplementationFortRunRezSupportQuoteSchemaVersion",
  "cardImplementationFortRunRezSupportQuoteKind",
  "cardImplementationFortRunRezSupportQuoteComplete",
  "cardImplementationFortRunRezSupportQuoteSourceCardInstanceId",
  "cardImplementationFortRunRezSupportQuoteTargetServerId",
  "cardImplementationFortRunRezSupportQuoteStateVersion",
  "cardImplementationFortRunRezSupportQuoteActionId",
  "cardImplementationFortRunRezSupportQuoteRezCredits",
  "cardImplementationFortRunRezSupportQuoteFollowupCredits",
  "cardImplementationFortRunRezSupportQuoteInstallCredits",
  "cardImplementationFortRunRezSupportQuoteTotalCredits",
  "cardImplementationFortRunRezSupportQuoteTotalCreditsPayable",
  "cardImplementationFortRunRezSupportQuoteHasOwnHqIce",
  "runnerEventInstallChoiceQuoteSchemaVersion",
  "runnerEventInstallChoiceQuoteComplete",
  "runnerEventInstallChoiceQuoteSourceCapabilityKey",
  "runnerEventInstallChoiceQuoteTemporaryCredits",
  "runnerEventInstallChoiceQuoteAllowedTypes",
  "runnerEventInstallChoiceQuoteSelectableTargetIds",
  "regionReplacementWarning",
  "rootReplacement",
  "encounterContinue",
  "unbrokenSubroutineCount",
  "encounterRemainingSubroutineCount",
  "encounterFullBreakDamage",
  "delayedInstallAbility",
  "encounterWillEndRun",
  "encounterSourceWillTrashAtEndOfTurn",
  "shellTradersAbility",
  "runnerAbility",
  "abilityFamily",
  "abilityId",
  "effectKind",
  "xValue",
  "xMinimum",
  "xMaximum",
  "xUpperBound",
  "xCreditsPerUnit",
  "variableCostKind",
  "hardwareTrashByCounterTrashCount",
  "eligibleHardwareCount",
  "eligibleResourceCount",
  "runnerInstalledMultiTrashChoiceOpened",
  "runnerInstalledMultiTrashMinimumTargets",
  "runnerInstalledMultiTrashMaximumTargets",
  "runnerInstalledMultiTrashOrdering",
  "runnerInstalledMultiTrashTargetCount",
  "damageCannotBePrevented",
  "preventableDamage",
  "unpreventableDamage",
  "damageRecipient",
  "damageType",
  "damageAmount",
  "sourceDefinitionId",
  "targetIceId",
  "targetIceDefinitionId",
  "corpPostPassIceAbility",
  "postPassIceTrashedUnlessReturned",
  "fortRunWindowAbility",
  "decision",
  "paymentAmount",
  "strengthCounterTransfer",
  "strengthCounterType",
  "strengthCounterAmount",
  "strengthCounterStrengthBefore",
  "strengthCounterStrengthAfter",
  "gainCredits",
  "cardImplementationEconomyKind",
  "cardImplementationAmountPerAdvancementCounter",
  "advancementCounterCount",
  "cardImplementationTrashSourceCost",
  "cardImplementationTrashesSource",
  "cardImplementationLifecycleAction",
  "cardImplementationLifecycleLeavePlayPaymentAmount",
  "cardImplementationLifecycleLeavePlayPaymentStatus",
  "cardImplementationAdvancementCounterCost",
  "cardImplementationAddsHostedCredits",
  "hostedCreditAddAmount",
  "hostedCreditPoolGroupSize",
  "reserveQuoteComplete",
  "reserveQuoteActionId",
  "reserveQuoteStateVersion",
  "reserveQuoteSourceDefinitionId",
  "reserveQuotePhase",
  "reserveQuoteAssumption",
  "reserveQuoteServerId",
  "reserveQuoteSetupCredits",
  "reserveQuotePoolAfterSetup",
  "reserveQuoteLoadAmount",
  "reserveQuoteStoredCredits",
  "reserveQuotePayoutCap",
  "cardImplementationTakesHostedCredits",
  "hostedCreditTakeAmount",
  "hostedCreditTakeMode",
  "cardImplementationHostedCreditCashOutMaxUses",
  "cardImplementationScoresSourceAsAgenda",
  "cardImplementationPrimitiveKind",
  "cardImplementationEffectKind",
  "sparePartMemoryBonus",
  "reserveTradeFromZone",
  "reserveTradeRetainOnDecline",
  "reserveTradeTrashGripSubtype",
  "reserveTradeMaterialDefinitionId",
  "reserveTradeSaleCredits",
  "reserveTradeInstallDiscount",
  "reserveTradeOriginActionId",
  "sparePartTargetDefinitionId",
  "cardImplementationTagMode",
  "cardImplementationTagAmount",
  "removeTagAmount",
  "maintenanceRepairTargetId",
  "maintenanceRepairTargetDefinitionId",
  "maintenanceRepairSecondTargetId",
  "maintenanceRepairSecondTargetDefinitionId",
  "maintenanceRepairCredits",
  "cardImplementationAbilityTiming",
  "creditLoss",
  "targetCount",
  "cardImplementationSearchFilter",
  "cardImplementationSearchTargetIds",
  "cardImplementationOptionalSearch",
  "cardImplementationRunEncounterIceStrengthDelta",
  "preparedIceEncounterAmount",
  "preparedIceEncounterExpose",
  "cardImplementationRemoveSourceCost",
  "runActionKind",
  "runServerId",
  "runTargetChoiceRequired",
  "accessServerId",
  "successfulRunAccessReplacement",
  "successfulRunPrivateLookCount",
  "runAccessCount",
  "bypassFirstIce",
  "noNoisyBreakers",
  "runTraceLinkBonus",
  "runTemporaryCredits",
  "runStartTaxCredits",
  "runStartLossCredits",
  "afterRunUnpreventableCoreDamage",
  "conditionalAccessBonusKind",
  "conditionalAccessBonusAmount",
  "runnerConditionalAgendaPointQuoteSchema",
  "runnerConditionalAgendaPointQuoteStateVersion",
  "runnerConditionalAgendaPointQuoteSourceCardInstanceId",
  "runnerConditionalAgendaPointQuoteSourceCapabilityId",
  "runnerConditionalAgendaPointQuoteAmount",
  "runnerEventRun",
  "followupRunOnEnd",
  "bonusRunNoClick",
  "optionalBonusRun",
  "bonusRunSource",
  "scoreConversionCapability",
  "scoreConversionAdvancementAmount",
  "advancementCounterEligibleTargetIds",
  "sacrificeCardId",
  "onPlayTrashCardId",
  "scoreConversionAdvancementMode",
  "scoreConversionAdvancementMaximum",
  "scoreConversionSourceMode",
  "scoreConversionTargetMode",
  "scoreConversionTiming",
  "scoreConversionRepeatable",
  "gainActionsAmount",
  "purgeModel",
  "actionDebtAdded",
  "actionCapacityMinimumAvailableActions",
  "actionDebtPaid",
  "corpActionDebtTotalBefore",
  "actionCapacityTiming",
  "actionCapacityRestriction",
  "actionCapacityAllowedActionType",
  "actionCapacityAllowedCardType",
  "actionCapacityTemporaryCredits",
  "actionCapacityReliability",
  "actionCapacityExpiresAt",
  "actionCapacitySelfFinancing",
  "actionCapacityGainAmountPerTurn",
  "actionCapacityDurationTurns",
  "restrictedActionGrantActionType",
  "restrictedActionGrantCostProfile",
  "restrictedActionGrantRemainingActions",
  "cardImplementationSourceCounterType",
  "cardImplementationSourceCounterCost",
  "cardDefinitionId",
  "targetCardDefinitionId",
  "targetCardId",
  "secondTargetCardId",
  "serverLabel",
  "selectedServerId",
  "selectedServerLabel",
  "selectedSubtype",
  "targetServerId",
  "targetServerLabel",
  "cardId",
  "redactedKind",
  "hiddenResourceSlotId",
  "amount",
  "gainedCredits",
  "gainCreditsAmount",
  "drawCardsAmount",
  "virusHandMode",
  "virusLocationKind",
  "corpScoreMandatoryDrawQuoteSchemaVersion",
  "corpScoreMandatoryDrawQuoteStateVersion",
  "corpScoreMandatoryDrawCurrentBaseCount",
  "corpScoreMandatoryDrawAddedCount",
  "corpScoreMandatoryDrawAfterBaseCount",
  "corpScoreAgendaPointsAfter",
  "addedCounterAmount",
  "addCounterAmount",
  "removedCounterAmount",
  "removeCounterAmount",
  "removePowerCounterAmount",
  "remainingCounters",
  "remainingCountersBefore",
  "delayedInstallCompletesPlainBreaker",
  "shellCounterAmount",
  "counterType",
  "counterSide",
  "counterDelta",
  "traceValue",
  "runnerLink",
  "drawTaxSourceCount",
  "drawTaxDecision",
  "drawTaxProjectedCreditsPaid",
  "drawTaxProjectedTagsAdded",
  "runnerDrawTaxSourceCount",
  "citySurveillanceDrawDecision",
  "citySurveillanceProjectedCreditsPaid",
  "citySurveillanceProjectedTagsAdded",
  "ambushPaymentChoiceOpened",
  "ambushPaymentAmount",
  "obligationDebtCreditCost",
  "obligationDebtScoreAgendaPoints",
  "obligationDebtCountBefore",
  "payOrTrashProgramSubroutinePayment",
  "payOrEndRunSubroutinePayment",
  ...ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS,
]);

const PUBLIC_PAYLOAD_PRIMITIVE_KEYS = new Set<string>([
  "result",
  "encounterContinue",
  "encounterWillEndRun",
  "passedIcePosition",
  "actor",
  "side",
  "actionType",
  "label",
  "publicLabel",
  "title",
  "cardTitle",
  "cardDefinitionId",
  "sourceCardInstanceId",
  "sourceDefinitionId",
  "sourceTitle",
  "targetCardDefinitionId",
  "targetIceDefinitionId",
  "trashedCardDefinitionId",
  "installedProgramDefinitionId",
  "returnedCardDefinitionId",
  "hostDefinitionId",
  "serverId",
  "attackedServerId",
  "targetServerId",
  "sourceServerId",
  "server",
  "serverLabel",
  "targetServerLabel",
  "installPlacement",
  "iceIndex",
  "movedIceCount",
  "reorderedIceCount",
  "installedIceCount",
  "replacedRootIndices",
  "rootReplacementSingleMainSlot",
  "targetVisibility",
  "choiceVisibility",
  "redactedKind",
  "hiddenResourceSlotId",
  "hiddenRunnerResourceInstall",
  "hiddenRunnerResourceRevealed",
  "runnerCostPenaltySupportWindowOpened",
  "runnerCostPenaltySupportWindowId",
  "runnerCostPenaltySupportOriginalActionId",
  "hiddenZoneAction",
  "privateLookZone",
  "privateLookCount",
  "knownHqCardCount",
  "knownRndCardCount",
  "knownRndTopDefinitionId",
  "accessedCardPositionKey",
  "installedPositionKey",
  "accessedArea",
  "accessedIndex",
  "accessIndex",
  "baseAccessCount",
  "installedAccessBonus",
  "effectiveAccessCount",
  "stealCost",
  "stealAdditionalCost",
  "stealCostSourceDefinitionIds",
  "stealCostSourceTitles",
  "stealCostPersistedForCurrentAccess",
  "stealBlockedByCost",
  "exposedCardDefinitionId",
  "exposedServerId",
  "exposedServerLabel",
  "exposedArea",
  "exposedIndex",
  "exposedPositionKey",
  "exposedPositionKeys",
  "exposedServerIds",
  "exposedServerLabels",
  "revealedCount",
  "publicRevealDefinitionIds",
  "agendaStoredInHq",
  "storedAgendaDefinitionId",
  "discardResolved",
  "revealKind",
  "abilityFamily",
  "abilityId",
  "effectKind",
  "hiddenZoneBarrier",
  "damageType",
  "damageResolved",
  "traceStarted",
  "traceId",
  "traceSourceRunId",
  "traceSourceCardInstanceId",
  "traceSourceSubroutineIndex",
  "traceSuccessful",
  "choiceId",
  "traceStep",
  "corpBid",
  "traceLimit",
  "effectiveTraceLimit",
  "traceValue",
  "runnerLink",
  "successful",
  "setupStatus",
  "agendaPointsToWin",
  "runnerDeckId",
  "corpDeckId",
  "corpMandatoryDraw",
  "corpMandatoryDrawCompleted",
  "corpRootToHqReturned",
  "corpRootToHqTargetDefinitionId",
  "corpPostPassIceAbility",
  "returnedToHq",
  "returnedCardDefinitionId",
  "corpMandatoryCardCount",
  "corpMandatoryAdditionalCardCount",
  "corpMandatoryTotalBaseDrawCount",
  "corpMandatoryAgendaCardCount",
  "corpMandatoryOptionalAgendaCardCount",
  "corpMandatorySkivvissCardCount",
  "corpMandatoryAdditionalSourceCount",
  "corpMandatoryAdditionalSourceDefinitionIds",
  "amount",
  "gainedActions",
  "gainedCredits",
  "cardImplementationAdvancementCounterCost",
  "gainCreditsAmount",
  "damageAmount",
  "baseDamageAmount",
  "preventedAmount",
  "finalAmount",
  "removedTags",
  "tagsAdded",
  "runnerTagsAfter",
  "drawTaxSourceCount",
  "drawTaxDecision",
  "drawTaxProjectedCreditsPaid",
  "drawTaxProjectedTagsAdded",
  "drawTaxCreditsPaid",
  "drawTaxTagsAdded",
  "runnerDrawTaxSourceCount",
  "citySurveillanceDrawDecision",
  "citySurveillanceProjectedCreditsPaid",
  "citySurveillanceProjectedTagsAdded",
  "citySurveillanceCreditsPaid",
  "citySurveillanceTagsAdded",
  "ambushPaymentChoiceOpened",
  "ambushPaymentAmount",
  "addedCounterAmount",
  "removedCounterAmount",
  "remainingCounters",
  "preservedCounterAmount",
  "remainingVirusCounters",
  "recurringCreditsLoaded",
  "paidCredits",
  "rezCostPaid",
  "trashCostPaid",
  "agendaPointCost",
  "agendaPointCostPaid",
  "accessTrashBaseCost",
  "accessTrashCostModifier",
  "accessTrashTotalCost",
  "scatterShotRecurringCreditsAvailable",
  "scatterShotRecurringCreditsSpent",
  "poltergeistRecurringCreditsAvailable",
  "poltergeistRecurringCreditsSpent",
  "runnerCreditsSpent",
  "temporaryCreditsProvided",
  "temporaryCreditsSpent",
  "temporaryCreditsRemaining",
  "corpCreditsAfter",
  "runnerCreditsAfter",
  "randomRoll",
  "dieRoll",
  "randomBreakOutcomeKind",
  "randomBreakOutcomeRoll",
  "randomBreakOutcomeSuccess",
  "randomBreakOutcomeDamageAmount",
  "randomCounterAfter",
  "returnedCount",
]);

const PUBLIC_PAYLOAD_STRING_ARRAY_KEYS = new Set([
  "cardDefinitionIds",
  "targetCardDefinitionIds",
  "returnedCardDefinitionIds",
  "revealedCardDefinitionIds",
  "exposedCardDefinitionIds",
]);

const PUBLIC_AMOUNT_KEYS = new Set([
  "amount",
  "gainedActions",
  "gainedCredits",
  "gainCreditsAmount",
  "damageAmount",
  "baseDamageAmount",
  "preventedAmount",
  "finalAmount",
  "removedTags",
  "tagsAdded",
  "runnerTagsAfter",
  "drawTaxSourceCount",
  "drawTaxProjectedCreditsPaid",
  "drawTaxProjectedTagsAdded",
  "drawTaxCreditsPaid",
  "drawTaxTagsAdded",
  "runnerDrawTaxSourceCount",
  "citySurveillanceProjectedCreditsPaid",
  "citySurveillanceProjectedTagsAdded",
  "citySurveillanceCreditsPaid",
  "citySurveillanceTagsAdded",
  "addedCounterAmount",
  "removedCounterAmount",
  "remainingCounters",
  "preservedCounterAmount",
  "remainingVirusCounters",
  "recurringCreditsLoaded",
  "paidCredits",
  "rezCostPaid",
  "trashCostPaid",
  "agendaPointCost",
  "agendaPointCostPaid",
  "temporaryCreditsProvided",
  "temporaryCreditsSpent",
  "temporaryCreditsRemaining",
  "corpCreditsAfter",
  "runnerCreditsAfter",
  "randomRoll",
  "dieRoll",
  "randomCounterAfter",
  "returnedCount",
]);

const PUBLIC_TARGET_KEYS = new Set([
  "sourceDefinitionId",
  "cardDefinitionId",
  "targetCardDefinitionId",
  "targetIceDefinitionId",
  "trashedCardDefinitionId",
  "installedProgramDefinitionId",
  "returnedCardDefinitionId",
  "hostDefinitionId",
  "scoredFromServerId",
  "serverLabel",
  "targetServerLabel",
  "targetVisibility",
  "choiceVisibility",
  "redactedKind",
]);

const PUBLIC_BASELINE_KEYS = new Set([
  "rulesVersion",
  "engineSchemaVersion",
  "playerViewSchemaVersion",
  "aiControllerSchemaVersion",
  "simulationSchemaVersion",
  "multiplayerSchemaVersion",
  "cardTextSnapshotId",
  "cardTextSource",
  "cardImplementationVersion",
  "deviationRegistryVersion",
]);

const PUBLIC_DECK_METADATA_KEYS = new Set([
  "deckName",
  "deckHash",
  "side",
  "identityCardId",
  "formatProfileId",
  "cardPoolSnapshotId",
]);

const ALLOWED_ABILITY_FAMILIES: ReadonlySet<PublicAbilityFamily> = new Set([
  "agenda-scoring",
  "damage-prevention",
  "hidden-zone",
  "hosting-counters",
  "payment-costs",
  "random-effects",
  "run-access",
  "trace-tags",
]);

const projectedAiHistories = new WeakMap<
  PublicGameEvent[],
  { side: Side; events: PublicGameEvent[] }
>();

type Chronicle = {
  lastEventId: PublicGameEvent["eventId"] | undefined;
  lastStateHash: string | undefined;
  projected: PublicGameEvent[];
  sanitized: PublicGameEvent[];
};

/** The caller releases a match on undo, replacement, or close. A new
 * process reconstructs the projection from the stored Engine journal. */
export class AiDecisionChronicle {
  readonly #matches = new Map<string, Partial<Record<Side, Chronicle>>>();

  project(state: GameState, side: Side): PublicGameEvent[] {
    const sides = this.#matches.get(state.matchId) ?? {};
    const previous = sides[side];
    const last = previous
      ? state.eventLog[previous.projected.length - 1]
      : undefined;
    const prefix =
      previous &&
      previous.projected.length <= state.eventLog.length &&
      previous.lastEventId === last?.eventId &&
      previous.lastStateHash === last?.stateHashAfter
        ? previous
        : undefined;
    if (prefix && prefix.projected.length === state.eventLog.length)
      return prefix.projected;

    const added = state.eventLog
      .slice(prefix?.projected.length ?? 0)
      .map((event) => toPublicEventForSide(event, side));
    const projected = (prefix?.projected ?? []).concat(added);
    const sanitized = (prefix?.sanitized ?? []).concat(
      added.map((event) =>
        freezeEventValue(sanitizePublicGameEvent(event, side)),
      ),
    );
    Object.freeze(projected);
    projectedAiHistories.set(projected, { side, events: sanitized });
    const head = state.eventLog.at(-1);
    sides[side] = {
      lastEventId: head?.eventId,
      lastStateHash: head?.stateHashAfter,
      projected,
      sanitized,
    };
    this.#matches.set(state.matchId, sides);
    return projected;
  }

  release(matchId: string): void {
    this.#matches.delete(matchId);
  }
}

function freezeEventValue<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) freezeEventValue(child);
    Object.freeze(value);
  }
  return value;
}

export function buildAiDecisionInputDto(
  params: BuildAiDecisionInputDtoParams,
): AiDecisionInput {
  assertActorSideContract(params);
  const startReactionQuote = currentTraceStartFailureQuote(
    params.playerView,
    params.legalActions,
  );
  const startBoostQuote = currentCorpTraceStartBoostQuote(
    params.playerView,
    params.legalActions,
  );
  const cached = projectedAiHistories.get(params.playerView.publicEvents);
  if (cached && cached.side !== params.side)
    throw new Error("AI input chronicle actor side mismatch.");
  const sanitizedPublicEvents = cached
    ? cached.events.slice()
    : params.playerView.publicEvents.map((event) =>
        sanitizePublicGameEvent(event, params.side),
      );
  const corpRestrictedCreditRouteQuotes = params.corpRestrictedCreditRouteQuotes
    ?.length
    ? sanitizeCorpRestrictedCreditRouteQuotes(
        params,
        params.corpRestrictedCreditRouteQuotes,
      )
    : undefined;
  const playerView = sanitizePlayerView(
    params.playerView,
    sanitizedPublicEvents,
    startReactionQuote,
    startBoostQuote,
  );
  return {
    ...(params.side === "runner" &&
    params.runnerDelayedInstallHardwareQuotes?.length
      ? {
          runnerDelayedInstallHardwareQuotes: sanitizeShellHardwareQuotes(
            params,
            params.runnerDelayedInstallHardwareQuotes,
          ),
        }
      : {}),
    ...(params.runnerInstalledAgendaScoreQuotes?.length &&
    params.side === "runner"
      ? {
          runnerInstalledAgendaScoreQuotes: sanitizeInstalledAgendaScoreQuotes(
            params,
            params.runnerInstalledAgendaScoreQuotes,
          ),
        }
      : {}),
    ...(params.matchId !== undefined ? { matchId: params.matchId } : {}),
    ...(corpRestrictedCreditRouteQuotes
      ? { corpRestrictedCreditRouteQuotes }
      : {}),
    side: params.side,
    playerView,
    eventTail: sanitizeEventTail(
      params.playerView.publicEvents,
      sanitizedPublicEvents,
      params.eventTail,
      params.side,
    ),
    // Both surfaces normally originate from the exact same native offer set.
    // Preserve independent caller-owned copies without parsing every embedded
    // Engine projection a second time. Distinct source sets remain distinct.
    legalActions:
      params.legalActions === params.playerView.legalActions
        ? structuredClone(playerView.legalActions)
        : deferredNormalAdvanceActions(params.legalActions).map(
            sanitizeLegalAction,
          ),
    difficulty: params.difficulty,
    seed: params.seed,
    decisionId: params.decisionId,
    actionNumber: params.actionNumber,
    profileId: params.profileId,
  };
}

function assertActorSideContract(params: BuildAiDecisionInputDtoParams): void {
  if (params.playerView.side !== params.side) {
    throw new Error("AI input actor side mismatch.");
  }
  const mismatchedAction = [
    ...params.legalActions,
    ...params.playerView.legalActions,
  ].find((action) => action.side !== params.side);
  if (mismatchedAction) {
    throw new Error("AI input LegalAction side mismatch.");
  }
}

function sanitizeEventTail(
  publicEvents: readonly PublicGameEvent[],
  sanitizedPublicEvents: PublicGameEvent[],
  eventTail: readonly PublicGameEvent[],
  side: Side,
): PublicGameEvent[] {
  if (eventTail === publicEvents) return sanitizedPublicEvents;
  if (eventTail.length === 0) return [];
  const suffixStart = publicEvents.length - eventTail.length;
  if (
    suffixStart >= 0 &&
    eventTail.every(
      (event, index) => publicEvents[suffixStart + index] === event,
    )
  ) {
    return sanitizedPublicEvents.slice(suffixStart);
  }
  return eventTail.map((event) => sanitizePublicGameEvent(event, side));
}

function sanitizePlayerView(
  view: PlayerView,
  publicEvents: PublicGameEvent[],
  startReactionQuote?: VisibleTraceStartReactionQuote,
  startBoostQuote?: import("@netgrid/shared").VisibleTraceState["startBoostQuote"],
): PlayerView {
  for (const card of [...(view.own.rig ?? []), ...(view.opponent.rig ?? [])]) {
    for (const display of card.counterDisplays ?? []) {
      const pool = display.creditPool;
      const quote = pool?.runStartQuote;
      if (!quote) continue;
      if (
        view.run ||
        !card.known ||
        card.maintenance ||
        pool.reserved ||
        quote.stateVersion !== view.stateVersion ||
        quote.sourceCardInstanceId !== card.instanceId ||
        quote.sourceDefinitionId !== card.definitionId ||
        pool.refresh?.timing !== "run_start" ||
        pool.refresh.behavior !== "reset_to_capacity" ||
        pool.expires !== "run_end" ||
        quote.amount !== pool.capacity
      )
        throw new Error("runner_run_start_credit_quote_binding_invalid");
    }
  }
  const traceExitBidQuote = sanitizeRunnerTraceExitQuote(view);
  const traceWithoutBoost = view.trace
    ? (({ startBoostQuote: _boost, runnerExitBidQuote: _exit, ...trace }) =>
        trace)(view.trace)
    : undefined;
  const tagReceiptDamage = sanitizeRunnerTagReceiptDamageQuote(view);
  const conditionalRig =
    view.side === "runner" ? view.own.rig : view.opponent.rig;
  for (const ice of [
    ...view.servers.flatMap((s) => s.ice),
    ...(view.run?.encounteredIce ? [view.run.encounteredIce] : []),
  ]) {
    const preparation = ice.effectiveRunQuote?.preparedIceEncounter;
    if (
      preparation &&
      (preparation.stateVersion !== view.stateVersion ||
        preparation.boundRunId !== (view.run?.runId ?? null) ||
        preparation.sources.some(
          (source) =>
            !(conditionalRig ?? []).some(
              (card) =>
                card.known &&
                card.instanceId === source.sourceCardInstanceId &&
                card.definitionId === source.sourceDefinitionId,
            ),
        ))
    )
      throw Error("prepared_ice_encounter_quote_frame_invalid");
    const q = ice.effectiveRunQuote?.conditionalIcebreakerStrength;
    if (!q) continue;
    if (!conditionalRig || q.stateVersion !== view.stateVersion)
      throw Error("conditional_icebreaker_strength_quote_frame_invalid");
    conditionalBreakerStrengthsForIce(ice, conditionalRig);
  }
  if (view.run?.runId !== undefined && !isRunId(view.run.runId))
    throw new Error("invalid_current_run_id");
  const agendaImpactQuote = sanitizeRunnerAccessAgendaImpactQuote(view);
  const fortTrash = view.run?.successfulRunFortIceTrashQuote;
  const knownAgendaStealCredits = view.run?.corpKnownAgendaStealCreditCeiling;
  if (
    fortTrash &&
    (view.side !== "runner" ||
      fortTrash.schemaVersion !== RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION ||
      !fortTrash.runId ||
      fortTrash.runId !== view.run?.runId ||
      fortTrash.stateVersion !== view.stateVersion ||
      fortTrash.serverId !== view.run.attackedServerId ||
      typeof fortTrash.sourceCardInstanceId !== "string" ||
      !fortTrash.sourceCardInstanceId ||
      !Number.isSafeInteger(fortTrash.tagsAdded) ||
      fortTrash.tagsAdded <= 0 ||
      !Number.isSafeInteger(fortTrash.rezzedIceCount) ||
      fortTrash.rezzedIceCount !==
        view.servers
          .find((server) => server.id === fortTrash.serverId)
          ?.ice.filter((ice) => ice.rezzed === true).length)
  )
    throw new Error("Invalid Engine active successful-run ICE-trash quote.");
  const runEndTrashUsed = view.run?.runEndTrashUsedBreakerIdsThisRun;
  const postPassTrashCheckUsed =
    view.run?.postPassTrashCheckUsedBreakerIdsThisEncounter;
  if (
    postPassTrashCheckUsed !== undefined &&
    (!Array.isArray(postPassTrashCheckUsed) ||
      view.run?.phase !== "encounter_ice" ||
      postPassTrashCheckUsed.some(
        (id) => typeof id !== "string" || id.length === 0,
      ) ||
      new Set(postPassTrashCheckUsed).size !== postPassTrashCheckUsed.length)
  )
    throw new Error("Invalid Engine public post-pass breaker usage.");
  if (
    runEndTrashUsed !== undefined &&
    (!Array.isArray(runEndTrashUsed) ||
      runEndTrashUsed.some((id) => typeof id !== "string" || id.length === 0) ||
      new Set(runEndTrashUsed).size !== runEndTrashUsed.length)
  )
    throw new Error("Invalid Engine public run-end breaker usage.");
  if (
    view.run?.accessServerOverride !== undefined &&
    !view.servers.some((server) => server.id === view.run!.accessServerOverride)
  ) {
    throw new Error("Invalid Engine public run access destination.");
  }
  if (
    (view.run?.pendingSequenceRunCount !== undefined &&
      (!Number.isSafeInteger(view.run.pendingSequenceRunCount) ||
        view.run.pendingSequenceRunCount < 0)) ||
    (view.run?.followupRunOpportunity !== undefined &&
      view.run.followupRunOpportunity !== "after_run" &&
      view.run.followupRunOpportunity !== "after_successful_run")
  )
    throw new Error("Invalid Engine public follow-up run opportunity.");
  if (
    view.own.installRezOnlyCredits !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(view.own.installRezOnlyCredits) ||
      view.own.installRezOnlyCredits < 0 ||
      view.own.installRezOnlyCredits > view.own.credits)
  )
    throw new Error("Invalid Engine Corp install/rez-only credit pool.");
  if (
    view.opponent.installRezOnlyCredits !== undefined &&
    (view.side !== "runner" ||
      !Number.isSafeInteger(view.opponent.installRezOnlyCredits) ||
      view.opponent.installRezOnlyCredits < 0 ||
      view.opponent.installRezOnlyCredits > view.opponent.credits)
  )
    throw new Error(
      "Invalid Engine visible Corp install/rez-only credit pool.",
    );
  const classicDeflection = view.run?.classicDeflectionQuote;
  if (classicDeflection) {
    const continuation = view.legalActions.find(
      (action) =>
        action.actionId === classicDeflection.actionId &&
        action.type === "continue_run" &&
        action.expiresAtStateVersion === view.stateVersion &&
        action.payload?.encounterContinue === true &&
        (action.encounterRemainingSubroutineIds === undefined ||
          action.encounterRemainingSubroutineIds.includes(
            classicDeflection.subroutineId,
          )) &&
        action.encounterSubroutineIds?.[
          classicDeflection.prefix?.subroutineIds.length ?? 0
        ] === classicDeflection.subroutineId,
    );
    if (
      view.side !== "runner" ||
      classicDeflection.stateVersion !== view.stateVersion ||
      classicDeflection.sourceIceInstanceId !==
        view.run?.encounteredIce?.instanceId ||
      !continuation ||
      (classicDeflection.prefix !== undefined &&
        (classicDeflection.prefix.subroutineIds.length === 0 ||
          classicDeflection.prefix.subroutineIds.some(
            (id, index) => continuation.encounterSubroutineIds?.[index] !== id,
          ) ||
          !isNonNegativeSafeInteger(classicDeflection.prefix.runnerCredits) ||
          classicDeflection.prefix.runnerCredits > view.own.credits ||
          !isNonNegativeSafeInteger(classicDeflection.prefix.corpCredits))) ||
      !Number.isSafeInteger(classicDeflection.costCredits) ||
      classicDeflection.costCredits < 0 ||
      classicDeflection.destinations.length === 0 ||
      new Set(classicDeflection.destinations.map(({ serverId }) => serverId))
        .size !== classicDeflection.destinations.length ||
      classicDeflection.destinations.some(
        ({ serverId, entryIndex, board }) =>
          !view.servers.some(({ id }) => id === serverId) ||
          board.servers.length !== 1 ||
          board.servers[0]?.id !== serverId ||
          board.corpCredits !==
            (classicDeflection.prefix?.corpCredits ?? view.opponent.credits) -
              classicDeflection.costCredits ||
          board.own.credits !==
            (classicDeflection.prefix?.runnerCredits ?? view.own.credits) ||
          (entryIndex !== undefined &&
            (!Number.isSafeInteger(entryIndex) ||
              entryIndex < 0 ||
              board.servers[0]?.ice[entryIndex]?.rezzed !== true)),
      )
    )
      throw new Error("Invalid Engine current deflection continuation quote.");
  }
  const corpPunishRouteQuoteSet = sanitizeCorpPunishRouteQuoteSet(view);
  if (
    view.run?.nextApproachBypassIceIds !== undefined &&
    (!Array.isArray(view.run.nextApproachBypassIceIds) ||
      new Set(view.run.nextApproachBypassIceIds).size !==
        view.run.nextApproachBypassIceIds.length ||
      view.run.nextApproachBypassIceIds.some(
        (id) =>
          typeof id !== "string" ||
          !view.servers
            .find((s) => s.id === view.run!.attackedServerId)
            ?.ice.some((ice) => ice.instanceId === id),
      ))
  )
    throw Error("Invalid Engine next-approach bypass binding.");
  if (
    view.run?.bypassFirstIceRemaining !== undefined &&
    typeof view.run.bypassFirstIceRemaining !== "boolean"
  )
    throw new Error("Invalid Engine first-encounter bypass state.");
  if (
    view.side === "runner" &&
    view.run?.pendingAutoPassIceId !== undefined &&
    (typeof view.run.pendingAutoPassIceId !== "string" ||
      !view.servers.some((server) =>
        server.ice.some(
          (ice) => ice.instanceId === view.run!.pendingAutoPassIceId,
        ),
      ))
  )
    throw new Error("Invalid Engine pending auto-pass ICE binding.");
  if (
    view.run?.encounterTaxForFutureIce !== undefined &&
    !isNonNegativeSafeInteger(view.run.encounterTaxForFutureIce)
  ) {
    throw new Error("Invalid Engine run encounter-entry tax quote.");
  }
  if (
    view.runnerNextTurnBasicClicks !== undefined &&
    !isNonNegativeSafeInteger(view.runnerNextTurnBasicClicks)
  )
    throw new Error("Invalid Engine Runner next-turn base click forecast.");
  if (
    view.runnerNextTurnCreditClicks !== undefined &&
    (!Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
      view.runnerNextTurnCreditClicks < 0)
  )
    throw new Error("Invalid Engine Runner next-turn credit-click forecast.");
  const mandatoryDraw = view.corpMandatoryBaseDrawQuote;
  const mandatoryGrossDraw = view.corpMandatoryGrossDrawCount;
  const installedDraws = view.corpInstalledDrawQuotes;
  const scoreGains = view.corpScoreCreditGainQuotes;
  const postPassPreparations = view.runnerPostPassCounterPreparations;
  if (
    postPassPreparations !== undefined &&
    (view.side !== "runner" ||
      !Array.isArray(postPassPreparations) ||
      new Set(postPassPreparations.map((q) => q?.sourceCardInstanceId)).size !==
        postPassPreparations.length ||
      postPassPreparations.some(
        (q) =>
          !validPostPassCounterPreparation(q, view.stateVersion) ||
          !view.own.gripOrHq.some(
            (c) =>
              c.known &&
              c.owner === "runner" &&
              c.controller === "runner" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ) ||
          q.targets.some(
            (target) =>
              !view.servers.some(
                (server) =>
                  server.id === target.serverId &&
                  server.ice.some(
                    (ice) =>
                      ice.instanceId === target.targetIceId &&
                      ice.known &&
                      ice.rezzed &&
                      ice.definitionId === target.after.definitionId,
                  ),
              ),
          ),
      ))
  )
    throw new Error("Invalid Engine post-pass counter preparation quote.");
  if (scoreGains !== undefined) {
    const sources = [
      ...view.own.gripOrHq,
      ...view.servers.flatMap((s) => s.root),
    ];
    if (
      view.side !== "corp" ||
      !Array.isArray(scoreGains) ||
      new Set(scoreGains.map((q) => q?.sourceCardInstanceId)).size !==
        scoreGains.length ||
      scoreGains.some(
        (q) =>
          !validCorpScoreCreditGainQuote(q, view.stateVersion) ||
          !sources.some(
            (c) =>
              c.known &&
              c.type === "agenda" &&
              c.owner === "corp" &&
              c.controller === "corp" &&
              c.instanceId === q.sourceCardInstanceId &&
              c.definitionId === q.sourceDefinitionId,
          ),
      )
    )
      throw new Error("Invalid Engine Corp score credit gain quote.");
  }
  if (
    installedDraws !== undefined &&
    (view.side !== "corp" ||
      !Array.isArray(installedDraws) ||
      installedDraws.some(
        (q) => !q || !validCorpInstalledDrawQuote(q, view.stateVersion),
      ))
  )
    throw new Error("Invalid Engine Corp installed draw horizon quote.");
  if (
    mandatoryDraw !== undefined &&
    (view.side !== "corp" ||
      !isNonNegativeSafeInteger(mandatoryDraw.virusDrawCount) ||
      !isNonNegativeSafeInteger(mandatoryDraw.baseCount) ||
      mandatoryDraw.baseCount <= mandatoryDraw.virusDrawCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory base draw quote.");
  }
  if (
    mandatoryGrossDraw !== undefined &&
    (view.side !== "corp" ||
      !mandatoryDraw ||
      !isNonNegativeSafeInteger(mandatoryGrossDraw) ||
      mandatoryGrossDraw < mandatoryDraw.baseCount)
  ) {
    throw new Error("Invalid Engine Corp mandatory gross draw count.");
  }
  const futureCorpClicks = view.own.corpFutureFlexibleClicks;
  if (
    futureCorpClicks !== undefined &&
    (view.side !== "corp" ||
      !Array.isArray(futureCorpClicks) ||
      futureCorpClicks.length !== 2 ||
      !futureCorpClicks.every(isNonNegativeSafeInteger))
  ) {
    throw new Error("Invalid Engine Corp future flexible-click forecast.");
  }
  const creditGainDebt = view.own.corpCreditGainDebt;
  if (
    creditGainDebt !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(creditGainDebt) ||
      creditGainDebt <= 0)
  ) {
    throw new Error("Invalid Engine Corp credit-gain debt.");
  }
  const obligation = view.own.corpEndTurnCreditObligation;
  if (
    obligation !== undefined &&
    (view.side !== "corp" ||
      !Number.isSafeInteger(obligation.creditsDue) ||
      obligation.creditsDue <= 0 ||
      obligation.expiresAtStateVersion !== view.stateVersion ||
      obligation.deadline !== "end_of_corp_turn" ||
      obligation.consequence !== "lose_game")
  ) {
    throw new Error("Invalid current Corp end-turn credit obligation quote.");
  }
  return {
    side: view.side,
    stateVersion: view.stateVersion,
    ...(tagReceiptDamage
      ? { runnerTagReceiptDamageQuote: tagReceiptDamage }
      : {}),

    rulesFormatId: view.rulesFormatId,
    rulesFormatRevision: view.rulesFormatRevision,
    ...(postPassPreparations
      ? {
          runnerPostPassCounterPreparations: postPassPreparations.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            capabilityId: q.capabilityId,
            stateVersion: q.stateVersion,
            condition: q.condition,
            price: q.price,
            amount: q.amount,
            counterType: q.counterType,
            targets: q.targets.map((t) => ({
              serverId: t.serverId,
              targetIceId: t.targetIceId,
              after: sanitizeVisibleCardWithOptions(t.after, {
                allowEncounteredIceRunQuote: true,
              }),
            })),
          })),
        }
      : {}),
    ...(scoreGains
      ? {
          corpScoreCreditGainQuotes: scoreGains.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            ...(q.complete
              ? { complete: true as const, amount: q.amount }
              : { complete: false as const, reason: q.reason }),
          })),
        }
      : {}),
    ...(installedDraws
      ? {
          corpInstalledDrawQuotes: installedDraws.map((q) => ({
            sourceCardInstanceId: q.sourceCardInstanceId,
            sourceDefinitionId: q.sourceDefinitionId,
            capabilityKey: q.capabilityKey,
            stateVersion: q.stateVersion,
            assumption: q.assumption,
            baseDrawCount: q.baseDrawCount,
            grossDrawCount: q.grossDrawCount,
            rdCardsReturnedAfterDrawCount: q.rdCardsReturnedAfterDrawCount,
            netRdConsumption: q.netRdConsumption,
            nextMandatoryBaseDrawCount: q.nextMandatoryBaseDrawCount,
            nextMandatoryGrossDrawCount: q.nextMandatoryGrossDrawCount,
            requiredRdCount: q.requiredRdCount,
          })),
        }
      : {}),
    ...(mandatoryDraw
      ? {
          corpMandatoryBaseDrawQuote: {
            baseCount: mandatoryDraw.baseCount,
            virusDrawCount: mandatoryDraw.virusDrawCount,
          },
        }
      : {}),
    ...(mandatoryGrossDraw === undefined
      ? {}
      : { corpMandatoryGrossDrawCount: mandatoryGrossDraw }),
    ...(view.runnerNextTurnBasicClicks !== undefined
      ? { runnerNextTurnBasicClicks: view.runnerNextTurnBasicClicks }
      : {}),
    ...(view.runnerNextTurnCreditClicks !== undefined
      ? { runnerNextTurnCreditClicks: view.runnerNextTurnCreditClicks }
      : {}),
    ...(view.runnerNextRunBadPublicityCredits !== undefined
      ? {
          runnerNextRunBadPublicityCredits:
            view.runnerNextRunBadPublicityCredits,
        }
      : {}),
    traceRulesProfile: view.traceRulesProfile ?? "modern_open",
    ...(view.turnSerial !== undefined ? { turnSerial: view.turnSerial } : {}),
    timingPoint: view.timingPoint,
    activeSide: view.activeSide,
    phase: view.phase,
    ...(traceWithoutBoost
      ? {
          trace: {
            ...traceWithoutBoost,
            ...(traceExitBidQuote
              ? { runnerExitBidQuote: traceExitBidQuote }
              : {}),
            ...(startBoostQuote ? { startBoostQuote } : {}),
            ...(startReactionQuote
              ? {
                  startReactionQuote: {
                    ...startReactionQuote,
                    linkPayments: startReactionQuote.linkPayments.complete
                      ? {
                          complete: true,
                          options: startReactionQuote.linkPayments.options.map(
                            (p) => ({
                              optionIds: p.optionIds.slice(),
                              linkBonus: p.linkBonus,
                              after: sanitizeRunnerRunContinuationBoard(
                                p.after,
                                startReactionQuote.stateVersion,
                              ),
                            }),
                          ),
                        }
                      : startReactionQuote.linkPayments,
                  },
                }
              : {}),
          },
        }
      : {}),
    own: {
      identity: sanitizeVisibleCard(view.own.identity),
      credits: view.own.credits,
      ...(view.side === "corp" && view.own.installRezOnlyCredits !== undefined
        ? { installRezOnlyCredits: view.own.installRezOnlyCredits }
        : {}),
      ...(futureCorpClicks
        ? {
            corpFutureFlexibleClicks: [...futureCorpClicks] as [number, number],
          }
        : {}),
      ...(creditGainDebt !== undefined
        ? { corpCreditGainDebt: creditGainDebt }
        : {}),
      ...(obligation
        ? {
            corpEndTurnCreditObligation: {
              creditsDue: obligation.creditsDue,
              expiresAtStateVersion: obligation.expiresAtStateVersion,
              deadline: obligation.deadline,
              consequence: obligation.consequence,
            },
          }
        : {}),
      clicks: view.own.clicks,
      agendaPoints: view.own.agendaPoints,
      gripOrHq: view.own.gripOrHq.map((card) =>
        sanitizeVisibleCardWithOptions(card, {
          allowCorpCounterBankPreparationQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp",
          expectedCorpCounterBankLocation: "corp_hq",
          expectedCorpCounterBankStateVersion: view.stateVersion,
        }),
      ),
      stackOrRdCount: view.own.stackOrRdCount,
      heapOrArchives: view.own.heapOrArchives.map(sanitizeVisibleCard),
      scoreArea: view.own.scoreArea.map(sanitizeVisibleCard),
      ...(view.own.rig
        ? {
            rig: view.own.rig.map((card) =>
              sanitizeVisibleCardWithOptions(card, {
                allowRunnerPaymentSupport: view.side === "runner",
              }),
            ),
          }
        : {}),
      ...(view.own.memoryUsed !== undefined
        ? { memoryUsed: view.own.memoryUsed }
        : {}),
      ...(view.own.memoryLimit !== undefined
        ? { memoryLimit: view.own.memoryLimit }
        : {}),
      maxHandSize: view.own.maxHandSize,
      ...(view.own.coreDamage !== undefined
        ? { coreDamage: view.own.coreDamage }
        : {}),
      tags: view.own.tags,
      ...(view.own.freeNetOrCoreDamagePreventionRemaining !== undefined
        ? {
            freeNetOrCoreDamagePreventionRemaining:
              view.own.freeNetOrCoreDamagePreventionRemaining,
          }
        : {}),
      ...(view.own.runnerTraceSupportQuote
        ? {
            runnerTraceSupportQuote: sanitizeRunnerTraceSupportQuote(
              view.own.runnerTraceSupportQuote,
            ),
          }
        : {}),
      ...(view.side === "runner" &&
      typeof view.own.runnerHqAccessBonus === "number" &&
      Number.isSafeInteger(view.own.runnerHqAccessBonus) &&
      view.own.runnerHqAccessBonus >= 0
        ? { runnerHqAccessBonus: view.own.runnerHqAccessBonus }
        : {}),
      ...(view.own.availableBadPublicityRunCredits !== undefined
        ? {
            availableBadPublicityRunCredits:
              view.own.availableBadPublicityRunCredits,
          }
        : {}),
    },
    opponent: {
      identity: sanitizeVisibleCard(view.opponent.identity),
      credits: view.opponent.credits,
      ...(view.side === "runner" &&
      view.opponent.installRezOnlyCredits !== undefined
        ? { installRezOnlyCredits: view.opponent.installRezOnlyCredits }
        : {}),
      clicks: view.opponent.clicks,
      agendaPoints: view.opponent.agendaPoints,
      tags: view.opponent.tags,
      handCount: view.opponent.handCount,
      maxHandSize: view.opponent.maxHandSize,
      ...(view.opponent.coreDamage !== undefined
        ? { coreDamage: view.opponent.coreDamage }
        : {}),
      deckCount: view.opponent.deckCount,
      discardCount: view.opponent.discardCount,
      ...(view.side === "corp" && view.opponent.discardCards !== undefined
        ? { discardCards: view.opponent.discardCards.map(sanitizeVisibleCard) }
        : {}),
      scoreArea: view.opponent.scoreArea.map(sanitizeVisibleCard),
      ...(view.opponent.rig
        ? { rig: view.opponent.rig.map(sanitizeVisibleCard) }
        : {}),
      ...(view.opponent.memoryUsed !== undefined
        ? { memoryUsed: view.opponent.memoryUsed }
        : {}),
      ...(view.opponent.memoryLimit !== undefined
        ? { memoryLimit: view.opponent.memoryLimit }
        : {}),
    },
    servers: view.servers.map((server) => ({
      id: server.id,
      label: server.label,
      ...(view.side === "corp"
        ? sanitizeCorpRemoteRezPlanningFields(server, view.stateVersion)
        : {}),
      ...(view.side === "corp" &&
      isRemoteServerId(server.id) &&
      server.corpAgendaRootPlacement?.serverId === server.id &&
      server.corpAgendaRootPlacement.stateVersion === view.stateVersion &&
      typeof server.corpAgendaRootPlacement.canReceiveAgenda === "boolean"
        ? {
            corpAgendaRootPlacement: {
              serverId: server.id,
              stateVersion: view.stateVersion,
              canReceiveAgenda: server.corpAgendaRootPlacement.canReceiveAgenda,
            },
          }
        : {}),
      ...(view.side === "corp" &&
      server.id === "archives" &&
      Array.isArray(server.corpArchivesFixedRezComposition?.iceOrder) &&
      (server.corpArchivesFixedRezComposition.rezCreditCeiling === undefined ||
        Number.isSafeInteger(
          server.corpArchivesFixedRezComposition.rezCreditCeiling,
        ))
        ? {
            corpArchivesFixedRezComposition: {
              stateVersion: server.corpArchivesFixedRezComposition.stateVersion,
              iceOrder: [...server.corpArchivesFixedRezComposition.iceOrder],
              ...(server.corpArchivesFixedRezComposition.rezCreditCeiling !==
              undefined
                ? {
                    rezCreditCeiling:
                      server.corpArchivesFixedRezComposition.rezCreditCeiling,
                  }
                : {}),
            },
          }
        : {}),
      ...(view.side === "corp" && server.corpAdvancePlanQuote
        ? {
            corpAdvancePlanQuote: sanitizeCorpAdvancePlanQuote(
              server.corpAdvancePlanQuote,
              server.id,
              view.stateVersion,
            ),
          }
        : {}),
      ...(view.side === "runner" && server.runnerScoringRemoteTrashQuote
        ? {
            runnerScoringRemoteTrashQuote:
              sanitizeRunnerScoringRemoteTrashQuote(
                server.runnerScoringRemoteTrashQuote,
                server,
                view.stateVersion,
              ),
          }
        : {}),
      ...(view.side === "runner" && server.runnerAgendaStealCostQuote
        ? {
            runnerAgendaStealCostQuote: sanitizeRunnerServerStealCostQuote(
              server.runnerAgendaStealCostQuote,
              server.id,
              view.stateVersion,
            ),
          }
        : {}),
      ice: server.ice.map((card) =>
        sanitizeVisibleCardWithOptions(card, {
          allowRunnerKnownIceRezQuotes:
            view.side === "runner" &&
            card.runnerKnownIceRezQuotes === true &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp" &&
            card.type === "ice" &&
            card.rezzed === false,
          allowCorpRezCostQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp" &&
            card.type === "ice",
          allowCorpPostRezRunQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp" &&
            card.type === "ice" &&
            card.rezzed === false,
          expectedCorpRezServerId: server.id,
          expectedCorpRezStateVersion: view.stateVersion,
        }),
      ),
      root: server.root.map((card) =>
        sanitizeVisibleCardWithOptions(card, {
          allowRunnerAgendaStealCostQuote: view.side === "runner",
          expectedRunnerStealServerId: server.id,
          expectedRunnerStealStateVersion: view.stateVersion,
          allowCorpScoreContinuationQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp" &&
            card.type === "agenda",
          expectedCorpScoreServerId: server.id,
          expectedCorpScoreStateVersion: view.stateVersion,
          allowCorpCounterBankPreparationQuote:
            view.side === "corp" &&
            card.known &&
            card.owner === "corp" &&
            card.controller === "corp",
          expectedCorpCounterBankLocation: "installed_root",
          expectedCorpCounterBankServerId: server.id,
          expectedCorpCounterBankStateVersion: view.stateVersion,
        }),
      ),
      ...(server.counterDisplays
        ? {
            counterDisplays: server.counterDisplays.map(sanitizeCounterDisplay),
          }
        : {}),
      ...(server.statuses
        ? { statuses: server.statuses.map((status) => ({ ...status })) }
        : {}),
    })),
    ...(view.specialZones
      ? {
          specialZones: {
            setAside: view.specialZones.setAside.map(sanitizeVisibleCard),
            removedFromGame:
              view.specialZones.removedFromGame.map(sanitizeVisibleCard),
            setAsideCount: view.specialZones.setAsideCount,
            removedFromGameCount: view.specialZones.removedFromGameCount,
          },
        }
      : {}),
    ...(view.side === "corp" && view.corpCentralAccessQuotes
      ? {
          corpCentralAccessQuotes: view.corpCentralAccessQuotes.map(
            (quote) => ({
              serverId: quote.serverId,
              stateVersion: quote.stateVersion,
              complete: quote.complete,
              effectiveAccessCount: quote.effectiveAccessCount,
              isMultiaccess: quote.isMultiaccess,
              sourceDefinitionIds: quote.sourceDefinitionIds.slice(),
              serverBoundEffects: quote.serverBoundEffects.map((effect) => ({
                id: effect.id,
                kind: effect.kind,
                serverId: effect.serverId,
                counterKind: effect.counterKind,
                formula: effect.formula,
                sourceDefinitionId: effect.sourceDefinitionId,
                counterCount: effect.counterCount,
                additionalAccessCount: effect.additionalAccessCount,
              })),
            }),
          ),
        }
      : {}),
    ...(view.side === "corp" && view.corpCurrentCentralAccessQuote
      ? {
          corpCurrentCentralAccessQuote: {
            stateVersion: view.corpCurrentCentralAccessQuote.stateVersion,
            runId: view.corpCurrentCentralAccessQuote.runId,
            serverId: view.corpCurrentCentralAccessQuote.serverId,
            accessCount: view.corpCurrentCentralAccessQuote.accessCount,
          },
        }
      : {}),
    ...(corpPunishRouteQuoteSet ? { corpPunishRouteQuoteSet } : {}),
    ...(view.run
      ? {
          run: {
            ...(view.run.runId ? { runId: view.run.runId } : {}),
            ...(agendaImpactQuote ? { agendaImpactQuote } : {}),
            ...(view.side === "corp" &&
            knownAgendaStealCredits !== undefined &&
            knownAgendaStealCredits.runId === view.run.runId &&
            knownAgendaStealCredits.stateVersion === view.stateVersion &&
            knownAgendaStealCredits.serverId ===
              (view.run.breach?.serverId ??
                view.run.accessServerOverride ??
                view.run.attackedServerId) &&
            Number.isSafeInteger(knownAgendaStealCredits.credits) &&
            knownAgendaStealCredits.credits >= 0
              ? {
                  corpKnownAgendaStealCreditCeiling: {
                    runId: knownAgendaStealCredits.runId,
                    stateVersion: knownAgendaStealCredits.stateVersion,
                    serverId: knownAgendaStealCredits.serverId,
                    credits: knownAgendaStealCredits.credits,
                  },
                }
              : {}),
            ...(view.run.pendingSequenceRunCount !== undefined
              ? { pendingSequenceRunCount: view.run.pendingSequenceRunCount! }
              : {}),
            ...(view.run.followupRunOpportunity === "after_run" ||
            view.run.followupRunOpportunity === "after_successful_run"
              ? { followupRunOpportunity: view.run.followupRunOpportunity }
              : {}),
            attackedServerId: view.run.attackedServerId,
            ...(view.run.successfulServerId
              ? { successfulServerId: view.run.successfulServerId }
              : {}),
            ...(classicDeflection
              ? {
                  classicDeflectionQuote: {
                    stateVersion: classicDeflection.stateVersion,
                    actionId: classicDeflection.actionId,
                    sourceIceInstanceId: classicDeflection.sourceIceInstanceId,
                    subroutineId: classicDeflection.subroutineId,
                    ...(classicDeflection.prefix
                      ? {
                          prefix: {
                            subroutineIds: [
                              ...classicDeflection.prefix.subroutineIds,
                            ],
                            runnerCredits:
                              classicDeflection.prefix.runnerCredits,
                            corpCredits: classicDeflection.prefix.corpCredits,
                          },
                        }
                      : {}),
                    costCredits: classicDeflection.costCredits,
                    destinations: classicDeflection.destinations.map(
                      ({ serverId, entryIndex, board }) => ({
                        serverId,
                        ...(entryIndex !== undefined ? { entryIndex } : {}),
                        board: sanitizeRunnerRunContinuationBoard(
                          board,
                          view.stateVersion,
                        ),
                      }),
                    ),
                  },
                }
              : {}),
            ...(view.side === "runner" &&
            view.run.successfulRunSpendCreditsToDeny === true
              ? { successfulRunSpendCreditsToDeny: true as const }
              : {}),
            ...(fortTrash
              ? {
                  successfulRunFortIceTrashQuote: {
                    schemaVersion: fortTrash.schemaVersion,
                    runId: fortTrash.runId,
                    stateVersion: fortTrash.stateVersion,
                    serverId: fortTrash.serverId,
                    sourceCardInstanceId: fortTrash.sourceCardInstanceId,
                    rezzedIceCount: fortTrash.rezzedIceCount,
                    tagsAdded: fortTrash.tagsAdded,
                  },
                }
              : {}),
            ...(view.run.pendingAutoPassIceId
              ? { pendingAutoPassIceId: view.run.pendingAutoPassIceId }
              : {}),
            ...(view.run.nextApproachBypassIceIds !== undefined
              ? {
                  nextApproachBypassIceIds: [
                    ...view.run.nextApproachBypassIceIds,
                  ],
                }
              : {}),
            ...(view.run.bypassFirstIceRemaining !== undefined
              ? { bypassFirstIceRemaining: view.run.bypassFirstIceRemaining }
              : {}),
            ...(view.run.hasPassedIce === true
              ? { hasPassedIce: true as const }
              : {}),
            ...(view.run.accessServerOverride !== undefined
              ? { accessServerOverride: view.run.accessServerOverride }
              : {}),
            ...(runEndTrashUsed !== undefined
              ? { runEndTrashUsedBreakerIdsThisRun: runEndTrashUsed.slice() }
              : {}),
            ...(postPassTrashCheckUsed !== undefined
              ? {
                  postPassTrashCheckUsedBreakerIdsThisEncounter:
                    postPassTrashCheckUsed.slice(),
                }
              : {}),
            phase: view.run.phase,
            ...(view.run.position
              ? { position: structuredClone(view.run.position) }
              : {}),
            ...(view.run.approachedIce &&
            view.side === "runner" &&
            view.run.phase === "approach_ice" &&
            view.timingPoint === "run.approach_ice" &&
            view.run.position?.kind === "ice" &&
            view.run.approachedIce.known === true &&
            view.servers.find((s) => s.id === view.run!.attackedServerId)?.ice[
              view.run.position.iceIndex
            ]?.instanceId === view.run.approachedIce.instanceId &&
            view.legalActions.some(
              (a) =>
                a.payload?.approachIceExposeViewDecision === "finish" &&
                a.payload.iceId === view.run!.approachedIce!.instanceId &&
                a.expiresAtStateVersion === view.stateVersion,
            )
              ? {
                  approachedIce: sanitizeVisibleCardWithOptions(
                    view.run.approachedIce,
                    {
                      allowCorpRezCostQuote: true,
                      allowCorpPostRezRunQuote: true,
                      expectedCorpRezServerId: view.run.attackedServerId,
                      expectedCorpRezStateVersion: view.stateVersion,
                    },
                  ),
                }
              : {}),
            ...(view.run.encounteredIce
              ? {
                  encounteredIce: sanitizeVisibleCardWithOptions(
                    view.run.encounteredIce,
                    {
                      allowEncounteredIceRunQuote: true,
                      allowCorpRezCostQuote: view.side === "corp",
                      expectedCorpRezServerId: view.run.attackedServerId,
                      expectedCorpRezStateVersion: view.stateVersion,
                    },
                  ),
                }
              : {}),
            ...(view.run.accessedCard
              ? { accessedCard: sanitizeVisibleCard(view.run.accessedCard) }
              : {}),
            ...(view.run.breach
              ? {
                  breach: {
                    breachId: view.run.breach.breachId,
                    serverId: view.run.breach.serverId,
                    currentIndex: view.run.breach.currentIndex,
                    remainingCount: view.run.breach.remainingCount,
                    completed: view.run.breach.completed,
                  },
                }
              : {}),
            ...(view.run.badPublicityCredits !== undefined
              ? { badPublicityCredits: view.run.badPublicityCredits }
              : {}),
            ...(view.run.runnerRunTemporaryCredits
              ? {
                  runnerRunTemporaryCredits: {
                    ...view.run.runnerRunTemporaryCredits,
                  },
                }
              : {}),
            ...(view.run.unpreventableCoreDamageAtRunEnd
              ? {
                  unpreventableCoreDamageAtRunEnd: {
                    ...view.run.unpreventableCoreDamageAtRunEnd,
                  },
                }
              : {}),
            ...(view.run.runTraceLinkBonus !== undefined
              ? { runTraceLinkBonus: view.run.runTraceLinkBonus }
              : {}),
            ...(view.run.corpRezCostSurcharge
              ? {
                  corpRezCostSurcharge: {
                    ...view.run.corpRezCostSurcharge,
                  },
                }
              : {}),
            ...(view.run.eventApproachIceExposeBeforeRez
              ? { eventApproachIceExposeBeforeRez: true }
              : {}),
            ...(view.run.prohibitNoisyIcebreakers
              ? { prohibitNoisyIcebreakers: true }
              : {}),
            ...(view.run.nextEncounterNoBreakSubroutines === true
              ? { nextEncounterNoBreakSubroutines: true }
              : {}),
            ...(view.run.encounterTaxForFutureIce !== undefined
              ? { encounterTaxForFutureIce: view.run.encounterTaxForFutureIce }
              : {}),
            ...(view.run.noBreakSubroutinesActive === true
              ? { noBreakSubroutinesActive: true }
              : {}),
            ...(view.run.afterEncounterJackOut
              ? { afterEncounterJackOut: { ...view.run.afterEncounterJackOut } }
              : {}),
            ...(view.run.runnerCreditGainOnCorpRez !== undefined
              ? {
                  runnerCreditGainOnCorpRez: view.run.runnerCreditGainOnCorpRez,
                }
              : {}),
            ...(view.run.damagePreventionPool
              ? { damagePreventionPool: { ...view.run.damagePreventionPool } }
              : {}),
            successful: view.run.successful,
          },
        }
      : {}),
    ...(view.deckMetadata
      ? {
          deckMetadata: {
            own: { ...view.deckMetadata.own },
            opponent: { ...view.deckMetadata.opponent },
          },
        }
      : {}),
    ...(view.pendingChoice
      ? {
          pendingChoice: sanitizeVisibleChoiceRequest(
            view.pendingChoice,
            view.run,
            view.stateVersion,
            view.side,
            view.own.credits,
            view.own.agendaPoints,
            view.own.scoreArea,
            view.own.gripOrHq,
            view.own.rig ?? [],
            view.servers,
          ),
        }
      : {}),
    publicEvents,
    legalActions: deferredNormalAdvanceActions(view.legalActions).map(
      sanitizeLegalAction,
    ),
    winner: view.winner,
    agendaPointsToWin: view.agendaPointsToWin,
    ...(view.gameEndReason ? { gameEndReason: view.gameEndReason } : {}),
  };
}

export function sanitizeCorpPunishRouteQuoteSet(
  view: PlayerView,
): CorpPunishRouteQuoteSet | undefined {
  return sanitizeCurrentCorpPunishQuoteSet(view, sanitizeLegalAction);
}

function sanitizeProgramReserve(
  value: NonNullable<VisibleCard["programReserve"]>,
) {
  if (
    !isNonEmptyString(value.sourceCardId) ||
    !Number.isSafeInteger(value.preparedTurnSerial) ||
    value.preparedTurnSerial < 0
  )
    throw Error("invalid_program_reserve_view");
  return {
    sourceCardId: value.sourceCardId,
    preparedTurnSerial: value.preparedTurnSerial,
  };
}

function sanitizeVisibleCard(card: VisibleCard): VisibleCard {
  return sanitizeVisibleCardWithOptions(card);
}

function sanitizeCorpAdvancePlanQuote(
  quote: NonNullable<PlayerView["servers"][number]["corpAdvancePlanQuote"]>,
  serverId: PlayerView["servers"][number]["id"],
  stateVersion: number,
) {
  const integer = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (
    quote.schemaVersion !== "corp-basic-advance-plan-v1" ||
    quote.serverId !== serverId ||
    quote.stateVersion !== stateVersion ||
    !Array.isArray(quote.basicCreditCosts) ||
    quote.basicCreditCosts.length !== 12 ||
    !quote.basicCreditCosts.every(integer) ||
    !Array.isArray(quote.assumedActiveSourceCardIds) ||
    !quote.assumedActiveSourceCardIds.every(
      (id) => typeof id === "string" && id.length > 0,
    ) ||
    !Array.isArray(quote.rewards) ||
    new Set(quote.rewards.map((r) => r.sourceCardId)).size !==
      quote.rewards.length ||
    !quote.rewards.every(
      (r) =>
        typeof r.sourceCardId === "string" &&
        r.sourceCardId.length > 0 &&
        integer(r.amount) &&
        r.amount > 0 &&
        integer(r.credits) &&
        (!r.rez ||
          (typeof r.rez.actionId === "string" &&
            r.rez.actionId.length > 0 &&
            integer(r.rez.credits))),
    )
  )
    throw Error("corp_basic_advance_plan_quote_invalid");
  return {
    schemaVersion: quote.schemaVersion,
    serverId,
    stateVersion,
    basicCreditCosts: [...quote.basicCreditCosts],
    assumedActiveSourceCardIds: [...quote.assumedActiveSourceCardIds],
    rewards: quote.rewards.map((r) => ({
      sourceCardId: r.sourceCardId,
      amount: r.amount,
      credits: r.credits,
      ...(r.rez
        ? { rez: { actionId: r.rez.actionId, credits: r.rez.credits } }
        : {}),
    })),
  };
}

function sanitizeRunnerScoringRemoteTrashQuote(
  quote: NonNullable<
    PlayerView["servers"][number]["runnerScoringRemoteTrashQuote"]
  >,
  server: PlayerView["servers"][number],
  stateVersion: number,
) {
  const known = new Set(
    server.root.filter((card) => card.known).map((card) => card.instanceId),
  );
  if (
    quote.serverId !== server.id ||
    quote.stateVersion !== stateVersion ||
    !quote.alternatives.some(
      (line) =>
        line.removedSourceIds.length === 0 && line.runnerCreditCost === 0,
    ) ||
    quote.alternatives.some(
      (line) =>
        !Number.isSafeInteger(line.runnerCreditCost) ||
        line.runnerCreditCost < 0 ||
        !Number.isSafeInteger(line.maxAdvancement) ||
        line.maxAdvancement < 0 ||
        new Set(line.removedSourceIds).size !== line.removedSourceIds.length ||
        line.removedSourceIds.some((id) => !known.has(id)),
    )
  )
    throw Error("runner_scoring_remote_trash_quote_invalid");
  return {
    serverId: quote.serverId,
    stateVersion: quote.stateVersion,
    alternatives: quote.alternatives.map((line) => ({
      removedSourceIds: [...line.removedSourceIds],
      runnerCreditCost: line.runnerCreditCost,
      maxAdvancement: line.maxAdvancement,
    })),
  };
}

function sanitizeRunnerServerStealCostQuote(
  quote: NonNullable<
    PlayerView["servers"][number]["runnerAgendaStealCostQuote"]
  >,
  serverId: PlayerView["servers"][number]["id"],
  stateVersion: number,
) {
  if (
    quote.serverId !== serverId ||
    quote.stateVersion !== stateVersion ||
    quote.complete !== true ||
    !Number.isSafeInteger(quote.minimumCreditCost) ||
    quote.minimumCreditCost < 0
  )
    throw new Error("Invalid Engine public server steal-cost quote.");
  return {
    serverId,
    stateVersion,
    minimumCreditCost: quote.minimumCreditCost,
    complete: true as const,
  };
}

function sanitizeVisibleRandomRunStrength(
  card: VisibleCard,
): VisibleCard["randomRunStrengthState"] {
  const state = card.randomRunStrengthState;
  if (!card.known || state === undefined) return undefined;
  if (state?.status === "unresolved") return { status: "unresolved" };
  if (
    state?.status === "resolved" &&
    Number.isSafeInteger(state.actualStrength) &&
    state.actualStrength >= 0 &&
    Number.isSafeInteger(state.currentStrengthAdjustment) &&
    Number.isSafeInteger(card.strength) &&
    card.strength === state.actualStrength + state.currentStrengthAdjustment
  ) {
    return {
      status: "resolved",
      actualStrength: state.actualStrength,
      currentStrengthAdjustment: state.currentStrengthAdjustment,
    };
  }
  throw new Error("Invalid public run-start random breaker strength.", {
    cause: {
      code: "invalid_public_random_run_strength",
      owner: "ai.input-dto.sanitizeVisibleRandomRunStrength",
      cardInstanceId: card.instanceId,
      strength: card.strength,
      status: state?.status,
    },
  });
}

function sanitizeVisibleCardWithOptions(
  card: VisibleCard,
  options: {
    allowRunnerPaymentSupport?: boolean;
    allowRunnerAgendaStealCostQuote?: boolean;
    expectedRunnerStealServerId?: PlayerView["servers"][number]["id"];
    expectedRunnerStealStateVersion?: number;
    allowCorpRezCostQuote?: boolean;
    allowCorpPostRezRunQuote?: boolean;
    allowRunnerKnownIceRezQuotes?: boolean;
    expectedCorpRezServerId?: PlayerView["servers"][number]["id"];
    expectedCorpRezStateVersion?: number;
    allowCorpScoreContinuationQuote?: boolean;
    expectedCorpScoreServerId?: PlayerView["servers"][number]["id"];
    expectedCorpScoreStateVersion?: number;
    allowCorpCounterBankPreparationQuote?: boolean;
    allowEncounteredIceRunQuote?: boolean;
    expectedCorpCounterBankLocation?: "corp_hq" | "installed_root";
    expectedCorpCounterBankServerId?: PlayerView["servers"][number]["id"];
    expectedCorpCounterBankStateVersion?: number;
  } = {},
): VisibleCard {
  if (card.maintenance !== undefined && card.maintenance !== true)
    throw Error("invalid_maintenance_marker");
  const randomRunStrengthState = sanitizeVisibleRandomRunStrength(card);
  const effectiveRunQuote = card.effectiveRunQuote;
  const effectivePostRezRunQuote = card.effectivePostRezRunQuote;
  const effectiveRezCostQuote = card.effectiveRezCostQuote;
  const effectiveRezResourceExchangeQuote =
    card.effectiveRezResourceExchangeQuote;
  const rawEncounterQuotes =
    options.allowCorpRezCostQuote === true
      ? (card.currentEncounterDefenseQuotes ?? [])
      : [];
  if (
    rawEncounterQuotes.some(
      (entry) =>
        entry.kind !== "add_end_the_run" &&
        entry.kind !== "ice_strength" &&
        entry.kind !== "ice_strength_protection" &&
        entry.kind !== "ice_subroutine_augmentation",
    )
  )
    throw new Error("invalid_current_encounter_defense_quote_kind");
  const strengthEncounterQuotes = rawEncounterQuotes
    .filter(
      (entry) =>
        entry.kind === "ice_strength" ||
        entry.kind === "ice_strength_protection" ||
        entry.kind === "ice_subroutine_augmentation",
    )
    .map((entry) => {
      const q = validateCurrentEncounterStrengthQuote(entry);
      if (
        q.targetIceInstanceId !== card.instanceId ||
        q.targetDefinitionId !== card.definitionId ||
        q.targetServerId !== options.expectedCorpRezServerId ||
        q.stateVersion !== options.expectedCorpRezStateVersion
      )
        throw new Error("invalid_current_encounter_strength_target_binding");
      return q;
    });
  const endRunEncounterQuotes =
    options.allowCorpRezCostQuote === true
      ? (card.currentEncounterDefenseQuotes ?? [])
          .filter(
            (
              entry,
            ): entry is Extract<
              VisibleCorpEncounterDefenseQuote,
              { kind: "add_end_the_run" }
            > => entry.kind === "add_end_the_run",
          )
          .filter(
            (entry) =>
              typeof entry.actionId === "string" &&
              entry.actionId.length > 0 &&
              Number.isSafeInteger(entry.creditCost) &&
              entry.creditCost >= 0 &&
              Number.isSafeInteger(entry.existingUnbrokenEndTheRunCount) &&
              entry.existingUnbrokenEndTheRunCount >= 0 &&
              entry.exchange.context === "installed" &&
              entry.exchange.cardId === card.instanceId &&
              entry.exchange.targetServerId ===
                options.expectedCorpRezServerId &&
              entry.exchange.projectedServerId ===
                options.expectedCorpRezServerId &&
              entry.exchange.expiresAtStateVersion ===
                options.expectedCorpRezStateVersion,
          )
          .map((entry) => ({
            kind: "add_end_the_run" as const,
            actionId: entry.actionId,
            creditCost: entry.creditCost,
            existingUnbrokenEndTheRunCount:
              entry.existingUnbrokenEndTheRunCount,
            exchange: sanitizeInstalledCorpIceRezResourceExchangeQuote(
              entry.exchange,
            ),
          }))
      : [];
  const currentEncounterDefenseQuotes = [
    ...endRunEncounterQuotes,
    ...strengthEncounterQuotes,
  ];
  const effectiveRezActionResourceExchangeQuotes =
    card.effectiveRezActionResourceExchangeQuotes;
  const scoreContinuationQuote = card.scoreContinuationQuote;
  const counterBankPreparationQuote = card.counterBankPreparationQuote;
  const includeEffectiveRezCostQuote =
    (options.allowCorpRezCostQuote === true ||
      options.allowRunnerKnownIceRezQuotes === true) &&
    effectiveRezCostQuote?.context === "installed" &&
    effectiveRezCostQuote.cardId === card.instanceId &&
    effectiveRezCostQuote.targetServerId === options.expectedCorpRezServerId &&
    effectiveRezCostQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezCostQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const includeEffectivePostRezRunQuote =
    (options.allowCorpPostRezRunQuote === true ||
      options.allowRunnerKnownIceRezQuotes === true) &&
    effectivePostRezRunQuote?.context === "installed_post_rez" &&
    effectivePostRezRunQuote.cardId === card.instanceId &&
    effectivePostRezRunQuote.iceDefinitionId === card.definitionId &&
    effectivePostRezRunQuote.targetServerId ===
      options.expectedCorpRezServerId &&
    effectivePostRezRunQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectivePostRezRunQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const includeEffectiveRezResourceExchangeQuote =
    options.allowCorpRezCostQuote === true &&
    effectiveRezResourceExchangeQuote?.context === "installed" &&
    effectiveRezResourceExchangeQuote.cardId === card.instanceId &&
    effectiveRezResourceExchangeQuote.targetServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezResourceExchangeQuote.projectedServerId ===
      options.expectedCorpRezServerId &&
    effectiveRezResourceExchangeQuote.expiresAtStateVersion ===
      options.expectedCorpRezStateVersion;
  const sanitizedEffectiveRezActionResourceExchangeQuotes =
    options.allowCorpRezCostQuote === true &&
    Array.isArray(effectiveRezActionResourceExchangeQuotes)
      ? effectiveRezActionResourceExchangeQuotes.flatMap((entry) => {
          if (
            typeof entry.actionId !== "string" ||
            entry.actionId.length === 0 ||
            entry.quote.context !== "installed" ||
            entry.quote.cardId !== card.instanceId ||
            entry.quote.targetServerId !== options.expectedCorpRezServerId ||
            entry.quote.projectedServerId !== options.expectedCorpRezServerId ||
            entry.quote.expiresAtStateVersion !==
              options.expectedCorpRezStateVersion
          ) {
            return [];
          }
          return [
            {
              actionId: entry.actionId,
              quote: sanitizeInstalledCorpIceRezResourceExchangeQuote(
                entry.quote,
              ),
            } satisfies VisibleCorpIceRezActionResourceExchangeQuote,
          ];
        })
      : [];
  const includeScoreContinuationQuote =
    options.allowCorpScoreContinuationQuote === true &&
    scoreContinuationQuote?.context === "installed_agenda" &&
    scoreContinuationQuote.agendaCardId === card.instanceId &&
    scoreContinuationQuote.serverId === options.expectedCorpScoreServerId &&
    scoreContinuationQuote.expiresAtStateVersion ===
      options.expectedCorpScoreStateVersion;
  const counterBankLocationMatches =
    counterBankPreparationQuote !== undefined &&
    counterBankPreparationQuote.location.kind ===
      options.expectedCorpCounterBankLocation &&
    (counterBankPreparationQuote.location.kind !== "installed_root" ||
      counterBankPreparationQuote.location.serverId ===
        options.expectedCorpCounterBankServerId);
  const includeCounterBankPreparationQuote =
    options.allowCorpCounterBankPreparationQuote === true &&
    counterBankPreparationQuote?.context === "corp_counter_bank_preparation" &&
    counterBankPreparationQuote.sourceCardId === card.instanceId &&
    counterBankPreparationQuote.expiresAtStateVersion ===
      options.expectedCorpCounterBankStateVersion &&
    counterBankLocationMatches;
  const sanitizedCounterBankPreparationQuote =
    includeCounterBankPreparationQuote && counterBankPreparationQuote
      ? sanitizeCorpCounterBankPreparationQuote(counterBankPreparationQuote)
      : undefined;
  const restrictedBank = card.restrictedCreditBankQuote;
  const sanitizedRestrictedBank =
    options.allowCorpCounterBankPreparationQuote === true &&
    options.expectedCorpCounterBankLocation === "installed_root" &&
    card.known &&
    restrictedBank?.schemaVersion === "corp-restricted-credit-bank-v1" &&
    restrictedBank.sourceCardInstanceId === card.instanceId &&
    restrictedBank.serverId === options.expectedCorpCounterBankServerId &&
    restrictedBank.expiresAtStateVersion ===
      options.expectedCorpCounterBankStateVersion &&
    restrictedBank.advancementCounters === card.advancementCounters &&
    Number.isSafeInteger(restrictedBank.advancementCounters) &&
    restrictedBank.advancementCounters >= 0 &&
    Number.isSafeInteger(restrictedBank.creditsPerCounter) &&
    restrictedBank.creditsPerCounter > 0 &&
    Number.isSafeInteger(restrictedBank.generalCreditsAvailable) &&
    restrictedBank.generalCreditsAvailable >= 0 &&
    restrictedBank.payoutCounterCost === 1 &&
    restrictedBank.payoutClickCost === 0 &&
    restrictedBank.payoutGeneralCreditCost === 0 &&
    restrictedBank.usableFor === "corp_install_or_rez" &&
    restrictedBank.payoutCleanup === "end_of_turn" &&
    restrictedBank.condition ===
      "source_remains_installed_and_rezzed_at_paid_window"
      ? {
          schemaVersion: restrictedBank.schemaVersion,
          sourceCardInstanceId: restrictedBank.sourceCardInstanceId,
          serverId: restrictedBank.serverId,
          expiresAtStateVersion: restrictedBank.expiresAtStateVersion,
          advancementCounters: restrictedBank.advancementCounters,
          creditsPerCounter: restrictedBank.creditsPerCounter,
          generalCreditsAvailable: restrictedBank.generalCreditsAvailable,
          payoutCounterCost: restrictedBank.payoutCounterCost,
          payoutClickCost: restrictedBank.payoutClickCost,
          payoutGeneralCreditCost: restrictedBank.payoutGeneralCreditCost,
          usableFor: restrictedBank.usableFor,
          payoutCleanup: restrictedBank.payoutCleanup,
          condition: restrictedBank.condition,
          ...(restrictedBank.setupRoutes?.every(
            (route) =>
              typeof route.headActionId === "string" &&
              route.headActionId.length > 0 &&
              (route.headKind === "advance_card" ||
                route.headKind === "rez_card") &&
              [
                route.setupCredits,
                route.setupClicks,
                route.targetCounters,
                route.remainingGeneralCredits,
              ].every((value) => Number.isSafeInteger(value) && value >= 0),
          )
            ? {
                setupRoutes: restrictedBank.setupRoutes.map((route) => ({
                  headActionId: route.headActionId,
                  headKind: route.headKind,
                  setupCredits: route.setupCredits,
                  setupClicks: route.setupClicks,
                  targetCounters: route.targetCounters,
                  remainingGeneralCredits: route.remainingGeneralCredits,
                })),
              }
            : {}),
        }
      : undefined;
  const effectiveRunQuoteUnavailable =
    sanitizeVisibleIceRunQuoteUnavailable(card);
  const sanitizedEffectiveRunQuote =
    card.known === true &&
    card.type === "ice" &&
    (card.rezzed === true || options.allowEncounteredIceRunQuote === true) &&
    effectiveRunQuote?.iceInstanceId === card.instanceId &&
    effectiveRunQuote.iceDefinitionId === card.definitionId
      ? sanitizeVisibleEffectiveIceRunQuote(effectiveRunQuote)
      : undefined;
  const augmentation = card.runnerFutureEncounterAugmentation;
  if (
    augmentation &&
    (!sanitizedEffectiveRunQuote ||
      card.rezzed !== true ||
      augmentation.iceInstanceId !== card.instanceId ||
      augmentation.iceDefinitionId !== card.definitionId)
  ) {
    throw Error("runner_future_encounter_augmentation_quote_invalid");
  }
  const sanitizedAugmentation = augmentation
    ? sanitizeVisibleEffectiveIceRunQuote(augmentation)
    : undefined;
  const sanitizedEffectivePostRezRunQuote =
    includeEffectivePostRezRunQuote && effectivePostRezRunQuote
      ? sanitizeVisibleCorpIcePostRezRunQuote(effectivePostRezRunQuote)
      : undefined;
  const sanitizedPostRezActionQuotes =
    includeEffectivePostRezRunQuote && options.allowCorpPostRezRunQuote === true
      ? (card.effectivePostRezActionRunQuotes ?? []).flatMap((entry) => {
          const quote = sanitizeVisibleCorpIcePostRezRunQuote(entry);
          return quote &&
            effectivePostRezRunQuote !== undefined &&
            isNonEmptyString(entry.actionId) &&
            quote.cardId === card.instanceId &&
            quote.iceDefinitionId === card.definitionId &&
            quote.targetServerId === effectivePostRezRunQuote?.targetServerId &&
            quote.projectedServerId ===
              effectivePostRezRunQuote.projectedServerId &&
            quote.expiresAtStateVersion ===
              effectivePostRezRunQuote.expiresAtStateVersion
            ? [{ ...quote, actionId: entry.actionId }]
            : [];
        })
      : [];
  const installedProgram = card.known
    ? card.installedAsRunnerProgram
    : undefined;
  const stealQuote =
    options.allowRunnerAgendaStealCostQuote &&
    card.known &&
    card.type === "agenda"
      ? card.effectiveStealCostQuote
      : undefined;
  if (
    stealQuote &&
    (stealQuote.agendaInstanceId !== card.instanceId ||
      stealQuote.serverId !== options.expectedRunnerStealServerId ||
      stealQuote.stateVersion !== options.expectedRunnerStealStateVersion ||
      stealQuote.complete !== true ||
      !Number.isSafeInteger(stealQuote.creditCost) ||
      stealQuote.creditCost < 0)
  )
    throw new Error("Invalid Engine installed agenda steal-cost quote.");
  if (
    installedProgram &&
    (card.controller !== "runner" ||
      !Number.isSafeInteger(installedProgram.memoryCost) ||
      installedProgram.memoryCost < 0)
  ) {
    throw new Error("Invalid public installed-as-Runner-program projection.");
  }
  return {
    ...(() => {
      const q = sanitizeCorpStartIncomeQuote(card);
      return q ? { corpStartIncomeQuote: q } : {};
    })(),
    instanceId: card.instanceId,
    ...(stealQuote ? { effectiveStealCostQuote: { ...stealQuote } } : {}),
    known: card.known,
    ...(card.title !== undefined ? { title: card.title } : {}),
    ...(card.definitionId !== undefined
      ? { definitionId: card.definitionId }
      : {}),
    ...(card.type !== undefined ? { type: card.type } : {}),
    ...(card.subtypes !== undefined ? { subtypes: card.subtypes.slice() } : {}),
    ...(card.rulesText !== undefined ? { rulesText: card.rulesText } : {}),
    ...(card.cost !== undefined ? { cost: card.cost } : {}),
    ...(card.known && card.playCost !== undefined
      ? {
          playCost:
            card.playCost.kind === "fixed"
              ? { ...card.playCost }
              : {
                  ...card.playCost,
                  maximumX: { ...card.playCost.maximumX },
                },
        }
      : {}),
    ...(card.installCost !== undefined
      ? { installCost: card.installCost }
      : {}),
    ...(card.memoryCost !== undefined ? { memoryCost: card.memoryCost } : {}),
    ...(card.known && card.programReserve
      ? { programReserve: sanitizeProgramReserve(card.programReserve) }
      : {}),
    ...(installedProgram
      ? {
          installedAsRunnerProgram: {
            memoryCost: installedProgram.memoryCost,
            ...(installedProgram.scoreAsAgendaAction === true
              ? { scoreAsAgendaAction: true as const }
              : {}),
            ...(installedProgram.removeFromGameOnLeavePlay === true
              ? { removeFromGameOnLeavePlay: true as const }
              : {}),
            ...(installedProgram.originalType !== undefined
              ? { originalType: installedProgram.originalType }
              : {}),
          },
        }
      : {}),
    ...(card.memoryLimitBonus !== undefined
      ? { memoryLimitBonus: card.memoryLimitBonus }
      : {}),
    ...(card.maxHandSizeBonus !== undefined
      ? { maxHandSizeBonus: card.maxHandSizeBonus }
      : {}),
    ...(card.rezCost !== undefined ? { rezCost: card.rezCost } : {}),
    ...(card.baseLink !== undefined ? { baseLink: card.baseLink } : {}),
    ...(card.rezzed !== undefined ? { rezzed: card.rezzed } : {}),
    ...(card.faceup !== undefined ? { faceup: card.faceup } : {}),
    ...(card.maintenance === true ? { maintenance: true as const } : {}),
    ...(card.advancementCounters !== undefined
      ? { advancementCounters: card.advancementCounters }
      : {}),
    ...(card.advancementRequirement !== undefined
      ? { advancementRequirement: card.advancementRequirement }
      : {}),
    ...(card.known && card.overadvanceThreshold !== undefined
      ? { overadvanceThreshold: card.overadvanceThreshold }
      : {}),
    ...(card.known && card.overadvanceReward !== undefined
      ? { overadvanceReward: card.overadvanceReward }
      : {}),
    ...(card.strength !== undefined ? { strength: card.strength } : {}),
    ...(randomRunStrengthState ? { randomRunStrengthState } : {}),
    ...(card.known && card.strengthAfterEncounter !== undefined
      ? { strengthAfterEncounter: card.strengthAfterEncounter }
      : {}),
    ...(card.known && card.conditionalEncounterStrength !== undefined
      ? (() => {
          if (
            !Number.isSafeInteger(card.conditionalEncounterStrength) ||
            card.strength === undefined
          )
            throw Error("invalid_current_conditional_breaker_strength");
          return {
            conditionalEncounterStrength: card.conditionalEncounterStrength,
          };
        })()
      : {}),
    ...(card.selectedSubtype !== undefined
      ? { selectedSubtype: card.selectedSubtype }
      : {}),
    ...(card.agendaPoints !== undefined
      ? { agendaPoints: card.agendaPoints }
      : {}),
    ...(card.trashCost !== undefined ? { trashCost: card.trashCost } : {}),
    ...(card.counters !== undefined ? { counters: { ...card.counters } } : {}),
    ...(card.counterDisplays !== undefined
      ? { counterDisplays: card.counterDisplays.map(sanitizeCounterDisplay) }
      : {}),
    ...(card.lifecycleMarkers !== undefined
      ? {
          lifecycleMarkers: card.lifecycleMarkers.map((marker) => ({
            ...marker,
          })),
        }
      : {}),
    ...(card.concealed !== undefined ? { concealed: card.concealed } : {}),
    ...(card.hiddenRunnerResource !== undefined
      ? { hiddenRunnerResource: card.hiddenRunnerResource }
      : {}),
    ...(options.allowRunnerPaymentSupport &&
    card.known &&
    card.runnerPaymentSupportAbilities
      ? {
          runnerPaymentSupportAbilities: card.runnerPaymentSupportAbilities.map(
            (ability) => ({
              sourceAbilityId: ability.sourceAbilityId,
              capabilityKey: ability.capabilityKey,
              timing: ability.timing,
              label: ability.label,
              creditCost: ability.creditCost,
              gainCredits: ability.gainCredits,
              trashesSource: ability.trashesSource,
            }),
          ),
        }
      : {}),
    ...(card.hostedOn !== undefined ? { hostedOn: card.hostedOn } : {}),
    ...(card.currentTraceIceRezQuotes && card.known && card.owner === "corp"
      ? {
          currentTraceIceRezQuotes: card.currentTraceIceRezQuotes.map((q) => ({
            actionId: q.actionId,
            sourceCardInstanceId: q.sourceCardInstanceId,
            targetServerId: q.targetServerId,
            stateVersion: q.stateVersion,
            runId: q.runId,
            rezCredits: q.rezCredits,
            ...(q.variableValue !== undefined
              ? { variableValue: q.variableValue }
              : {}),
            corpBid: q.corpBid,
            corpTraceStrength: q.corpTraceStrength,
            maximumRunnerTraceStrength: q.maximumRunnerTraceStrength,
            runnerCanBreak: q.runnerCanBreak,
            guaranteedRunEnd: q.guaranteedRunEnd,
          })),
        }
      : {}),
    ...(card.currentPassTaxRezQuote && card.known && card.owner === "corp"
      ? {
          currentPassTaxRezQuote: {
            actionId: card.currentPassTaxRezQuote.actionId,
            sourceCardInstanceId:
              card.currentPassTaxRezQuote.sourceCardInstanceId,
            targetServerId: card.currentPassTaxRezQuote.targetServerId,
            stateVersion: card.currentPassTaxRezQuote.stateVersion,
            runId: card.currentPassTaxRezQuote.runId,
            rezCredits: card.currentPassTaxRezQuote.rezCredits,
            creditsPerPass: card.currentPassTaxRezQuote.creditsPerPass,
            remainingPasses: card.currentPassTaxRezQuote.remainingPasses,
            remainingPassCredits:
              card.currentPassTaxRezQuote.remainingPassCredits,
            runnerSpendableCredits:
              card.currentPassTaxRezQuote.runnerSpendableCredits,
          },
        }
      : {}),
    ...(card.owner !== undefined ? { owner: card.owner } : {}),
    ...(card.controller !== undefined ? { controller: card.controller } : {}),
    ...(sanitizedAugmentation
      ? { runnerFutureEncounterAugmentation: sanitizedAugmentation }
      : {}),
    ...(effectiveRunQuoteUnavailable ? { effectiveRunQuoteUnavailable } : {}),
    ...(sanitizedEffectiveRunQuote
      ? {
          effectiveRunQuote: sanitizedEffectiveRunQuote,
        }
      : {}),
    ...(sanitizedEffectivePostRezRunQuote
      ? { effectivePostRezRunQuote: sanitizedEffectivePostRezRunQuote }
      : {}),
    ...(options.allowRunnerKnownIceRezQuotes === true
      ? { runnerKnownIceRezQuotes: true as const }
      : {}),
    ...(sanitizedPostRezActionQuotes.length > 0
      ? { effectivePostRezActionRunQuotes: sanitizedPostRezActionQuotes }
      : {}),
    ...(includeEffectiveRezCostQuote && effectiveRezCostQuote
      ? {
          effectiveRezCostQuote: sanitizeInstalledCorpRezCostQuote(
            effectiveRezCostQuote,
          ),
        }
      : {}),
    ...(includeEffectiveRezResourceExchangeQuote &&
    effectiveRezResourceExchangeQuote
      ? {
          effectiveRezResourceExchangeQuote:
            sanitizeInstalledCorpIceRezResourceExchangeQuote(
              effectiveRezResourceExchangeQuote,
            ),
        }
      : {}),
    ...(currentEncounterDefenseQuotes.length > 0
      ? { currentEncounterDefenseQuotes }
      : {}),
    ...(sanitizedEffectiveRezActionResourceExchangeQuotes.length > 0
      ? {
          effectiveRezActionResourceExchangeQuotes:
            sanitizedEffectiveRezActionResourceExchangeQuotes,
        }
      : {}),
    ...(includeScoreContinuationQuote && scoreContinuationQuote
      ? {
          scoreContinuationQuote: sanitizeInstalledCorpScoreContinuationQuote(
            scoreContinuationQuote,
          ),
        }
      : {}),
    ...(sanitizedCounterBankPreparationQuote
      ? {
          counterBankPreparationQuote: sanitizedCounterBankPreparationQuote,
        }
      : {}),
    ...(sanitizedRestrictedBank
      ? { restrictedCreditBankQuote: sanitizedRestrictedBank }
      : {}),
  };
}

function sanitizeCorpCounterBankPreparationQuote(
  quote: VisibleCorpCounterBankPreparationQuote,
): VisibleCorpCounterBankPreparationQuote | undefined {
  const location = quote.location;
  if (
    quote.schemaVersion !==
      CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION ||
    quote.context !== "corp_counter_bank_preparation" ||
    !isNonEmptyString(quote.sourceCardId) ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.advancementCounters) ||
    quote.advanceableBeforeRez !== true ||
    quote.activatedAbilitiesRequireRez !== true ||
    quote.cashout.advancementCounterCost !== 1 ||
    quote.cashout.creditGain !== 1 ||
    quote.cashout.actionCost !== 0 ||
    quote.transfer.actionCost !== 1 ||
    quote.transfer.minimumSourceCounters !== 1 ||
    quote.transfer.source !== "source_card" ||
    quote.transfer.target !== "chosen_installed_advanceable_card" ||
    quote.transfer.maximum !== "all" ||
    (location.kind !== "corp_hq" &&
      (location.kind !== "installed_root" ||
        !isNonEmptyString(location.serverId)))
  ) {
    return undefined;
  }
  return {
    schemaVersion: CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
    context: "corp_counter_bank_preparation",
    sourceCardId: quote.sourceCardId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
    location:
      location.kind === "corp_hq"
        ? { kind: "corp_hq" }
        : { kind: "installed_root", serverId: location.serverId },
    advancementCounters: quote.advancementCounters,
    advanceableBeforeRez: true,
    activatedAbilitiesRequireRez: true,
    cashout: {
      advancementCounterCost: 1,
      creditGain: 1,
      actionCost: 0,
    },
    transfer: {
      actionCost: 1,
      minimumSourceCounters: 1,
      source: "source_card",
      target: "chosen_installed_advanceable_card",
      maximum: "all",
    },
  };
}

function sanitizeInstalledCorpScoreContinuationQuote(
  quote: Extract<
    VisibleCorpScoreContinuationQuote,
    {
      context: "installed_agenda";
    }
  >,
): VisibleCorpScoreContinuationQuote {
  const binding = {
    context: "installed_agenda" as const,
    agendaCardId: quote.agendaCardId,
    serverId: quote.serverId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) {
    return {
      ...binding,
      complete: false,
      reason: quote.reason,
    };
  }
  if (
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.remainingAdvancementCounters) ||
    quote.advancementCreditCostPerCounter !== 1 ||
    quote.advancementClickCostPerCounter !== 1 ||
    quote.scoreActionCreditCost !== 0 ||
    quote.scoreActionClickCost !== 0 ||
    !isNonNegativeSafeInteger(quote.nextCorpTurnGuaranteedFlexibleClicks) ||
    quote.nextCorpTurnGuaranteedFlexibleClicks <
      quote.remainingAdvancementCounters ||
    !isNonNegativeSafeInteger(quote.freeCreditClicksAfterAdvancement) ||
    quote.freeCreditClicksAfterAdvancement !==
      quote.nextCorpTurnGuaranteedFlexibleClicks -
        quote.remainingAdvancementCounters ||
    !isNonNegativeSafeInteger(quote.certifiedCreditGainFromFreeClicks) ||
    quote.certifiedCreditGainFromFreeClicks !==
      quote.freeCreditClicksAfterAdvancement ||
    !isNonNegativeSafeInteger(quote.creditsRequiredBeforeNextCorpTurn) ||
    typeof quote.terminalScore !== "boolean"
  ) {
    return {
      ...binding,
      complete: false,
      reason: "not_completable_next_corp_turn",
    };
  }
  return {
    ...binding,
    complete: true,
    remainingAdvancementCounters: quote.remainingAdvancementCounters,
    advancementCreditCostPerCounter: 1,
    advancementClickCostPerCounter: 1,
    scoreActionCreditCost: 0,
    scoreActionClickCost: 0,
    nextCorpTurnGuaranteedFlexibleClicks:
      quote.nextCorpTurnGuaranteedFlexibleClicks,
    freeCreditClicksAfterAdvancement: quote.freeCreditClicksAfterAdvancement,
    certifiedCreditGainFromFreeClicks: quote.certifiedCreditGainFromFreeClicks,
    creditsRequiredBeforeNextCorpTurn: quote.creditsRequiredBeforeNextCorpTurn,
    terminalScore: quote.terminalScore,
  };
}

function sanitizeInstalledCorpIceRezResourceExchangeQuote(
  quote: Extract<
    VisibleCorpIceRezResourceExchangeQuote,
    { context: "installed" }
  >,
): VisibleCorpIceRezResourceExchangeQuote {
  const binding = {
    context: "installed" as const,
    cardId: quote.cardId,
    targetServerId: quote.targetServerId,
    projectedServerId: quote.projectedServerId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) {
    if (!validCorpIceRezResourceExchangeIncompleteReason(quote.reason)) {
      return {
        ...binding,
        complete: false,
        reason: "visible_runner_break_projection_unknown",
      };
    }
    return {
      ...binding,
      complete: false,
      reason: quote.reason,
    };
  }
  if (
    quote.projectedServerId !== quote.targetServerId ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.hardEndTheRunSubroutineCount) ||
    quote.hardEndTheRunSubroutineCount <= 0
  ) {
    return {
      ...binding,
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  if ("runnerBreakUnavailable" in quote) {
    if (
      quote.runnerBreakUnavailable?.reason !== "no_visible_eligible_breaker" ||
      quote.runnerBreakUnavailable.evidenceSource !==
        "engine_icebreaker_ability"
    ) {
      return {
        ...binding,
        complete: false,
        reason: "visible_runner_break_projection_unknown",
      };
    }
    return {
      ...binding,
      complete: true,
      hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
      runnerBreakUnavailable: {
        reason: "no_visible_eligible_breaker",
        evidenceSource: "engine_icebreaker_ability",
      },
    };
  }
  if (
    !isNonNegativeSafeInteger(quote.runnerBreak.requiredCredits) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.pumpCredits) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.breakCredits) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.pumpCredits + quote.runnerBreak.breakCredits ||
    !isNonNegativeSafeInteger(quote.runnerBreak.breakUses) ||
    quote.runnerBreak.breakUses <= 0 ||
    !isNonNegativeSafeInteger(quote.runnerBreak.normalCreditsRequired) ||
    !isNonNegativeSafeInteger(quote.runnerBreak.nonNormalRunCreditsApplied) ||
    quote.runnerBreak.requiredCredits !==
      quote.runnerBreak.normalCreditsRequired +
        quote.runnerBreak.nonNormalRunCreditsApplied ||
    quote.runnerBreak.paymentEvidenceSource !== "engine_icebreaker_ability" ||
    quote.runnerBreak.consumedCards.some(
      (card) =>
        card.kind !== "trash_at_run_end_after_break" ||
        card.evidenceSource !== "engine_icebreaker_ability" ||
        card.cardId !== quote.runnerBreak.breakerCardId ||
        card.definitionId !== quote.runnerBreak.breakerDefinitionId,
    ) ||
    (quote.runnerBreak.randomConsequences ?? []).some(
      (consequence) =>
        consequence.kind !== "post_encounter_self_trash_check" ||
        consequence.evidenceSource !== "engine_icebreaker_ability" ||
        consequence.cardId !== quote.runnerBreak.breakerCardId ||
        consequence.definitionId !== quote.runnerBreak.breakerDefinitionId ||
        !isNonNegativeSafeInteger(consequence.numerator) ||
        consequence.numerator <= 0 ||
        !isNonNegativeSafeInteger(consequence.denominator) ||
        consequence.denominator <= 0 ||
        consequence.numerator > consequence.denominator,
    )
  ) {
    return {
      ...binding,
      complete: false,
      reason: "visible_runner_break_projection_unknown",
    };
  }
  return {
    ...binding,
    complete: true,
    hardEndTheRunSubroutineCount: quote.hardEndTheRunSubroutineCount,
    runnerBreak: {
      breakerCardId: quote.runnerBreak.breakerCardId,
      breakerDefinitionId: quote.runnerBreak.breakerDefinitionId,
      requiredCredits: quote.runnerBreak.requiredCredits,
      pumpCredits: quote.runnerBreak.pumpCredits,
      breakCredits: quote.runnerBreak.breakCredits,
      breakUses: quote.runnerBreak.breakUses,
      normalCreditsRequired: quote.runnerBreak.normalCreditsRequired,
      nonNormalRunCreditsApplied: quote.runnerBreak.nonNormalRunCreditsApplied,
      canPayFromCurrentCredits: quote.runnerBreak.canPayFromCurrentCredits,
      paymentEvidenceSource: "engine_icebreaker_ability",
      consumedCards: quote.runnerBreak.consumedCards.map((card) => ({
        cardId: card.cardId,
        definitionId: card.definitionId,
        kind: "trash_at_run_end_after_break" as const,
        evidenceSource: "engine_icebreaker_ability" as const,
      })),
      ...((quote.runnerBreak.randomConsequences?.length ?? 0) > 0
        ? {
            randomConsequences: quote.runnerBreak.randomConsequences!.map(
              (consequence) => ({
                cardId: consequence.cardId,
                definitionId: consequence.definitionId,
                kind: "post_encounter_self_trash_check" as const,
                numerator: consequence.numerator,
                denominator: consequence.denominator,
                evidenceSource: "engine_icebreaker_ability" as const,
              }),
            ),
          }
        : {}),
    },
  };
}

function validCorpIceRezResourceExchangeIncompleteReason(
  value: unknown,
): value is Extract<
  VisibleCorpIceRezResourceExchangeQuote,
  { complete: false }
>["reason"] {
  return (
    value === "not_current_approached_ice" ||
    value === "current_encounter_bypassed" ||
    value === "effective_run_projection_unavailable" ||
    value === "no_hard_end_the_run_subroutine" ||
    value === "unsupported_encounter_cost_projection" ||
    value === "visible_runner_break_projection_unknown"
  );
}

function sanitizeInstalledCorpRezCostQuote(
  quote: Extract<VisibleCorpRezCostQuote, { context: "installed" }>,
): VisibleCorpRezCostQuote {
  const binding = {
    context: "installed" as const,
    cardId: quote.cardId,
    targetServerId: quote.targetServerId,
    projectedServerId: quote.projectedServerId,
    expiresAtStateVersion: quote.expiresAtStateVersion,
  };
  if (!quote.complete) return { ...binding, complete: false };
  const reductionSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.reductionSourceDefinitionIds,
    { allowRepeats: true },
  );
  const increaseSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.increaseSourceDefinitionIds,
    { allowRepeats: true },
  );
  const modifiersValid =
    (quote.reductionSourceDefinitionIds === undefined ||
      reductionSourceDefinitionIds !== undefined) &&
    (quote.increaseSourceDefinitionIds === undefined ||
      increaseSourceDefinitionIds !== undefined) &&
    modifierDefinitionIdListsAreDisjoint(
      reductionSourceDefinitionIds,
      increaseSourceDefinitionIds,
    );
  if (
    quote.projectedServerId !== quote.targetServerId ||
    !isNonNegativeSafeInteger(quote.expiresAtStateVersion) ||
    !isNonNegativeSafeInteger(quote.baseCredits) ||
    !isNonNegativeSafeInteger(quote.finalCredits) ||
    !isNonNegativeSafeInteger(quote.mandatoryAdditionalCosts?.agendaPoints) ||
    !modifiersValid ||
    (reductionSourceDefinitionIds === undefined &&
      increaseSourceDefinitionIds === undefined &&
      quote.finalCredits !== quote.baseCredits)
  ) {
    return { ...binding, complete: false };
  }
  const common = {
    ...binding,
    complete: true as const,
    baseCredits: quote.baseCredits,
    finalCredits: quote.finalCredits,
    mandatoryAdditionalCosts: {
      agendaPoints: quote.mandatoryAdditionalCosts.agendaPoints,
    },
    ...(reductionSourceDefinitionIds ? { reductionSourceDefinitionIds } : {}),
    ...(increaseSourceDefinitionIds ? { increaseSourceDefinitionIds } : {}),
  };
  if (quote.costKind === "fixed") {
    return { ...common, costKind: "fixed" };
  }
  const variableParameter = sanitizeVisibleVariableCorpRezCostParameter(
    quote.variableParameter,
    quote.finalCredits,
  );
  return variableParameter
    ? {
        ...common,
        costKind: "variable",
        variableParameter,
      }
    : { ...binding, complete: false };
}

function sanitizeVisibleVariableCorpRezCostParameter(
  value: unknown,
  finalBaseCredits: number,
): VisibleVariableCorpRezCostParameter | undefined {
  if (
    !value ||
    typeof value !== "object" ||
    !isNonNegativeSafeInteger(finalBaseCredits)
  ) {
    return undefined;
  }
  const parameter = value as Record<string, unknown>;
  if (parameter.kind === "x_strength") {
    const additionalCreditsPerValue = parameter.additionalCreditsPerValue;
    const minValue = parameter.minValue;
    const maxValue = parameter.maxValue;
    const minValueFinalCredits = parameter.minValueFinalCredits;
    const maxValueFinalCredits = parameter.maxValueFinalCredits;
    if (
      !isPositiveSafeInteger(additionalCreditsPerValue) ||
      !isNonNegativeSafeInteger(minValue) ||
      !isNonNegativeSafeInteger(maxValue) ||
      maxValue < minValue ||
      !isNonNegativeSafeInteger(minValueFinalCredits) ||
      !isNonNegativeSafeInteger(maxValueFinalCredits) ||
      minValueFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          minValue,
          additionalCreditsPerValue,
        ) ||
      maxValueFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          maxValue,
          additionalCreditsPerValue,
        ) ||
      parameter.effectiveStrengthFromValue !== true ||
      !optionalTrue(parameter.traceLimitFromValue)
    ) {
      return undefined;
    }
    return {
      kind: "x_strength",
      additionalCreditsPerValue,
      minValue,
      maxValue,
      minValueFinalCredits,
      maxValueFinalCredits,
      effectiveStrengthFromValue: true,
      ...(parameter.traceLimitFromValue === true
        ? { traceLimitFromValue: true }
        : {}),
    };
  }
  if (parameter.kind === "paid_end_the_run_subroutines") {
    const additionalCreditsPerSubroutine =
      parameter.additionalCreditsPerSubroutine;
    const minSubroutines = parameter.minSubroutines;
    const minSubroutinesFinalCredits = parameter.minSubroutinesFinalCredits;
    const firstEndTheRunSubroutineCount =
      parameter.firstEndTheRunSubroutineCount;
    const firstEndTheRunFinalCredits = parameter.firstEndTheRunFinalCredits;
    if (
      !isPositiveSafeInteger(additionalCreditsPerSubroutine) ||
      !isNonNegativeSafeInteger(minSubroutines) ||
      !isNonNegativeSafeInteger(minSubroutinesFinalCredits) ||
      !isPositiveSafeInteger(firstEndTheRunSubroutineCount) ||
      firstEndTheRunSubroutineCount !== Math.max(1, minSubroutines) ||
      !isNonNegativeSafeInteger(firstEndTheRunFinalCredits) ||
      minSubroutinesFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          minSubroutines,
          additionalCreditsPerSubroutine,
        ) ||
      firstEndTheRunFinalCredits !==
        safeCreditTotal(
          finalBaseCredits,
          firstEndTheRunSubroutineCount,
          additionalCreditsPerSubroutine,
        )
    ) {
      return undefined;
    }
    return {
      kind: "paid_end_the_run_subroutines",
      additionalCreditsPerSubroutine,
      minSubroutines,
      minSubroutinesFinalCredits,
      firstEndTheRunSubroutineCount,
      firstEndTheRunFinalCredits,
    };
  }
  if (parameter.kind !== "alternate_subtype") return undefined;
  const baseSubtypes = sanitizedCanonicalSubtypes(parameter.baseSubtypes);
  const alternateSubtypes = sanitizedCanonicalSubtypes(
    parameter.alternateSubtypes,
  );
  const baseSubtypesFinalCredits = parameter.baseSubtypesFinalCredits;
  const alternateSubtypesAdditionalCredits =
    parameter.alternateSubtypesAdditionalCredits;
  const alternateSubtypesFinalCredits = parameter.alternateSubtypesFinalCredits;
  if (
    !baseSubtypes ||
    !alternateSubtypes ||
    baseSubtypes.join(",") === alternateSubtypes.join(",") ||
    !isNonNegativeSafeInteger(baseSubtypesFinalCredits) ||
    baseSubtypesFinalCredits !== finalBaseCredits ||
    !isPositiveSafeInteger(alternateSubtypesAdditionalCredits) ||
    !isNonNegativeSafeInteger(alternateSubtypesFinalCredits) ||
    alternateSubtypesFinalCredits !==
      safeCreditTotal(finalBaseCredits, 1, alternateSubtypesAdditionalCredits)
  ) {
    return undefined;
  }
  return {
    kind: "alternate_subtype",
    baseSubtypes,
    baseSubtypesFinalCredits,
    alternateSubtypes,
    alternateSubtypesAdditionalCredits,
    alternateSubtypesFinalCredits,
  };
}

function isPositiveSafeInteger(value: unknown): value is number {
  return isNonNegativeSafeInteger(value) && value > 0;
}

function safeCreditTotal(
  base: number,
  quantity: number,
  creditsPerUnit: number,
): number | undefined {
  const additional = quantity * creditsPerUnit;
  const total = base + additional;
  return isNonNegativeSafeInteger(additional) && isNonNegativeSafeInteger(total)
    ? total
    : undefined;
}

function optionalTrue(value: unknown): boolean {
  return value === undefined || value === true;
}

function sanitizedCanonicalSubtypes(value: unknown): string[] | undefined {
  const subtypes = sanitizedStringArray(value);
  return subtypes &&
    subtypes.length > 0 &&
    subtypes.every((subtype) => /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(subtype))
    ? subtypes
    : undefined;
}

function sanitizeCounterDisplay(display: CounterDisplay): CounterDisplay {
  return {
    id: display.id,
    amount: display.amount,
    displayKind: display.displayKind,
    label: display.label,
    ariaLabel: display.ariaLabel,
    ...(display.counterType !== undefined
      ? { counterType: display.counterType }
      : {}),
    ...(display.usageHint !== undefined
      ? { usageHint: display.usageHint }
      : {}),
    ...(display.creditPool !== undefined
      ? { creditPool: sanitizeCounterCreditPool(display.creditPool) }
      : {}),
  };
}

function sanitizeRunStartCreditPoolQuote(
  quote: NonNullable<
    NonNullable<CounterDisplay["creditPool"]>["runStartQuote"]
  >,
): typeof quote {
  if (
    !isNonEmptyString(quote.sourceCardInstanceId) ||
    !isCardDefinitionId(quote.sourceDefinitionId) ||
    !isNonNegativeSafeInteger(quote.stateVersion) ||
    !isNonNegativeSafeInteger(quote.amount) ||
    quote.assumption !== "next_run_starts_with_source_active"
  )
    throw new Error("runner_run_start_credit_quote_invalid");
  return {
    sourceCardInstanceId: quote.sourceCardInstanceId,
    sourceDefinitionId: quote.sourceDefinitionId,
    stateVersion: quote.stateVersion,
    assumption: quote.assumption,
    amount: quote.amount,
  };
}

function sanitizeCounterCreditPool(
  creditPool: NonNullable<CounterDisplay["creditPool"]>,
): NonNullable<CounterDisplay["creditPool"]> {
  return {
    kind: creditPool.kind,
    ...(creditPool.expires === "run_end"
      ? { expires: "run_end" as const }
      : {}),
    ...(creditPool.runStartQuote !== undefined
      ? {
          runStartQuote: sanitizeRunStartCreditPoolQuote(
            creditPool.runStartQuote,
          ),
        }
      : {}),
    ...(creditPool.reserved ? { reserved: true as const } : {}),
    ...(creditPool.capacity !== undefined
      ? { capacity: creditPool.capacity }
      : {}),
    ...(creditPool.uses !== undefined ? { uses: creditPool.uses.slice() } : {}),
    ...(creditPool.requireSelfBreakerForIcebreakerUse
      ? { requireSelfBreakerForIcebreakerUse: true as const }
      : {}),
    ...(creditPool.requireHostedBreakerForIcebreakerUse
      ? { requireHostedBreakerForIcebreakerUse: true as const }
      : {}),
    ...(creditPool.refresh !== undefined
      ? {
          refresh: {
            timing: creditPool.refresh.timing,
            behavior: creditPool.refresh.behavior,
            ...(creditPool.refresh.pendingReplacement !== undefined
              ? { pendingReplacement: creditPool.refresh.pendingReplacement }
              : {}),
          },
        }
      : {}),
  };
}

function sanitizeVisibleCorpIcePostRezRunQuote(
  value: unknown,
): VisibleCorpIcePostRezRunQuote | undefined {
  if (
    !isPlainObjectRecord(value) ||
    value.context !== "installed_post_rez" ||
    !isNonEmptyString(value.cardId) ||
    !isCardDefinitionId(value.iceDefinitionId) ||
    !isExistingRunServerId(value.targetServerId) ||
    !isExistingRunServerId(value.projectedServerId) ||
    !isNonNegativeSafeInteger(value.expiresAtStateVersion)
  ) {
    return undefined;
  }
  const binding = {
    context: "installed_post_rez" as const,
    cardId: value.cardId,
    iceDefinitionId: value.iceDefinitionId,
    targetServerId: value.targetServerId,
    projectedServerId: value.projectedServerId,
    expiresAtStateVersion: value.expiresAtStateVersion,
  };
  if (value.complete === false) {
    if (
      value.reason !== "variable_rez_choice_required" &&
      value.reason !== "on_rez_lifecycle_projection_required" &&
      value.reason !== "active_run_context" &&
      value.reason !== "effective_run_projection_unavailable"
    ) {
      return undefined;
    }
    return { ...binding, complete: false, reason: value.reason };
  }
  if (value.complete !== true) return undefined;
  const creditGainOnRez = value.creditGainOnRez;
  const bypassContinuation = value.bypassContinuation;
  const unrezzedOuterContinuation = value.unrezzedOuterContinuation;
  if (
    unrezzedOuterContinuation !== undefined &&
    (bypassContinuation !== undefined ||
      !isPlainObjectRecord(unrezzedOuterContinuation) ||
      !isRunId(unrezzedOuterContinuation.runId) ||
      unrezzedOuterContinuation.assumption !== "outer_ice_remain_unrezzed" ||
      !Array.isArray(unrezzedOuterContinuation.skippedIceIds) ||
      unrezzedOuterContinuation.skippedIceIds.length === 0 ||
      !unrezzedOuterContinuation.skippedIceIds.every(isNonEmptyString) ||
      new Set(unrezzedOuterContinuation.skippedIceIds).size !==
        unrezzedOuterContinuation.skippedIceIds.length)
  )
    return undefined;
  if (
    bypassContinuation !== undefined &&
    (!isPlainObjectRecord(bypassContinuation) ||
      !isRunId(bypassContinuation.runId) ||
      !isNonEmptyString(bypassContinuation.outerIceId) ||
      !isNonNegativeSafeInteger(bypassContinuation.rezCredits))
  )
    return undefined;
  if (
    creditGainOnRez !== undefined &&
    (!isPlainObjectRecord(creditGainOnRez) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditsBefore) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditGain) ||
      !isNonNegativeSafeInteger(creditGainOnRez.creditsAfter) ||
      creditGainOnRez.creditsAfter !==
        creditGainOnRez.creditsBefore + creditGainOnRez.creditGain)
  )
    return undefined;
  const effectiveRunQuote = sanitizeVisibleEffectiveIceRunQuote(
    value.effectiveRunQuote,
  );
  if (
    !effectiveRunQuote ||
    effectiveRunQuote.iceInstanceId !== value.cardId ||
    effectiveRunQuote.iceDefinitionId !== value.iceDefinitionId
  ) {
    return undefined;
  }
  let paidEncounterDefense: Extract<
    VisibleCorpIcePostRezRunQuote,
    { complete: true }
  >["paidEncounterDefense"];
  if (value.paidEncounterDefense !== undefined) {
    const paid = value.paidEncounterDefense;
    if (
      !isPlainObjectRecord(paid) ||
      !isNonNegativeSafeInteger(paid.creditCost) ||
      !isPlainObjectRecord(paid.exchange) ||
      paid.exchange.context !== "installed" ||
      paid.exchange.cardId !== binding.cardId ||
      paid.exchange.targetServerId !== binding.targetServerId ||
      paid.exchange.projectedServerId !== binding.projectedServerId ||
      paid.exchange.expiresAtStateVersion !== binding.expiresAtStateVersion ||
      (paid.exchange.complete !== false &&
        !(
          paid.exchange.complete === true &&
          (isPlainObjectRecord(paid.exchange.runnerBreakUnavailable) ||
            (isPlainObjectRecord(paid.exchange.runnerBreak) &&
              Array.isArray(paid.exchange.runnerBreak.consumedCards)))
        ))
    )
      return undefined;
    paidEncounterDefense = {
      creditCost: paid.creditCost,
      exchange: sanitizeInstalledCorpIceRezResourceExchangeQuote(
        paid.exchange as VisibleCorpIceRezResourceExchangeQuote,
      ),
    };
  }
  return {
    ...binding,
    complete: true,
    effectiveRunQuote,
    ...(unrezzedOuterContinuation
      ? {
          unrezzedOuterContinuation: {
            runId: unrezzedOuterContinuation.runId as RunId,
            skippedIceIds: [
              ...(unrezzedOuterContinuation.skippedIceIds as string[]),
            ],
            assumption: "outer_ice_remain_unrezzed" as const,
          },
        }
      : {}),
    ...(bypassContinuation
      ? {
          bypassContinuation: {
            runId: bypassContinuation.runId as RunId,
            outerIceId: bypassContinuation.outerIceId as string,
            rezCredits: bypassContinuation.rezCredits as number,
          },
        }
      : {}),
    ...(creditGainOnRez !== undefined
      ? {
          creditGainOnRez: {
            creditsBefore: creditGainOnRez.creditsBefore as number,
            creditGain: creditGainOnRez.creditGain as number,
            creditsAfter: creditGainOnRez.creditsAfter as number,
          },
        }
      : {}),
    ...(paidEncounterDefense ? { paidEncounterDefense } : {}),
  };
}

function isExistingRunServerId(
  value: unknown,
): value is Extract<
  VisibleCorpIcePostRezRunQuote,
  { complete: true }
>["targetServerId"] {
  return (
    value === "hq" ||
    value === "rd" ||
    value === "archives" ||
    (typeof value === "string" && /^r[1-9][0-9]*$/.test(value))
  );
}

function isPlainObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function sanitizeAgendaPurgeArchivesProtectionQuote(
  choice: VisibleChoiceRequest,
  stateVersion: number,
  side: Side,
): VisibleChoiceRequest["agendaPurgeArchivesProtectionQuote"] {
  const quote = choice.agendaPurgeArchivesProtectionQuote;
  if (!quote) return undefined;
  if (
    side !== "corp" ||
    choice.side !== "corp" ||
    !choice.source.startsWith(
      "card_implementation.agenda_purge_install_targets:",
    ) ||
    quote.choiceId !== choice.choiceId ||
    quote.stateVersion !== stateVersion ||
    quote.stateVersion !== choice.stateVersion ||
    quote.packages.length !== 3 ||
    !choice.options.some(
      (option) =>
        option.selectable === false &&
        option.card?.known &&
        option.card.type === "agenda" &&
        option.card.instanceId === quote.revealedAgendaId,
    )
  )
    throw new Error("invalid_agenda_purge_archives_protection_binding");
  const optionById = new Map(
    choice.options.map((option) => [option.id, option]),
  );
  const seen = new Set<string>();
  const packages = quote.packages.map((entry) => {
    const options = entry.optionIds.flatMap((id) => {
      const option = optionById.get(id);
      const card = option?.card;
      if (
        !option ||
        option.selectable === false ||
        !card?.known ||
        card.type !== "ice"
      )
        return [];
      for (const serverId of ["archives", "rd"] as const) {
        if (
          option.id === `agenda_purge_${card.instanceId}_${serverId}_fixed` &&
          option.value === `${card.instanceId}|${serverId}|fixed`
        )
          return [{ card, serverId }];
      }
      return [];
    });
    const archives = options.filter((option) => option.serverId === "archives");
    const identity = [...entry.optionIds].sort().join("|");
    if (
      entry.optionIds.length !== 2 ||
      options.length !== 2 ||
      seen.has(identity) ||
      archives.length === 0 ||
      options[0]?.card.instanceId === options[1]?.card.instanceId ||
      !isNonNegativeSafeInteger(entry.corpCreditsAfter) ||
      !isNonNegativeSafeInteger(entry.corpAgendaPointsAfter) ||
      !isNonNegativeSafeInteger(entry.corpClicksAfter) ||
      entry.archivesIce.length !== archives.length ||
      new Set(entry.archivesIce.map((card) => card.instanceId)).size !==
        archives.length ||
      entry.archivesIce.some(
        (card) =>
          !card.known ||
          card.type !== "ice" ||
          card.rezzed !== true ||
          card.effectiveRunQuote?.iceInstanceId !== card.instanceId ||
          card.effectiveRunQuote.iceDefinitionId !== card.definitionId ||
          !archives.some(
            (option) =>
              option.card.instanceId === card.instanceId &&
              option.card.definitionId === card.definitionId,
          ),
      )
    )
      throw new Error("invalid_agenda_purge_archives_protection_package");
    seen.add(identity);
    return {
      optionIds: [...entry.optionIds],
      archivesIce: entry.archivesIce.map(sanitizeVisibleCard),
      corpCreditsAfter: entry.corpCreditsAfter,
      corpAgendaPointsAfter: entry.corpAgendaPointsAfter,
      corpClicksAfter: entry.corpClicksAfter,
    };
  });
  return {
    choiceId: quote.choiceId,
    stateVersion,
    revealedAgendaId: quote.revealedAgendaId,
    packages,
  };
}

const CORP_ICE_INSTALL_PROJECTION_KEYS = new Set(
  [...LEGAL_ACTION_PAYLOAD_KEYS].filter((key) => key.startsWith("postInstall")),
);

function sanitizeVisibleChoiceRequest(
  choice: VisibleChoiceRequest,
  run: PlayerView["run"],
  playerViewStateVersion: number,
  playerViewSide: Side,
  ownCredits: number,
  ownAgendaPoints: number,
  ownScoreArea: readonly VisibleCard[],
  ownGrip: readonly VisibleCard[],
  ownRig: readonly VisibleCard[],
  servers: readonly PlayerView["servers"][number][],
): VisibleChoiceRequest {
  const runStartExposure = validateRunnerRunStartExposureQuote(choice, run);
  const stackSearchResolution = sanitizeStackSearchResolution(
    choice.stackSearchResolution,
  );
  const cardSearchPresentation = sanitizeCardSearchPresentation(
    choice.cardSearchPresentation,
  );
  const continuation = sanitizeChoiceContinuation(
    choice.continuation,
    playerViewStateVersion,
    playerViewSide,
    choice.side,
    choice.sourceCardInstanceId,
    choice.sourceCardDefinitionId,
  );
  const corpStartDrawQuote = sanitizeCorpStartDrawQuote(
    choice,
    playerViewStateVersion,
    playerViewSide,
  );
  const candidatePayment = choice.traceCorpPayment;
  const iceRezPayment =
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "corp.ice_rez_payment" &&
    choice.stateVersion === playerViewStateVersion
      ? validateCorpIceRezPaymentFacts(choice.corpIceRezPayment)
      : undefined;
  const traceCorpPayment =
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.stateVersion === playerViewStateVersion &&
    /^trace:\d+:corp_payment$/.test(choice.source) &&
    candidatePayment &&
    Number.isSafeInteger(candidatePayment.bid) &&
    Number.isSafeInteger(candidatePayment.minimumSpecializedAmount) &&
    Number.isSafeInteger(candidatePayment.requiredTraceCounters)
      ? candidatePayment
      : undefined;
  const agendaPurgeArchivesProtectionQuote =
    sanitizeAgendaPurgeArchivesProtectionQuote(
      choice,
      playerViewStateVersion,
      playerViewSide,
    );
  const forcedIceId =
    playerViewSide === "corp" && choice.side === "corp"
      ? forcedIceRezChoiceIceId(choice.source, playerViewStateVersion)
      : undefined;
  const forcedServer =
    forcedIceId === undefined
      ? undefined
      : servers.find((server) =>
          server.ice.some((ice) => ice.instanceId === forcedIceId),
        );
  const forcedIce = forcedServer?.ice.find(
    (ice) => ice.instanceId === forcedIceId,
  );
  return {
    choiceId: choice.choiceId,
    side: choice.side,
    source: choice.source,
    ...(choice.resolutionKind === "corp_credit_gain_allocation" &&
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.stateVersion === playerViewStateVersion &&
    choice.kind === "select_option"
      ? { resolutionKind: choice.resolutionKind }
      : {}),
    ...(playerViewSide === choice.side &&
    isNonEmptyString(choice.sourceCardInstanceId)
      ? { sourceCardInstanceId: choice.sourceCardInstanceId }
      : {}),
    ...(playerViewSide === choice.side &&
    isCardDefinitionId(choice.sourceCardDefinitionId)
      ? { sourceCardDefinitionId: choice.sourceCardDefinitionId }
      : {}),
    ...(continuation ? { continuation } : {}),
    ...(runStartExposure ? { runnerRunStartExposure: runStartExposure } : {}),
    ...(corpStartDrawQuote ? { corpStartDrawQuote } : {}),
    ...(iceRezPayment ? { corpIceRezPayment: iceRezPayment } : {}),
    ...(traceCorpPayment
      ? {
          traceCorpPayment: {
            bid: traceCorpPayment.bid,
            minimumSpecializedAmount: traceCorpPayment.minimumSpecializedAmount,
            requiredTraceCounters: traceCorpPayment.requiredTraceCounters,
          },
        }
      : {}),
    ...(agendaPurgeArchivesProtectionQuote
      ? { agendaPurgeArchivesProtectionQuote }
      : {}),
    prompt: choice.prompt,
    kind: choice.kind,
    options: choice.options.map((option) => {
      const drawChoiceQuote =
        playerViewSide === "corp" && choice.side === "corp"
          ? validateCorpDrawChoiceQuote(
              choice,
              option,
              currentPrintedDrawBinding(choice, servers, run),
            )
          : undefined;
      const value = sanitizePrimitive(option.value);
      let metadata = sanitizeChoiceOptionMetadata(
        option.metadata,
        ownRig,
        servers,
      );
      if (
        choice.source === "successful_run.return_spare_part" &&
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        option.id !== "decline"
      ) {
        if (
          choice.stateVersion !== playerViewStateVersion ||
          value !== option.id ||
          option.id !== option.metadata?.targetCardInstanceId ||
          !isCardDefinitionId(option.metadata?.targetDefinitionId) ||
          !option.metadata.targetServerId ||
          !servers.some((s) => s.id === option.metadata?.targetServerId)
        )
          throw Error("invalid_spare_part_return_option");
        metadata = {
          ...metadata,
          targetCardInstanceId: option.metadata.targetCardInstanceId,
          targetDefinitionId: option.metadata.targetDefinitionId,
          targetServerId: option.metadata.targetServerId,
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "successful_run.program_reserve" &&
        option.id !== "decline"
      ) {
        const discount = option.metadata?.installDiscount;
        if (
          typeof discount !== "number" ||
          !Number.isSafeInteger(discount) ||
          discount < 0 ||
          !isNonEmptyString(option.metadata?.targetCardInstanceId) ||
          !isCardDefinitionId(option.metadata?.targetDefinitionId) ||
          !["hq", "rd", "archives"].includes(
            option.metadata?.successfulRunServerId ?? "",
          ) ||
          value !== option.id ||
          option.id !== option.metadata.targetCardInstanceId
        )
          throw Error("invalid_program_reserve_option");
        metadata = {
          ...metadata,
          targetCardInstanceId: option.metadata.targetCardInstanceId,
          targetDefinitionId: option.metadata.targetDefinitionId,
          installDiscount: discount,
          successfulRunServerId: option.metadata.successfulRunServerId!,
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "successful_run.tags_for_credits" &&
        option.id === "take_tags"
      ) {
        const tagAmount = option.metadata?.tagAmount;
        const creditAmount = option.metadata?.creditAmount;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !isNonEmptyString(choice.sourceCardInstanceId) ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          value !== "take_tags" ||
          typeof tagAmount !== "number" ||
          !Number.isSafeInteger(tagAmount) ||
          tagAmount <= 0 ||
          typeof creditAmount !== "number" ||
          !Number.isSafeInteger(creditAmount) ||
          creditAmount <= 0
        )
          throw Error("invalid_successful_run_tag_credit_metadata");
        metadata = { tagAmount, creditAmount };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source === "ice_encounter.optional_counter_subroutine" ||
          choice.source === "ice_encounter.optional_strength_counter") &&
        option.id === "use"
      ) {
        const amount = option.metadata?.amount;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        )
          throw Error("invalid_encounter_augmentation_counter_metadata");
        metadata = { ...metadata, amount };
        if (choice.source === "ice_encounter.optional_strength_counter") {
          const strength = option.metadata?.strength;
          if (
            typeof strength !== "number" ||
            !Number.isSafeInteger(strength) ||
            strength <= 0
          )
            throw Error("invalid_encounter_augmentation_strength_metadata");
          metadata = { ...metadata, strength };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp.start_of_run_redirect:") &&
        option.id.startsWith("ice_move_")
      ) {
        const context = /^corp\.start_of_run_redirect:\d+:([^:]+)$/.exec(
          choice.source,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !context ||
          !currentRunStartIceMoveTarget(servers, context[1]!, option)
        )
          throw Error("invalid_run_start_ice_move_metadata");
        metadata = { ...option.metadata };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp.start_of_run_redirect:") &&
        option.id.startsWith("ice_strength_")
      ) {
        const context = /^corp\.start_of_run_redirect:\d+:([^:]+)$/.exec(
          choice.source,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !context ||
          !currentRunStartIceStrengthTarget(servers, context[1]!, option)
        )
          throw Error("invalid_run_start_ice_strength_metadata");
        metadata = { ...option.metadata };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp_hand_archive.hq_before_access:") &&
        option.id === "overload_zero"
      ) {
        const m = option.metadata;
        if (
          value !== 0 ||
          choice.stateVersion !== playerViewStateVersion ||
          m?.optionKind !== "overload_without_targets" ||
          m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
          !servers.some((server) =>
            server.root.some(
              (card) =>
                card.known &&
                card.rezzed &&
                !card.maintenance &&
                card.controller === "corp" &&
                card.owner === "corp" &&
                card.instanceId === choice.sourceCardInstanceId &&
                card.definitionId === choice.sourceCardDefinitionId,
            ),
          )
        )
          throw Error("invalid_corp_hand_archive_zero_overload_metadata");
        metadata = {
          optionKind: "overload_without_targets",
          maintenanceSourceCardId: m.maintenanceSourceCardId!,
        };
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("corp_hand_archive.") &&
        option.metadata?.targetCardInstanceId !== undefined
      ) {
        const m = option.metadata;
        if (
          typeof value !== "string" ||
          m.targetCardInstanceId !== value ||
          !isCardDefinitionId(m.targetDefinitionId)
        )
          throw Error("invalid_corp_hand_archive_target_metadata");
        metadata = {
          ...metadata,
          targetCardInstanceId: m.targetCardInstanceId,
          targetDefinitionId: m.targetDefinitionId,
        };
        if (choice.source.startsWith("corp_hand_archive.access_recovery:")) {
          if (
            m.sourceCardInstanceId !== choice.sourceCardInstanceId ||
            m.maintenanceSourceCardId !== choice.sourceCardInstanceId ||
            typeof m.creditCost !== "number" ||
            !Number.isSafeInteger(m.creditCost) ||
            m.creditCost < 0 ||
            !servers.some((s) =>
              s.root.some(
                (c) =>
                  c.instanceId === m.sourceCardInstanceId &&
                  c.known &&
                  c.controller === "corp",
              ),
            )
          )
            throw Error("invalid_corp_hand_archive_recovery_cost");
          metadata = {
            ...metadata,
            sourceCardInstanceId: m.sourceCardInstanceId!,
            maintenanceSourceCardId: m.maintenanceSourceCardId!,
            creditCost: m.creditCost,
          };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source ===
          `scored_agenda.draw_or_install:${choice.sourceCardInstanceId}`
      ) {
        const m = option.metadata;
        if (option.id === "draw") {
          if (
            value !== "draw" ||
            !Number.isSafeInteger(m?.amount) ||
            m!.amount! < 1
          )
            throw Error("score_build_draw_metadata_invalid");
          metadata = { ...metadata, amount: m!.amount! };
        } else if (m?.secondaryAmount !== undefined) {
          if (!Number.isSafeInteger(m.secondaryAmount) || m.secondaryAmount < 1)
            throw Error("score_build_replacement_metadata_invalid");
          metadata = { ...metadata, secondaryAmount: m.secondaryAmount };
        }
      }
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source === "corp.install_hq_upgrades_same_fort" ||
          choice.source === "corp.exchange_rezzed_upgrade_from_rd")
      ) {
        const m = option.metadata;
        if (
          typeof value !== "string" ||
          m?.targetCardInstanceId !== value ||
          !isCardDefinitionId(m.targetDefinitionId) ||
          !m.targetServerId ||
          (m.targetServerId !== "new_remote" &&
            !servers.some((s) => s.id === m.targetServerId)) ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost! < 0 ||
          !Number.isSafeInteger(m.secondaryAmount) ||
          m.secondaryAmount! < 0
        )
          throw Error("hq_upgrade_install_metadata_invalid");
        metadata = {
          ...metadata,
          targetCardInstanceId: value,
          targetDefinitionId: m.targetDefinitionId,
          targetServerId: m.targetServerId,
          creditCost: m.creditCost!,
          secondaryAmount: m.secondaryAmount!,
        };
        if (choice.source === "corp.exchange_rezzed_upgrade_from_rd") {
          const predecessor = servers
            .flatMap((server) => server.root)
            .find((card) => card.instanceId === m.sourceCardInstanceId);
          if (
            !predecessor ||
            predecessor.definitionId !== m.sourceDefinitionId ||
            !isCardDefinitionId(m.sourceDefinitionId) ||
            !servers.some(
              (server) =>
                server.id === m.targetServerId &&
                server.root.some(
                  (card) => card.instanceId === m.sourceCardInstanceId,
                ),
            )
          )
            throw Error("upgrade_exchange_predecessor_metadata_invalid");
          metadata = {
            ...metadata,
            sourceCardInstanceId: m.sourceCardInstanceId!,
            sourceDefinitionId: m.sourceDefinitionId,
          };
        }
      }
      if (choice.source === "successful_run.corp_stored_access_limit") {
        const m = option.metadata;
        if (
          playerViewSide !== "corp" ||
          choice.side !== "corp" ||
          choice.stateVersion !== playerViewStateVersion ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          !choice.sourceCardInstanceId ||
          !["use", "decline"].includes(option.id) ||
          value !== option.id ||
          m?.optionKind !== option.id ||
          typeof m.amount !== "number" ||
          !Number.isSafeInteger(m.amount) ||
          m.amount < 1 ||
          (m.targetServerId !== "hq" && m.targetServerId !== "rd") ||
          !servers.some(
            (s) =>
              s.id === m.targetServerId &&
              s.root.some(
                (c) =>
                  c.instanceId === choice.sourceCardInstanceId &&
                  c.known &&
                  c.rezzed &&
                  !c.maintenance &&
                  c.definitionId === choice.sourceCardDefinitionId,
              ),
          )
        )
          throw Error("stored_access_limit_choice_metadata_invalid");
        metadata = {
          optionKind: m.optionKind,
          amount: m.amount,
          targetServerId: m.targetServerId,
        };
      }
      if (choice.source === "successful_run.tag_toll") {
        const m = option.metadata;
        if (
          playerViewSide !== "runner" ||
          choice.side !== "runner" ||
          choice.stateVersion !== playerViewStateVersion ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          !choice.sourceCardInstanceId ||
          !["pay", "take_tag"].includes(option.id) ||
          value !== option.id ||
          typeof m?.creditCost !== "number" ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost < 0 ||
          typeof m.amount !== "number" ||
          !Number.isSafeInteger(m.amount) ||
          m.amount <= 0 ||
          !servers.some((s) => s.id === m.targetServerId)
        )
          throw Error("successful_run_tag_toll_metadata_invalid");
        metadata = {
          creditCost: m.creditCost,
          amount: m.amount,
          targetServerId: m.targetServerId!,
        };
      }
      const reserveChoice =
        choice.source === "corp_start.ice_reserve" ||
        readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
          CORP_FORT_RUN_ICE_RESERVE_KIND;
      if (reserveChoice && option.id !== "decline") {
        const m = option.metadata;
        if (
          playerViewSide !== "corp" ||
          choice.side !== "corp" ||
          choice.stateVersion !== playerViewStateVersion ||
          !isNonEmptyString(choice.sourceCardInstanceId) ||
          !isCardDefinitionId(choice.sourceCardDefinitionId) ||
          !isNonEmptyString(value) ||
          typeof m?.creditCost !== "number" ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost < 0 ||
          !isNonEmptyString(m.targetServerId) ||
          !(
            m.targetServerId === "new_remote" ||
            servers.some((server) => server.id === m.targetServerId)
          )
        )
          throw Error("corp_ice_reserve_option_binding_invalid");
        metadata = {
          ...metadata,
          creditCost: m.creditCost,
          targetServerId: m.targetServerId,
        };
      }
      const scoredInstallServerId = option.metadata?.targetServerId;
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        (choice.source ===
          `card_implementation.score_install_hq_ice_on_distinct_forts:${choice.sourceCardInstanceId}` ||
          choice.source ===
            `scored_agenda.draw_or_install:${choice.sourceCardInstanceId}`) &&
        typeof scoredInstallServerId === "string" &&
        (scoredInstallServerId === "new_remote" ||
          servers.some((server) => server.id === scoredInstallServerId))
      ) {
        const index = option.metadata?.iceInstallIndex;
        const count =
          scoredInstallServerId === "new_remote"
            ? 0
            : servers.find((server) => server.id === scoredInstallServerId)!.ice
                .length;
        if (
          index !== undefined &&
          (!Number.isSafeInteger(index) || index < 0 || index > count)
        )
          throw Error("corp_ice_install_choice_position_invalid");
        metadata = {
          ...metadata,
          targetServerId: scoredInstallServerId,
          ...(index === undefined ? {} : { iceInstallIndex: index }),
        };
      }
      const source = option.metadata?.traceCorpPaymentSource;
      const iceRezSource = option.metadata?.corpIceRezPaymentSource;
      if (iceRezPayment && iceRezSource) {
        const current = iceRezPayment.sources.find(
          (s) => s.sourceCardInstanceId === iceRezSource.sourceCardInstanceId,
        );
        if (current && JSON.stringify(current) === JSON.stringify(iceRezSource))
          metadata = { ...metadata, corpIceRezPaymentSource: { ...current } };
      }
      if (
        traceCorpPayment &&
        source &&
        (source.kind === "corp_trace_bit_pool" ||
          source.kind === "corp_trace_counter_pool") &&
        Number.isSafeInteger(source.maxAmount) &&
        Number.isSafeInteger(source.recommendedAmount)
      ) {
        metadata = {
          ...metadata,
          traceCorpPaymentSource: {
            kind: source.kind,
            maxAmount: source.maxAmount,
            recommendedAmount: source.recommendedAmount,
          },
        };
      }
      const runnerStartDelayedAgendaPoints =
        option.metadata?.runnerStartDelayedAgendaPoints;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.kind === "select_cards" &&
        choice.visibility === "hidden_info_barrier" &&
        choice.stateVersion === playerViewStateVersion &&
        choice.source === "runner_start.order:" + playerViewStateVersion &&
        typeof value === "string" &&
        option.id === "source_" + value &&
        isNonNegativeSafeInteger(runnerStartDelayedAgendaPoints)
      ) {
        metadata = { ...metadata, runnerStartDelayedAgendaPoints };
      }
      const optionKind = option.metadata?.optionKind;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        ([
          "v120.event_modification.prevent",
          "v120.event_modification.avoid",
        ].includes(choice.source) ||
          choice.source.startsWith("v120.event_modification.trash_targets:")) &&
        option.metadata?.preventionSourceIndex !== undefined
      ) {
        const m = option.metadata;
        if (
          !Number.isSafeInteger(m.preventionSourceIndex) ||
          m.preventionSourceIndex! < 0 ||
          typeof m.sourceCardInstanceId !== "string" ||
          !ownRig.some(
            (c) => c.instanceId === m.sourceCardInstanceId && c.known,
          ) ||
          !Number.isSafeInteger(m.creditCost) ||
          m.creditCost! < 0 ||
          !Number.isSafeInteger(m.amount) ||
          m.amount! <= 0 ||
          (m.maintenanceSourceCardId !== undefined &&
            m.maintenanceSourceCardId !== m.sourceCardInstanceId) ||
          (m.tagAvoidanceDrawAmount !== undefined &&
            (!Number.isSafeInteger(m.tagAvoidanceDrawAmount) ||
              m.tagAvoidanceDrawAmount <= 0))
        )
          throw Error("invalid_current_maintenance_prevention_option");
        metadata = {
          ...metadata,
          sourceCardInstanceId: m.sourceCardInstanceId,
          preventionSourceIndex: m.preventionSourceIndex!,
          ...(m.optionKind === "select_protected_cards" ||
          m.optionKind === "protect_installed_card"
            ? { optionKind: m.optionKind }
            : {}),
          ...(m.optionKind === "protect_installed_card" &&
          typeof m.targetCardInstanceId === "string" &&
          ownRig.some((c) => c.known && c.instanceId === m.targetCardInstanceId)
            ? { targetCardInstanceId: m.targetCardInstanceId }
            : {}),
          creditCost: m.creditCost!,
          ...(m.preventionPoolCreditCost !== undefined &&
          Number.isSafeInteger(m.preventionPoolCreditCost) &&
          m.preventionPoolCreditCost >= 0 &&
          m.preventionPoolCreditCost <= m.creditCost!
            ? { preventionPoolCreditCost: m.preventionPoolCreditCost }
            : {}),
          amount: m.amount!,
          ...(m.maintenanceSourceCardId
            ? { maintenanceSourceCardId: m.maintenanceSourceCardId }
            : {}),
          ...(m.tagAvoidanceDrawAmount !== undefined
            ? { tagAvoidanceDrawAmount: m.tagAvoidanceDrawAmount }
            : {}),
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.stateVersion === playerViewStateVersion &&
        choice.source === "v120.event_modification.avoid" &&
        optionKind === "prevent_tag" &&
        option.metadata?.tagAvoidanceSpendsMeatProtectionWhileTagged === true
      ) {
        metadata = {
          ...metadata,
          tagAvoidanceSpendsMeatProtectionWhileTagged: true,
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v120.event_modification.prevent" &&
        optionKind === "prevent_damage"
      ) {
        const amount = option.metadata?.amount;
        if (
          typeof amount !== "number" ||
          !Number.isSafeInteger(amount) ||
          amount <= 0
        )
          throw new Error("invalid_runner_damage_prevention_amount");
        metadata = { ...metadata, optionKind, amount };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v120.event_modification.interrupt" &&
        (optionKind === "backup_trashed_programs" ||
          optionKind === "allow_trash")
      ) {
        if (
          optionKind === "backup_trashed_programs" &&
          (!metadata?.sourceCardInstanceId ||
            !Number.isSafeInteger(option.metadata?.amount) ||
            Number(option.metadata?.amount) <= 0)
        )
          throw new Error("invalid_runner_program_backup_source_binding");
        metadata = { ...metadata, optionKind };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source.startsWith("v120.event_modification.trash_targets:") &&
        optionKind === "backup_program_target"
      ) {
        const target = option.metadata?.targetCardInstanceId;
        if (
          !target ||
          !ownRig.some(
            (card) =>
              card.known &&
              card.type === "program" &&
              card.instanceId === target,
          )
        )
          throw new Error("invalid_runner_program_backup_target_binding");
        metadata = { ...metadata, optionKind, targetCardInstanceId: target };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v121.replacement.damage" &&
        (option.metadata?.optionKind === "flatline_replacement_from_grip" ||
          option.metadata?.optionKind === "flatline_replacement_installed" ||
          option.metadata?.optionKind === "play_identity_donor" ||
          option.metadata?.optionKind === "do_not_replace")
      ) {
        metadata = {
          ...metadata,
          optionKind: option.metadata.optionKind,
          ...(Number.isSafeInteger(option.metadata.amount) &&
          Number(option.metadata.amount) > 0
            ? { amount: Number(option.metadata.amount) }
            : {}),
        };
      }
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        choice.source === "v121.replacement.damage" &&
        option.metadata?.sourceCardInstanceId !== undefined
      ) {
        const sourceId = option.metadata.sourceCardInstanceId;
        if (
          !isNonEmptyString(sourceId) ||
          ![...ownGrip, ...ownRig].some(
            (card) => card.known && card.instanceId === sourceId,
          )
        ) {
          throw new Error("invalid_runner_damage_replacement_source_binding");
        }
        metadata = { ...metadata, sourceCardInstanceId: sourceId };
      }
      if (
        metadata &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
          CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND &&
        option.metadata
      ) {
        const kinds = option.metadata.temporaryEncounterSubroutineTypes;
        const additional =
          option.metadata.temporaryEncounterHasAdditionalMechanics;
        if (
          Array.isArray(kinds) &&
          kinds.every((kind) => typeof kind === "string") &&
          typeof additional === "boolean"
        ) {
          metadata.temporaryEncounterSubroutineTypes = [...kinds];
          metadata.temporaryEncounterHasAdditionalMechanics = additional;
        }
        if (
          typeof option.metadata.temporaryEncounterBreakQuoteJson === "string"
        ) {
          metadata.temporaryEncounterBreakQuoteJson =
            option.metadata.temporaryEncounterBreakQuoteJson;
        }
      }
      if (
        metadata &&
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source.startsWith("p3_35.access_payment:") &&
        typeof option.metadata?.accessPaymentNoOpCertified === "boolean"
      ) {
        metadata.accessPaymentNoOpCertified =
          option.metadata.accessPaymentNoOpCertified;
      }
      const hqInstallRezOptionQuote = sanitizeCorpOptionalRezChoiceQuote(
        option.hqInstallRezOptionQuote,
        {
          choiceId: choice.choiceId,
          optionId: option.id,
          stateVersion: playerViewStateVersion,
          choiceStateVersion: choice.stateVersion,
          actorPrivateCorpChoice:
            playerViewSide === "corp" && choice.side === "corp",
          optionValue: option.value,
          optionCard: option.card,
          ownCredits,
          ownAgendaPoints,
          ownScoreArea,
          servers,
        },
      );
      const offeredIceInstall = option.corpIceInstallQuote;
      if (
        offeredIceInstall &&
        (playerViewSide !== "corp" ||
          choice.side !== "corp" ||
          offeredIceInstall.schemaVersion !== 1 ||
          offeredIceInstall.stateVersion !== playerViewStateVersion ||
          choice.stateVersion !== playerViewStateVersion ||
          offeredIceInstall.choiceId !== choice.choiceId ||
          offeredIceInstall.optionId !== option.id ||
          offeredIceInstall.sourceCardInstanceId !==
            choice.sourceCardInstanceId ||
          offeredIceInstall.sourceDefinitionId !==
            choice.sourceCardDefinitionId ||
          offeredIceInstall.cardId !== option.value ||
          offeredIceInstall.targetServerId !==
            option.metadata?.targetServerId ||
          offeredIceInstall.installCredits !== option.metadata?.creditCost ||
          offeredIceInstall.iceInstallIndex !==
            option.metadata?.iceInstallIndex ||
          (offeredIceInstall.iceInstallIndex !== undefined &&
            (!Number.isSafeInteger(offeredIceInstall.iceInstallIndex) ||
              offeredIceInstall.iceInstallIndex < 0)) ||
          typeof offeredIceInstall.actionId !== "string" ||
          !Number.isSafeInteger(offeredIceInstall.definitionId) ||
          offeredIceInstall.definitionId <= 0 ||
          !Number.isSafeInteger(offeredIceInstall.installCredits) ||
          offeredIceInstall.installCredits < 0 ||
          !offeredIceInstall.projection)
      )
        throw Error("corp_ice_install_choice_quote_invalid");
      const corpIceInstallQuote = offeredIceInstall
        ? ({
            schemaVersion: offeredIceInstall.schemaVersion,
            actionId: offeredIceInstall.actionId,
            stateVersion: offeredIceInstall.stateVersion,
            choiceId: offeredIceInstall.choiceId,
            optionId: offeredIceInstall.optionId,
            sourceCardInstanceId: offeredIceInstall.sourceCardInstanceId,
            sourceDefinitionId: offeredIceInstall.sourceDefinitionId,
            cardId: offeredIceInstall.cardId,
            definitionId: offeredIceInstall.definitionId,
            targetServerId: offeredIceInstall.targetServerId,
            installCredits: offeredIceInstall.installCredits,
            ...(offeredIceInstall.iceInstallIndex === undefined
              ? {}
              : { iceInstallIndex: offeredIceInstall.iceInstallIndex }),
            projection: sanitizeAllowedPrimitiveRecord(
              offeredIceInstall.projection,
              CORP_ICE_INSTALL_PROJECTION_KEYS,
            ),
          } satisfies CorpIceInstallChoiceQuote)
        : undefined;
      const forcedIceRezQuote =
        playerViewSide === "corp" && choice.side === "corp"
          ? sanitizeForcedIceRezChoiceQuote(
              option.forcedIceRezQuote,
              {
                choice,
                option,
                stateVersion: playerViewStateVersion,
                ownCredits,
                ownAgendaPoints,
                ice: forcedIce,
                serverId: forcedServer?.id,
              },
              sanitizeVisibleEffectiveIceRunQuote,
            )
          : undefined;
      const archivesRezQuote =
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.archives_root_install_rez"
          ? sanitizeCorpArchivesRootRezQuote(option, playerViewStateVersion)
          : undefined;
      if (
        playerViewSide === "corp" &&
        choice.side === "corp" &&
        choice.source === "corp.normal_root_advance_reward"
      ) {
        const m = option.metadata;
        const server = servers.find((s) => s.id === m?.targetServerId);
        const target = server?.root.find(
          (c) => c.instanceId === m?.targetCardInstanceId,
        );
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !m ||
          !target?.known ||
          !isNonNegativeSafeInteger(m.creditCost) ||
          !isNonNegativeSafeInteger(m.amount) ||
          m.amount === 0 ||
          typeof m.targetRezQuoteComplete !== "boolean" ||
          (m.targetRezQuoteComplete === true &&
            !isNonNegativeSafeInteger(m.targetRezCredits)) ||
          !isNonNegativeSafeInteger(m.sourceRootPosition) ||
          server!.root.indexOf(target) + 1 !== m.sourceRootPosition
        )
          throw Error("invalid_normal_advance_reward_quote");
        metadata = {
          ...metadata,
          targetCardInstanceId: target.instanceId,
          targetServerId: server!.id,
          sourceRootPosition: m.sourceRootPosition,
          creditCost: m.creditCost,
          amount: m.amount,
          targetRezQuoteComplete: m.targetRezQuoteComplete,
          ...(m.targetRezQuoteComplete === true
            ? { targetRezCredits: m.targetRezCredits }
            : {}),
        };
      }
      const normalDraw =
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        (choice.source === "maintenance.normal_completion_draw" ||
          choice.source === "installation.first_reinstallation_draw" ||
          choice.source === "damage.first_suffered_draw") &&
        option.id === "draw";
      let runnerDrawProjection: typeof option.runnerDrawProjection;
      if (normalDraw) {
        const q = option.runnerDrawProjection;
        if (
          choice.stateVersion !== playerViewStateVersion ||
          !q ||
          q.schemaVersion !== RUNNER_DRAW_PROJECTION_SCHEMA_VERSION ||
          ![
            q.projectedGrossDrawCount,
            q.projectedPostDrawDispositionCount,
            q.projectedNetHandDelta,
            q.visibleDrawTaxSourceCount,
          ].every(isNonNegativeSafeInteger) ||
          q.projectedGrossDrawCount - q.projectedPostDrawDispositionCount !==
            q.projectedNetHandDelta ||
          !isNonNegativeSafeInteger(option.metadata?.amount) ||
          option.metadata!.amount! <= 0 ||
          !ownRig.some(
            (c) =>
              c.known &&
              c.instanceId === choice.sourceCardInstanceId &&
              c.definitionId === choice.sourceCardDefinitionId,
          )
        )
          throw Error("invalid_normal_maintenance_draw_quote");
        runnerDrawProjection = {
          schemaVersion: q.schemaVersion,
          projectedGrossDrawCount: q.projectedGrossDrawCount,
          projectedPostDrawDispositionCount:
            q.projectedPostDrawDispositionCount,
          projectedNetHandDelta: q.projectedNetHandDelta,
          visibleDrawTaxSourceCount: q.visibleDrawTaxSourceCount,
        };
        metadata = { ...metadata, amount: option.metadata!.amount! };
      }
      if (
        choice.source === "runner_start.reserve_trade" &&
        playerViewSide === "runner"
      ) {
        const m = option.metadata;
        if (
          choice.side !== "runner" ||
          !option.card?.known ||
          option.card.instanceId !== option.value ||
          option.card.programReserve?.sourceCardId !==
            choice.sourceCardInstanceId ||
          !m ||
          !["sell", "return", "keep", "install"].includes(m.optionKind ?? "") ||
          (option.id === "sell" &&
            (typeof m.creditAmount !== "number" ||
              !Number.isSafeInteger(m.creditAmount) ||
              m.creditAmount < 0))
        )
          throw Error("invalid_reserve_trade_option");
        if (
          m.optionKind === "install" &&
          (!Number.isSafeInteger(m.installPoolCreditCost) ||
            m.installPoolCreditCost! < 0)
        )
          throw Error("invalid_reserve_trade_payment_quote");
        metadata = {
          ...metadata,
          optionKind: m.optionKind!,
          ...(m.optionKind === "install"
            ? { installPoolCreditCost: m.installPoolCreditCost! }
            : {}),
          ...(option.id === "sell" ? { creditAmount: m.creditAmount! } : {}),
        };
      }
      let runnerInstallAction: LegalAction | undefined;
      if (
        playerViewSide === "runner" &&
        choice.side === "runner" &&
        (choice.source === "runner.draw_then_optional_grip_install" ||
          (choice.source === "runner_start.reserve_trade" &&
            option.id !== "sell" &&
            option.id !== "keep" &&
            option.id !== "return"))
      ) {
        const q = option.runnerInstallAction;
        if (
          !q ||
          choice.stateVersion !== playerViewStateVersion ||
          q.expiresAtStateVersion !== playerViewStateVersion ||
          q.side !== "runner" ||
          q.type !== "install_card" ||
          !option.card?.known ||
          option.card.instanceId !== option.value ||
          q.payload?.cardId !== option.value ||
          !["program", "hardware"].includes(option.card.type ?? "") ||
          q.costs.some((cost) => (cost.clicks ?? 0) !== 0)
        )
          throw Error("invalid_runner_optional_grip_install_quote");
        if (
          !Number.isSafeInteger(option.metadata?.installPoolCreditCost) ||
          option.metadata!.installPoolCreditCost! < 0
        )
          throw Error("invalid_runner_optional_install_pool_quote");
        metadata = {
          ...metadata,
          installPoolCreditCost: option.metadata!.installPoolCreditCost!,
        };
        runnerInstallAction = sanitizeLegalAction(q);
      }
      const subroutineModeQuote =
        choice.source === "printed_subroutine.mode" ||
        choice.source === "printed_subroutine.payment"
          ? sanitizeSubroutineModeQuote(option.subroutineModeQuote)
          : undefined;
      const runnerProgramTrashQuote = sanitizeRunnerProgramTrashQuote(
        option.runnerProgramTrashQuote,
        {
          side: playerViewSide,
          stateVersion: playerViewStateVersion,
          choice,
          optionId: option.id,
          target: value,
        },
        sanitizeVisibleCard,
      );
      return {
        id: option.id,
        ...(() => {
          const q = sanitizeCorpRunStartOptionQuote(
            option,
            choice,
            playerViewSide,
            playerViewStateVersion,
            sanitizeVisibleCard,
          );
          return q ? { corpRunStartOptionQuote: q } : {};
        })(),
        ...(() => {
          const q = sanitizeRunnerPreventionOptionQuote(
            option.runnerPreventionQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choice,
              optionId: option.id,
            },
            sanitizeVisibleCard,
          );
          return q ? { runnerPreventionQuote: q } : {};
        })(),
        ...(() => {
          const q = sanitizeRunnerRunPaymentQuote(
            option.runnerRunPaymentQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choiceId: choice.choiceId,
              optionId: option.id,
            },
          );
          return q
            ? {
                runnerRunPaymentQuote: q.complete
                  ? {
                      ...q,
                      after: sanitizeRunnerRunContinuationBoard(
                        q.after,
                        q.stateVersion,
                      ),
                    }
                  : q,
              }
            : {};
        })(),
        ...(() => {
          const q = sanitizeRunnerTrashPreventionQuote(
            option.runnerTrashPreventionQuote,
            {
              side: playerViewSide,
              stateVersion: playerViewStateVersion,
              choice,
              optionId: option.id,
            },
          );
          return q
            ? {
                runnerTrashPreventionQuote: q.complete
                  ? {
                      ...q,
                      outcomes: q.outcomes.map((o) => ({
                        ...o,
                        after: sanitizeRunnerRunContinuationBoard(
                          o.after,
                          q.stateVersion,
                        ),
                        ...(o.currentEncounterIce
                          ? {
                              currentEncounterIce:
                                sanitizeVisibleCardWithOptions(
                                  o.currentEncounterIce,
                                  { allowEncounteredIceRunQuote: true },
                                ),
                            }
                          : {}),
                      })),
                    }
                  : q,
              }
            : {};
        })(),
        ...(runnerProgramTrashQuote ? { runnerProgramTrashQuote } : {}),
        label: option.label,
        ...(option.publicLabel !== undefined
          ? { publicLabel: option.publicLabel }
          : {}),
        ...(value !== undefined ? { value } : {}),
        ...(option.selectable !== undefined
          ? { selectable: option.selectable }
          : {}),
        ...(metadata ? { metadata } : {}),
        ...(option.card ? { card: sanitizeVisibleCard(option.card) } : {}),
        ...(hqInstallRezOptionQuote ? { hqInstallRezOptionQuote } : {}),
        ...(corpIceInstallQuote ? { corpIceInstallQuote } : {}),
        ...(forcedIceRezQuote ? { forcedIceRezQuote } : {}),
        ...(archivesRezQuote
          ? { corpArchivesRootRezQuote: archivesRezQuote }
          : {}),
        ...(subroutineModeQuote ? { subroutineModeQuote } : {}),
        ...(runnerDrawProjection ? { runnerDrawProjection } : {}),
        ...(drawChoiceQuote ? { corpDrawChoiceQuote: drawChoiceQuote } : {}),
        ...(runnerInstallAction ? { runnerInstallAction } : {}),
      };
    }),
    minSelections: choice.minSelections,
    maxSelections: choice.maxSelections,
    ...(choice.selectionOrdering
      ? { selectionOrdering: choice.selectionOrdering }
      : {}),
    ...(choice.deckTopOrderPresentation
      ? {
          deckTopOrderPresentation: sanitizeDeckOrderPresentation(
            choice.deckTopOrderPresentation,
          ),
        }
      : {}),
    stateVersion: choice.stateVersion,
    visibility: choice.visibility,
    ...(stackSearchResolution ? { stackSearchResolution } : {}),
    ...(cardSearchPresentation ? { cardSearchPresentation } : {}),
  };
}

function sanitizeDeckOrderPresentation(
  value: NonNullable<VisibleChoiceRequest["deckTopOrderPresentation"]>,
) {
  if (
    (value.deck !== "rd" && value.deck !== "stack") ||
    !Number.isSafeInteger(value.drawCount) ||
    value.drawCount < 0 ||
    (value.placement !== undefined && value.placement !== "bottom")
  )
    throw Error("invalid_deck_order_presentation");
  return {
    deck: value.deck,
    drawCount: value.drawCount,
    ...(value.placement ? { placement: value.placement } : {}),
  };
}

function sanitizeChoiceContinuation(
  value: VisibleChoiceRequest["continuation"],
  stateVersion: number,
  playerViewSide: Side,
  choiceSide: Side,
  sourceCardInstanceId: string | undefined,
  sourceCardDefinitionId: number | undefined,
): VisibleChoiceRequest["continuation"] | undefined {
  if (playerViewSide !== choiceSide || !value) return undefined;
  if (
    typeof value.originActionId !== "string" ||
    value.originActionId.length === 0 ||
    value.createdAtStateVersion !== stateVersion
  ) {
    return undefined;
  }
  if (
    value.family === "optional_trace" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    Number.isSafeInteger(value.traceLimit) &&
    value.traceLimit >= 0 &&
    value.successEffect.type === "add_tag" &&
    Number.isSafeInteger(value.successEffect.amount) &&
    value.successEffect.amount > 0
  ) {
    return {
      ...value,
      successEffect: { type: "add_tag", amount: value.successEffect.amount },
    };
  }
  if (
    value.family === "corp_advancement_counter" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    ["place", "move", "reward"].includes(value.mode) &&
    (value.sourceCapabilityId === undefined ||
      (value.mode === "place" &&
        Number.isSafeInteger(value.sourceCapabilityId) &&
        value.sourceCapabilityId > 0))
  )
    return {
      family: value.family,
      mode: value.mode,
      originActionId: value.originActionId,
      createdAtStateVersion: stateVersion,
      ...(value.sourceCapabilityId !== undefined
        ? { sourceCapabilityId: value.sourceCapabilityId }
        : {}),
      ...(value.sourceServerId ? { sourceServerId: value.sourceServerId } : {}),
    };
  if (
    value.family === "corp_start_turn_tag_roll" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    isNonEmptyString(sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    Number.isSafeInteger(value.runAttempts) &&
    value.runAttempts > 0 &&
    value.dieFaces === 6 &&
    Number.isSafeInteger(value.tagOn) &&
    value.tagOn >= 1 &&
    value.tagOn <= value.dieFaces
  )
    return {
      family: value.family,
      originActionId: value.originActionId,
      createdAtStateVersion: stateVersion,
      sourceCardInstanceId,
      sourceCardDefinitionId: value.sourceCardDefinitionId,
      runAttempts: value.runAttempts,
      dieFaces: value.dieFaces,
      tagOn: value.tagOn,
    };
  if (
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    isCorpArchivesRootContinuation(
      value,
      sourceCardInstanceId,
      sourceCardDefinitionId,
    )
  )
    return { ...value };
  if (
    value.family === "corp_scored_agenda_hq_shuffle" &&
    playerViewSide === "corp" &&
    choiceSide === "corp" &&
    typeof value.agendaInstanceId === "string" &&
    value.agendaInstanceId.length > 0 &&
    Number.isSafeInteger(value.creditPerAgendaPoint) &&
    value.creditPerAgendaPoint > 0
  ) {
    return { ...value };
  }
  if (
    value.family === "card_effect_discard_from_grip" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId
  )
    return { ...value };
  if (
    value.family === "runner_hidden_draw_keep_or_top_replacement" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    value.drawnCardInstanceIds.length > 0 &&
    value.drawnCardInstanceIds.every(isNonEmptyString) &&
    new Set(value.drawnCardInstanceIds).size ===
      value.drawnCardInstanceIds.length
  ) {
    return {
      ...value,
      drawnCardInstanceIds: [...value.drawnCardInstanceIds],
    };
  }
  if (
    value.family === "runner_grip_install_with_temporary_credits" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    typeof value.sourceCardInstanceId === "string" &&
    value.sourceCardInstanceId.length > 0 &&
    typeof value.sourceCardDefinitionId === "number" &&
    value.sourceCardDefinitionId > 0 &&
    typeof value.sourceCapabilityKey === "string" &&
    value.sourceCapabilityKey.length > 0 &&
    Number.isSafeInteger(value.temporaryCredits) &&
    value.temporaryCredits > 0 &&
    value.allowedTypes.length > 0 &&
    value.allowedTypes.length <= 2 &&
    new Set(value.allowedTypes).size === value.allowedTypes.length &&
    value.allowedTypes.every(
      (cardType) => cardType === "program" || cardType === "hardware",
    )
  ) {
    return { ...value, allowedTypes: [...value.allowedTypes] };
  }
  if (
    value.family === "runner_post_break_stealth_loss" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.breakerInstanceId) &&
    Number.isSafeInteger(value.requiredLoss) &&
    value.requiredLoss > 0 &&
    (value.sourceMode === "single_stealth_card" ||
      value.sourceMode === "any_stealth_cards")
  ) {
    return { ...value };
  }
  if (
    value.family === "runner_program_trash_before_install" &&
    playerViewSide === "runner" &&
    choiceSide === "runner" &&
    isNonEmptyString(value.sourceCardInstanceId) &&
    value.sourceCardInstanceId === sourceCardInstanceId &&
    isCardDefinitionId(value.sourceCardDefinitionId) &&
    value.sourceCardDefinitionId === sourceCardDefinitionId &&
    (value.selectedCardId === undefined ||
      isNonEmptyString(value.selectedCardId)) &&
    (value.selectedSubtype === undefined ||
      isNonEmptyString(value.selectedSubtype))
  ) {
    if (value.programReserve) {
      const reserve = value.programReserve;
      if (
        !isNonEmptyString(reserve.sourceCardId) ||
        !isCardDefinitionId(reserve.sourceDefinitionId) ||
        !isNonNegativeSafeInteger(reserve.preparedTurnSerial) ||
        !isNonNegativeSafeInteger(reserve.installDiscount)
      )
        throw Error("invalid_program_reserve_install_continuation");
      return {
        ...value,
        programReserve: {
          sourceCardId: reserve.sourceCardId,
          sourceDefinitionId: reserve.sourceDefinitionId,
          preparedTurnSerial: reserve.preparedTurnSerial,
          installDiscount: reserve.installDiscount,
        },
      };
    }
    return { ...value };
  }
  return undefined;
}

function sanitizeCorpOptionalRezChoiceQuote(
  value: unknown,
  expected: {
    choiceId: string;
    optionId: string;
    stateVersion: number;
    choiceStateVersion: number;
    actorPrivateCorpChoice: boolean;
    optionValue: unknown;
    optionCard: VisibleCard | undefined;
    ownCredits: number;
    ownAgendaPoints: number;
    ownScoreArea: readonly VisibleCard[];
    servers: readonly PlayerView["servers"][number][];
  },
): CorpOptionalRezChoiceQuote | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const quote = value as Record<string, unknown>;
  const boundServer =
    typeof quote.targetServerId === "string"
      ? expected.servers.find((server) => server.id === quote.targetServerId)
      : undefined;
  const boundServerCard =
    quote.installedZone === "serverIce"
      ? boundServer?.ice.find((card) => card.instanceId === quote.cardId)
      : quote.installedZone === "serverRoot"
        ? boundServer?.root.find((card) => card.instanceId === quote.cardId)
        : undefined;
  if (
    quote.schemaVersion !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION ||
    !expected.actorPrivateCorpChoice ||
    quote.kind !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND ||
    quote.context !== "hq_to_new_remote_optional_rez" ||
    quote.choiceId !== expected.choiceId ||
    quote.optionId !== expected.optionId ||
    quote.stateVersion !== expected.stateVersion ||
    quote.stateVersion !== expected.choiceStateVersion ||
    !isNonEmptyString(quote.sourceAgendaId) ||
    !isNonEmptyString(quote.cardId) ||
    !isCardDefinitionId(quote.cardDefinitionId) ||
    expected.optionValue !== quote.cardId ||
    expected.optionCard?.known !== true ||
    expected.optionCard.instanceId !== quote.cardId ||
    expected.optionCard.definitionId !== quote.cardDefinitionId ||
    expected.optionCard.rezzed !== false ||
    !expected.ownScoreArea.some(
      (card) =>
        card.known === true &&
        card.type === "agenda" &&
        card.instanceId === quote.sourceAgendaId,
    ) ||
    !isNonEmptyString(quote.targetServerId) ||
    !isExistingCorpServerId(quote.targetServerId) ||
    !boundServer ||
    boundServerCard?.known !== true ||
    boundServerCard.definitionId !== quote.cardDefinitionId ||
    boundServerCard.rezzed !== false ||
    (quote.installedZone !== "serverIce" &&
      quote.installedZone !== "serverRoot") ||
    !isNonNegativeSafeInteger(quote.sequencePosition) ||
    quote.sequencePosition < 1 ||
    (quote.complete !== true && quote.complete !== false)
  )
    return undefined;

  const binding = {
    schemaVersion: CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
    kind: CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
    context: "hq_to_new_remote_optional_rez" as const,
    choiceId: quote.choiceId,
    optionId: quote.optionId,
    sourceAgendaId: quote.sourceAgendaId,
    cardId: quote.cardId,
    cardDefinitionId: quote.cardDefinitionId,
    targetServerId: quote.targetServerId,
    installedZone:
      quote.installedZone as CorpOptionalRezChoiceQuote["installedZone"],
    sequencePosition: quote.sequencePosition,
    stateVersion: quote.stateVersion,
  };
  if (quote.complete === false) {
    if (OPTIONAL_REZ_COMPLETE_QUOTE_FIELDS.some((field) => field in quote))
      return undefined;
    return { ...binding, complete: false };
  }

  const cardType = quote.cardType;
  const mandatoryAdditionalCosts = quote.mandatoryAdditionalCosts;
  const reductionSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.reductionSourceDefinitionIds,
  );
  const increaseSourceDefinitionIds = sanitizedCardDefinitionIds(
    quote.increaseSourceDefinitionIds,
  );
  const optionalModifierIdsValid =
    (quote.reductionSourceDefinitionIds === undefined ||
      reductionSourceDefinitionIds !== undefined) &&
    (quote.increaseSourceDefinitionIds === undefined ||
      increaseSourceDefinitionIds !== undefined) &&
    modifierDefinitionIdListsAreDisjoint(
      reductionSourceDefinitionIds,
      increaseSourceDefinitionIds,
    );
  if (
    (cardType !== "ice" && cardType !== "asset" && cardType !== "upgrade") ||
    (cardType === "ice") !== (quote.installedZone === "serverIce") ||
    !mandatoryAdditionalCosts ||
    typeof mandatoryAdditionalCosts !== "object" ||
    Array.isArray(mandatoryAdditionalCosts) ||
    !isNonNegativeSafeInteger(
      (mandatoryAdditionalCosts as Record<string, unknown>).agendaPoints,
    ) ||
    !isNonNegativeSafeInteger(quote.baseCredits) ||
    !isNonNegativeSafeInteger(quote.finalCredits) ||
    !isNonNegativeSafeInteger(quote.temporaryCreditsAvailable) ||
    !isNonNegativeSafeInteger(quote.temporaryCreditsApplied) ||
    !isNonNegativeSafeInteger(quote.regularCreditsAvailable) ||
    !isNonNegativeSafeInteger(quote.regularCreditsRequired) ||
    typeof quote.creditPayable !== "boolean" ||
    typeof quote.additionalCostsPayable !== "boolean" ||
    typeof quote.affordable !== "boolean" ||
    typeof quote.mandatoryContinuationComplete !== "boolean" ||
    typeof quote.rezAndMandatoryContinuationExecutable !== "boolean" ||
    (quote.rezAndMandatoryContinuationExecutable &&
      !quote.mandatoryContinuationComplete) ||
    !optionalModifierIdsValid ||
    quote.temporaryCreditsApplied !==
      Math.min(quote.temporaryCreditsAvailable, quote.finalCredits) ||
    quote.regularCreditsRequired !==
      quote.finalCredits - quote.temporaryCreditsApplied ||
    quote.creditPayable !==
      quote.regularCreditsAvailable >= quote.regularCreditsRequired ||
    quote.regularCreditsAvailable !== expected.ownCredits ||
    quote.additionalCostsPayable !==
      expected.ownAgendaPoints >=
        (mandatoryAdditionalCosts as { agendaPoints: number }).agendaPoints ||
    quote.affordable !== (quote.creditPayable && quote.additionalCostsPayable)
  )
    return undefined;

  return {
    ...binding,
    complete: true,
    cardType,
    baseCredits: quote.baseCredits,
    finalCredits: quote.finalCredits,
    mandatoryAdditionalCosts: {
      agendaPoints: (mandatoryAdditionalCosts as { agendaPoints: number })
        .agendaPoints,
    },
    ...(reductionSourceDefinitionIds ? { reductionSourceDefinitionIds } : {}),
    ...(increaseSourceDefinitionIds ? { increaseSourceDefinitionIds } : {}),
    temporaryCreditsAvailable: quote.temporaryCreditsAvailable,
    temporaryCreditsApplied: quote.temporaryCreditsApplied,
    regularCreditsAvailable: quote.regularCreditsAvailable,
    regularCreditsRequired: quote.regularCreditsRequired,
    creditPayable: quote.creditPayable,
    additionalCostsPayable: quote.additionalCostsPayable,
    affordable: quote.affordable,
    mandatoryContinuationComplete: quote.mandatoryContinuationComplete,
    rezAndMandatoryContinuationExecutable:
      quote.rezAndMandatoryContinuationExecutable,
  };
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function sanitizedStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.some((entry) => !isNonEmptyString(entry)))
    return undefined;
  const strings = value as string[];
  if (
    new Set(strings).size !== strings.length ||
    strings.some((entry, index) => index > 0 && strings[index - 1]! >= entry)
  )
    return undefined;
  return strings.slice();
}

function sanitizedCardDefinitionIds(
  value: unknown,
  options?: { allowRepeats?: boolean },
): number[] | undefined {
  return Array.isArray(value) && validOptionalCardDefinitionIds(value, options)
    ? value.slice()
    : undefined;
}

function modifierDefinitionIdListsAreDisjoint(
  reductionIds: readonly number[] | undefined,
  increaseIds: readonly number[] | undefined,
): boolean {
  if (!reductionIds || !increaseIds) return true;
  const reductions = new Set(reductionIds);
  return increaseIds.every((id) => !reductions.has(id));
}

function isExistingCorpServerId(
  value: string,
): value is CorpOptionalRezChoiceQuote["targetServerId"] {
  return /^r[1-9][0-9]*$/.test(value);
}

const OPTIONAL_REZ_COMPLETE_QUOTE_FIELDS = [
  "cardType",
  "baseCredits",
  "finalCredits",
  "mandatoryAdditionalCosts",
  "reductionSourceDefinitionIds",
  "increaseSourceDefinitionIds",
  "temporaryCreditsAvailable",
  "temporaryCreditsApplied",
  "regularCreditsAvailable",
  "regularCreditsRequired",
  "creditPayable",
  "additionalCostsPayable",
  "affordable",
  "mandatoryContinuationComplete",
  "rezAndMandatoryContinuationExecutable",
] as const;

import { validateCorpRootToHqQuote } from "./actions/corp-root-to-hq-facts";
import { validateCorpAccessRecoveryQuote } from "./actions/corp-access-recovery-facts";
import { validateMaintenanceAccessQuote } from "./actions/maintenance-access-facts";
import { validateCorpAccessDamagePaymentQuote } from "./actions/corp-access-damage-payment-facts";
import { validateMaintenancePreparationQuote } from "./actions/maintenance-preparation-facts";
import { validateRunnerProgramSwapQuote } from "./actions/runner-program-swap-facts";
import { validateRunnerPrepaidRunQuote } from "./actions/runner-prepaid-run-facts";
import { validateIncomeRepairQuote } from "./actions/maintenance-income-repair-facts";
import { validateIceMaintenanceRepairQuote } from "./actions/ice-maintenance-repair-facts";
import {
  validateCorpIceRezPaymentFacts,
  validateCorpIceRezPaymentQuote,
} from "./actions/corp-ice-rez-payment-facts";
import { validateCorpIceRezReservePreparation } from "./actions/corp-ice-rez-reserve-preparation-facts";

function sanitizeRunnerRunContinuationBoard(
  board: RunnerRunContinuationBoard,
  stateVersion: number,
): RunnerRunContinuationBoard {
  return {
    own: {
      credits: board.own.credits,
      ...(board.own.rig ? { rig: board.own.rig.map(sanitizeVisibleCard) } : {}),
      ...(board.own.memoryUsed !== undefined
        ? { memoryUsed: board.own.memoryUsed }
        : {}),
      ...(board.own.memoryLimit !== undefined
        ? { memoryLimit: board.own.memoryLimit }
        : {}),
      maxHandSize: board.own.maxHandSize,
      ...(board.own.freeNetOrCoreDamagePreventionRemaining !== undefined
        ? {
            freeNetOrCoreDamagePreventionRemaining:
              board.own.freeNetOrCoreDamagePreventionRemaining,
          }
        : {}),
      ...(board.own.runnerTraceSupportQuote
        ? {
            runnerTraceSupportQuote: structuredClone(
              board.own.runnerTraceSupportQuote,
            ),
          }
        : {}),
    },
    corpCredits: board.corpCredits,
    servers: board.servers.map((server) => ({
      id: server.id,
      label: server.label,
      ...(server.counterDisplays
        ? {
            counterDisplays: server.counterDisplays.map(sanitizeCounterDisplay),
          }
        : {}),
      ...(server.statuses
        ? { statuses: structuredClone(server.statuses) }
        : {}),
      ...(server.runnerAgendaStealCostQuote
        ? {
            runnerAgendaStealCostQuote: sanitizeRunnerServerStealCostQuote(
              server.runnerAgendaStealCostQuote,
              server.id,
              stateVersion,
            ),
          }
        : {}),
      ice: server.ice.map((c) =>
        sanitizeVisibleCardWithOptions(c, {
          allowEncounteredIceRunQuote: true,
        }),
      ),
      root: server.root.map((c) =>
        sanitizeVisibleCardWithOptions(c, {
          allowRunnerAgendaStealCostQuote: true,
          expectedRunnerStealServerId: server.id,
          expectedRunnerStealStateVersion: stateVersion,
        }),
      ),
    })),
  };
}

function sanitizeCorpTurnCompletionQuote(action: LegalAction) {
  const quote = action.corpTurnCompletionQuote!;
  if (
    action.type !== "end_turn" ||
    action.source !== "game_rule" ||
    action.side !== "corp" ||
    action.timingPoint !== "corp_action.main" ||
    quote.actionId !== action.actionId ||
    quote.stateVersion !== action.expiresAtStateVersion
  ) {
    throw new Error("Invalid Corp turn completion quote binding.");
  }
  const binding = {
    actionId: quote.actionId,
    stateVersion: quote.stateVersion,
  };
  if (quote.transition === "engine_continuation")
    return { ...binding, transition: quote.transition };
  if (
    !["corp_discard", "runner_turn_start", "obligation_debt_unpaid"].includes(
      quote.transition,
    ) ||
    !Number.isSafeInteger(quote.creditsPaid) ||
    quote.creditsPaid < 0 ||
    (quote.transition === "obligation_debt_unpaid" && quote.creditsPaid !== 0)
  ) {
    throw new Error("Invalid Corp turn completion quote outcome.");
  }
  return {
    ...binding,
    transition: quote.transition,
    creditsPaid: quote.creditsPaid,
  };
}

function sanitizeLegalAction(action: LegalAction): LegalAction {
  const scoreDevelopment = sanitizeCorpScoreDevelopmentQuote(action);
  const drawHorizon = currentCorpDrawHorizonQuote(action);
  const rezStateCost = sanitizeCorpRezStateCostQuote(action, (c) =>
    sanitizeVisibleCardWithOptions(c, { allowEncounteredIceRunQuote: true }),
  );
  const installedCardCost = validateRunnerInstalledCardCostQuote(action);
  const drawTax = validateRunnerDrawTaxQuote(action);
  const postPassDerez = validatePostPassDerezQuote(action);
  const preEncounterInstall = validatePreEncounterInstallQuote(action);
  const initialPoolInstall = validateInitialPoolInstallQuote(action);
  const privateRdOrder = validatePrivateRdOrderQuote(action);
  const runActionQuote = validateRunnerRunActionQuote(action);
  const strengthBoostQuote = validateRunnerStrengthBoostQuote(action);
  const encounterStrength = validateRunnerEncounterIceStrengthQuote(action);
  const reservePreparation = validateCorpIceRezReservePreparation(action);
  const iceRezPayment = validateCorpIceRezPaymentQuote(action);
  const handRepairQuote = validateRunnerMaintenanceHandRepairQuote(action);
  const activatedDraw = validateRunnerActivatedDrawQuote(action);
  const corpActivatedDraw = validateCorpActivatedDrawQuote(action);
  const installationReward = validateRunnerInstallationRewardQuote(action);
  const maintenanceDraw =
    validateRunnerNormalMaintenancePreparationQuote(action);
  const handPreparation = validateCorpHandPreparationQuote(action);
  const scoreDraw = validateCorpScoreDrawQuote(action);
  const installDiscount = validateRunnerInstallDiscountQuote(action);
  const programSearchPreparation =
    validateRunnerProgramSearchPreparationQuote(action);
  const runEncounter = validateRunEncounterProjectionQuote(action);
  const programSwapQuote = validateRunnerProgramSwapQuote(action);
  const sparePartMemory = validateRunnerSparePartMemoryQuote(action);
  const rootRescueQuote = validateCorpRootToHqQuote(action);
  const accessRecoveryQuote = validateCorpAccessRecoveryQuote(action);
  const maintenanceAccessQuote = validateMaintenanceAccessQuote(action);
  const accessDamagePaymentQuote = validateCorpAccessDamagePaymentQuote(action);
  const prepaidRunQuote = validateRunnerPrepaidRunQuote(action);
  const incomeRepairQuote = validateIncomeRepairQuote(action);
  const iceMaintenanceRepair = validateIceMaintenanceRepairQuote(action);
  const maintenancePreparationQuote =
    validateMaintenancePreparationQuote(action);
  if (action.abilityRef) assertAbilityRefIdentity(action.abilityRef);
  const scoreRecoveryQuote = sanitizeCorpScoreRecoveryQuote(action);
  const archivesInstallQuote = sanitizeCorpArchivesRootInstallQuote(action);
  const payload =
    action.payload || action.abilityRef
      ? sanitizeLegalActionPayload(action)
      : undefined;
  const executionParameters = currentActionExecutionParameters({
    ...action,
    payload: payload ?? {},
  });
  return {
    actionId: action.actionId,
    ...(scoreDevelopment
      ? { corpScoreDevelopmentQuote: scoreDevelopment }
      : {}),
    ...(action.corpTurnCompletionQuote
      ? { corpTurnCompletionQuote: sanitizeCorpTurnCompletionQuote(action) }
      : {}),
    ...(drawHorizon ? { corpDrawHorizonQuote: { ...drawHorizon } } : {}),
    ...(action.corpRootInstallOptionQuotes
      ? {
          corpRootInstallOptionQuotes:
            sanitizeCorpRootInstallOptionQuotes(action),
        }
      : {}),
    ...(strengthBoostQuote
      ? {
          runnerStrengthBoostQuote: strengthBoostQuote.complete
            ? {
                ...strengthBoostQuote,
                outcomes: strengthBoostQuote.outcomes.map((o) => ({
                  ...o,
                  after: sanitizeRunnerRunContinuationBoard(
                    o.after,
                    strengthBoostQuote.stateVersion,
                  ),
                })),
              }
            : strengthBoostQuote,
        }
      : {}),
    ...(runActionQuote
      ? {
          runnerRunActionQuote: runActionQuote.complete
            ? {
                ...runActionQuote,
                after: sanitizeRunnerRunContinuationBoard(
                  runActionQuote.after,
                  runActionQuote.stateVersion,
                ),
              }
            : runActionQuote,
        }
      : {}),
    ...(() => {
      const q = sanitizeRunnerTagActionQuote(action);
      return q ? { runnerTagActionQuote: q } : {};
    })(),
    ...(() => {
      const q = currentSelfDamageEconomyQuote(action);
      return q
        ? {
            runnerSelfDamageEconomyQuote: q.complete
              ? {
                  ...q,
                  outcomes: q.outcomes.map((o) => ({
                    ...o,
                    responses: o.responses.map((r) => ({ ...r })),
                    after: sanitizeRunnerRunContinuationBoard(
                      o.after,
                      action.expiresAtStateVersion,
                    ),
                  })),
                }
              : q,
          }
        : {};
    })(),
    ...(() => {
      const q = currentProgramPreservationQuote(undefined, action);
      return q
        ? {
            runnerProgramPreservationQuote: q.complete
              ? {
                  ...q,
                  outcomes: q.outcomes.map((o) => ({
                    lostProgramInstanceIds: o.lostProgramInstanceIds.slice(),
                    after: sanitizeRunnerRunContinuationBoard(
                      o.after,
                      action.expiresAtStateVersion,
                    ),
                  })),
                }
              : q,
          }
        : {};
    })(),
    ...(() => {
      const q = currentTagCreditExchangeQuote(action);
      return q
        ? {
            runnerTagCreditExchangeQuote: q.complete
              ? {
                  ...q,
                  after: sanitizeRunnerRunContinuationBoard(
                    q.after,
                    q.stateVersion,
                  ),
                }
              : q,
          }
        : {};
    })(),
    ...(action.runnerTagCreditExchangeRunQuotes
      ? {
          runnerTagCreditExchangeRunQuotes:
            action.runnerTagCreditExchangeRunQuotes.map((raw) => {
              const q = currentTagCreditExchangeQuote(action, raw)!;
              return q.complete
                ? {
                    ...q,
                    after: sanitizeRunnerRunContinuationBoard(
                      q.after,
                      q.stateVersion,
                    ),
                  }
                : q;
            }),
        }
      : {}),
    ...(privateRdOrder ? { runnerPrivateRdOrderQuote: privateRdOrder } : {}),
    ...(initialPoolInstall
      ? {
          runnerInitialPoolInstallQuote: initialPoolInstall.complete
            ? {
                ...initialPoolInstall,
                after: sanitizeRunnerRunContinuationBoard(
                  initialPoolInstall.after,
                  initialPoolInstall.stateVersion,
                ),
              }
            : initialPoolInstall,
        }
      : {}),
    ...(preEncounterInstall
      ? {
          runnerPreEncounterInstallQuote: preEncounterInstall.complete
            ? {
                ...preEncounterInstall,
                after: sanitizeRunnerRunContinuationBoard(
                  preEncounterInstall.after,
                  preEncounterInstall.stateVersion,
                ),
              }
            : preEncounterInstall,
        }
      : {}),
    ...(postPassDerez
      ? {
          runnerPostPassDerezQuote: postPassDerez.complete
            ? {
                ...postPassDerez,
                prepared: sanitizeRunnerRunContinuationBoard(
                  postPassDerez.prepared,
                  postPassDerez.stateVersion,
                ),
                outcomes: postPassDerez.outcomes.map((o) =>
                  o.complete
                    ? {
                        ...o,
                        after: sanitizeRunnerRunContinuationBoard(
                          o.after,
                          postPassDerez.stateVersion,
                        ),
                      }
                    : o,
                ),
              }
            : postPassDerez,
        }
      : {}),
    ...(encounterStrength
      ? {
          runnerEncounterIceStrengthQuote: {
            ...encounterStrength,
            projectedIce: sanitizeVisibleCardWithOptions(
              encounterStrength.projectedIce,
              { allowEncounteredIceRunQuote: true },
            ),
            projectedRig:
              encounterStrength.projectedRig.map(sanitizeVisibleCard),
          },
        }
      : {}),
    ...(reservePreparation
      ? { corpIceRezReservePreparationQuote: reservePreparation }
      : {}),
    ...(iceRezPayment ? { corpIceRezPaymentQuote: iceRezPayment } : {}),
    ...(rezStateCost ? { corpRezStateCostQuote: rezStateCost } : {}),
    ...(runEncounter
      ? {
          runEncounterProjectionQuote: {
            ...runEncounter,
            ice: runEncounter.ice.map((c) =>
              sanitizeVisibleCardWithOptions(c, {
                allowEncounteredIceRunQuote: true,
              }),
            ),
          },
        }
      : {}),
    ...(activatedDraw ? { runnerActivatedDrawQuote: activatedDraw } : {}),
    ...(corpActivatedDraw ? { corpActivatedDrawQuote: corpActivatedDraw } : {}),
    ...(installationReward
      ? { runnerInstallationRewardQuote: installationReward }
      : {}),
    ...(maintenanceDraw
      ? {
          runnerNormalMaintenancePreparationQuote: maintenanceDraw.complete
            ? {
                ...maintenanceDraw,
                fundingOptions: maintenanceDraw.fundingOptions.map((f) => ({
                  ...f,
                  prepared: sanitizeRunnerRunContinuationBoard(
                    f.prepared,
                    f.boardStateVersion,
                  ),
                  ...(f.derez?.complete
                    ? {
                        derez: {
                          complete: true as const,
                          facts: {
                            ...f.derez.facts,
                            outcomes: f.derez.facts.outcomes.map((o) =>
                              o.complete
                                ? {
                                    ...o,
                                    after: sanitizeRunnerRunContinuationBoard(
                                      o.after,
                                      f.boardStateVersion,
                                    ),
                                  }
                                : o,
                            ),
                          },
                        },
                      }
                    : {}),
                })),
              }
            : maintenanceDraw,
        }
      : {}),
    ...(handPreparation ? { corpHandPreparationQuote: handPreparation } : {}),
    ...(scoreDraw ? { corpScoreDrawQuote: scoreDraw } : {}),
    ...(installDiscount ? { runnerInstallDiscountQuote: installDiscount } : {}),
    ...(programSearchPreparation
      ? { runnerProgramSearchPreparationQuote: programSearchPreparation }
      : {}),
    ...(installedCardCost
      ? {
          runnerInstalledCardCostQuote: installedCardCost.complete
            ? {
                ...installedCardCost,
                before: sanitizeRunnerRunContinuationBoard(
                  installedCardCost.before,
                  installedCardCost.stateVersion,
                ),
                after: sanitizeRunnerRunContinuationBoard(
                  installedCardCost.after,
                  installedCardCost.stateVersion,
                ),
              }
            : installedCardCost,
        }
      : {}),
    ...(drawTax ? { runnerDrawTaxQuote: drawTax } : {}),
    ...(handRepairQuote
      ? { runnerMaintenanceHandRepairQuote: handRepairQuote }
      : {}),
    ...(programSwapQuote ? { runnerProgramSwapQuote: programSwapQuote } : {}),
    ...(sparePartMemory ? { runnerSparePartMemoryQuote: sparePartMemory } : {}),
    ...(corpAdvancementSacrificeQuote(action)
      ? {
          corpAdvancementSacrificeQuote: structuredClone(
            corpAdvancementSacrificeQuote(action)!,
          ),
        }
      : {}),
    ...(corpInstalledCardCostQuote(action)
      ? {
          corpInstalledCardCostQuote: {
            schemaVersion: action.corpInstalledCardCostQuote!.schemaVersion,
            actionId: action.actionId,
            stateVersion: action.expiresAtStateVersion,
            sourceCardId: action.corpInstalledCardCostQuote!.sourceCardId,
            sacrificedCardId:
              action.corpInstalledCardCostQuote!.sacrificedCardId,
            sourceServerId: action.corpInstalledCardCostQuote!.sourceServerId,
            assumption: action.corpInstalledCardCostQuote!.assumption,
            targets: action.corpInstalledCardCostQuote!.targets.map((t) => ({
              cardId: t.cardId,
              ...(t.advancementRequirement !== undefined
                ? { advancementRequirement: t.advancementRequirement }
                : {}),
            })),
            removedInstalledCardIds: [
              ...action.corpInstalledCardCostQuote!.removedInstalledCardIds,
            ],
            handLimitBefore: action.corpInstalledCardCostQuote!.handLimitBefore,
            handLimitAfter: action.corpInstalledCardCostQuote!.handLimitAfter,
            ...(action.corpInstalledCardCostQuote!.cleanupOptionIds
              ? {
                  cleanupOptionIds: [
                    ...action.corpInstalledCardCostQuote!.cleanupOptionIds!,
                  ],
                }
              : {}),
          },
        }
      : {}),
    ...(prepaidRunQuote ? { runnerPrepaidRunQuote: prepaidRunQuote } : {}),
    ...(incomeRepairQuote
      ? { maintenanceIncomeRepairQuote: incomeRepairQuote }
      : {}),
    ...(iceMaintenanceRepair
      ? { corpIceMaintenanceRepairQuote: iceMaintenanceRepair }
      : {}),
    ...(rootRescueQuote ? { corpRootToHqQuote: rootRescueQuote } : {}),
    ...(accessRecoveryQuote
      ? { corpAccessRecoveryQuote: accessRecoveryQuote }
      : {}),
    ...(accessDamagePaymentQuote
      ? { corpAccessDamagePaymentQuote: accessDamagePaymentQuote }
      : {}),
    ...(maintenanceAccessQuote
      ? { corpMaintenanceAccessQuote: maintenanceAccessQuote }
      : {}),
    ...(maintenancePreparationQuote
      ? { corpMaintenancePreparationQuote: maintenancePreparationQuote }
      : {}),
    ...(archivesInstallQuote
      ? { corpArchivesRootInstallQuote: archivesInstallQuote }
      : {}),
    ...sanitizeSubroutineTargets(action),
    ...(scoreRecoveryQuote
      ? { corpScoreRecoveryQuote: scoreRecoveryQuote }
      : {}),
    side: action.side,
    type: action.type,
    label: action.label,
    source: action.source,
    timingPoint: action.timingPoint,
    costs: action.costs.map(sanitizeCost),
    targetRequirements: action.targetRequirements.map(
      sanitizeTargetRequirement,
    ),
    ...(action.choiceRequirements
      ? {
          choiceRequirements: action.choiceRequirements.map(
            sanitizeChoiceRequirement,
          ),
        }
      : {}),
    ...(action.abilityRef
      ? {
          abilityRef: {
            sourceCardInstanceId: action.abilityRef.sourceCardInstanceId,
            sourceAbilityId: action.abilityRef.sourceAbilityId,
          },
        }
      : {}),
    ...(action.effectRef ? { effectRef: action.effectRef } : {}),
    ...(action.resolvedEffects
      ? {
          resolvedEffects: action.resolvedEffects.map(
            sanitizeResolvedGameEffect,
          ),
        }
      : {}),
    visibility: action.visibility,
    expiresAtStateVersion: action.expiresAtStateVersion,
    ...(payload ? { payload } : {}),
    ...(executionParameters ? { executionParameters } : {}),
  };
}

function sanitizeSubroutineTargets(
  action: LegalAction,
): EncounterActionTargets {
  const targets: EncounterActionTargets = {};
  for (const key of [
    "encounterSubroutineIds",
    "encounterRemainingSubroutineIds",
  ] as const) {
    const ids = action[key];
    if (ids === undefined) continue;
    if (
      !Array.isArray(ids) ||
      [...ids].some((id) => typeof id !== "string" || id.length === 0)
    )
      throw new Error("Invalid Engine encounter subroutine references.");
    targets[key] = ids.slice();
  }
  for (const key of [
    "subroutineIndexes",
    "payOrEndRunSubroutineIndexes",
    "payOrTrashProgramSubroutineIndexes",
  ] as const) {
    const indexes = action[key];
    if (indexes === undefined) continue;
    if (
      !Array.isArray(indexes) ||
      [...indexes].some((index) => !Number.isSafeInteger(index) || index < 0)
    )
      throw new Error("Invalid Engine subroutine indexes.");
    targets[key] = indexes.slice();
  }
  return targets;
}

function sanitizeCost(cost: Cost): Cost {
  if (
    cost.trashInstalledCardId !== undefined &&
    (typeof cost.trashInstalledCardId !== "string" ||
      !cost.trashInstalledCardId.length)
  )
    throw Error("invalid_installed_card_sacrifice_cost");
  if (
    cost.derezCardId !== undefined &&
    (typeof cost.derezCardId !== "string" || !cost.derezCardId.length)
  )
    throw Error("invalid_derez_cost_source");
  if (
    cost.returnProgramToGripCardId !== undefined &&
    (typeof cost.returnProgramToGripCardId !== "string" ||
      !cost.returnProgramToGripCardId.length)
  )
    throw Error("invalid_program_return_cost_source");
  if (
    cost.maintenanceSourceCardId !== undefined &&
    (typeof cost.maintenanceSourceCardId !== "string" ||
      !cost.maintenanceSourceCardId.length)
  )
    throw Error("invalid_maintenance_cost_source");
  return {
    ...(cost.trashInstalledCardId
      ? { trashInstalledCardId: cost.trashInstalledCardId }
      : {}),
    ...(cost.derezCardId !== undefined
      ? { derezCardId: cost.derezCardId }
      : {}),
    ...(cost.maintenanceSourceCardId !== undefined
      ? { maintenanceSourceCardId: cost.maintenanceSourceCardId }
      : {}),
    ...(cost.returnProgramToGripCardId !== undefined
      ? { returnProgramToGripCardId: cost.returnProgramToGripCardId }
      : {}),
    ...(cost.clicks !== undefined ? { clicks: cost.clicks } : {}),
    ...(cost.credits !== undefined ? { credits: cost.credits } : {}),
  };
}

function sanitizeTargetRequirement(
  requirement: TargetRequirement,
): TargetRequirement {
  return {
    id: requirement.id,
    kind: requirement.kind,
    ...(requirement.zoneScope
      ? { zoneScope: requirement.zoneScope.slice() }
      : {}),
    ...(requirement.side ? { side: requirement.side } : {}),
    ...(requirement.visibility ? { visibility: requirement.visibility } : {}),
    ...(requirement.allowedServers
      ? { allowedServers: requirement.allowedServers.slice() }
      : {}),
    ...(requirement.sourceIceRef
      ? { sourceIceRef: requirement.sourceIceRef }
      : {}),
    ...(requirement.targetCardRef
      ? { targetCardRef: requirement.targetCardRef }
      : {}),
    ...(requirement.allowedSides
      ? { allowedSides: requirement.allowedSides.slice() }
      : {}),
  };
}

function sanitizeChoiceRequirement(
  requirement: ChoiceRequirement,
): ChoiceRequirement {
  return {
    choiceId: requirement.choiceId,
    minSelections: requirement.minSelections,
    maxSelections: requirement.maxSelections,
    optionIds: requirement.optionIds.slice(),
  };
}

function sanitizeResolvedGameEffect<Id extends string | number>(
  effect: ResolvedGameEffect<Id>,
): ResolvedGameEffect<Id> {
  return {
    effectId: effect.effectId,
    kind: effect.kind,
    visibility: effect.visibility,
    ...(effect.side ? { side: effect.side } : {}),
    ...(effect.amount !== undefined ? { amount: effect.amount } : {}),
    ...(effect.reason ? { reason: effect.reason } : {}),
    ...(effect.counterType ? { counterType: effect.counterType } : {}),
    ...(effect.removedCounterAmount !== undefined
      ? { removedCounterAmount: effect.removedCounterAmount }
      : {}),
    ...(effect.remainingCounters !== undefined
      ? { remainingCounters: effect.remainingCounters }
      : {}),
    ...(effect.addedCounterAmount !== undefined
      ? { addedCounterAmount: effect.addedCounterAmount }
      : {}),
    ...(effect.runnerTagsAfter !== undefined
      ? { runnerTagsAfter: effect.runnerTagsAfter }
      : {}),
    ...(effect.redactedKind ? { redactedKind: effect.redactedKind } : {}),
    ...(effect.sourceDefinitionId
      ? { sourceDefinitionId: effect.sourceDefinitionId }
      : {}),
    // Start-of-turn income from the public Runner rig belongs to one copy.
    ...(effect.kind === "gain_credits" &&
    effect.side === "runner" &&
    effect.visibility === "public" &&
    effect.reason === "start_of_turn" &&
    typeof effect.sourceCardInstanceId === "string" &&
    effect.sourceCardInstanceId.length > 0
      ? { sourceCardInstanceId: effect.sourceCardInstanceId }
      : {}),
    ...(effect.sourceTitle ? { sourceTitle: effect.sourceTitle } : {}),
    ...(effect.cardDefinitionId
      ? { cardDefinitionId: effect.cardDefinitionId }
      : {}),
    ...(effect.cardTitle ? { cardTitle: effect.cardTitle } : {}),
    ...(effect.runId ? { runId: effect.runId } : {}),
    ...(effect.accessServerId ? { accessServerId: effect.accessServerId } : {}),
    ...(effect.serverId ? { serverId: effect.serverId } : {}),
    ...(effect.serverLabel ? { serverLabel: effect.serverLabel } : {}),
    ...(effect.subroutineType ? { subroutineType: effect.subroutineType } : {}),
    ...(effect.subroutineIndex !== undefined
      ? { subroutineIndex: effect.subroutineIndex }
      : {}),
    ...(effect.bypassScheduled !== undefined
      ? { bypassScheduled: effect.bypassScheduled }
      : {}),
    ...(effect.icePosition !== undefined
      ? { icePosition: effect.icePosition }
      : {}),
  };
}

function sanitizePublicGameEvent(
  event: PublicGameEvent,
  side: Side,
): PublicGameEvent {
  if (!isMatchEventId(event.eventId)) {
    throw new Error("invalid_public_game_event_id");
  }
  return {
    eventId: event.eventId,
    type: event.type,
    stateVersionBefore: event.stateVersionBefore,
    stateVersionAfter: event.stateVersionAfter,
    ...(Number.isSafeInteger(event.turnSerial) && (event.turnSerial ?? -1) >= 0
      ? { turnSerial: event.turnSerial }
      : {}),
    stateHashAfter: event.stateHashAfter,
    ...(event.visibilityClass
      ? { visibilityClass: event.visibilityClass }
      : {}),
    publicPayload: sanitizePublicPayload(event.publicPayload, side),
  };
}

function sanitizePublicPayload(
  payload: Record<string, unknown>,
  side: Side,
): Record<string, unknown> {
  const result: Record<string, unknown> = sanitizeAllowedPrimitiveRecord(
    payload,
    PUBLIC_PAYLOAD_PRIMITIVE_KEYS,
  );
  for (const key of [
    "corpHqCountBefore",
    "corpHqCountAfter",
    "corpRdDrawnToHqCount",
  ] as const) {
    const count = payload[key];
    if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0)
      result[key] = count;
  }
  if (payload.corpRdDrawOrderUnresolved === true)
    result.corpRdDrawOrderUnresolved = true;
  if (payload.hiddenZoneAction === "draw_discard") {
    for (const key of ["movedCount", "corpDiscardCreditsGained"] as const) {
      const amount = payload[key];
      if (
        typeof amount !== "number" ||
        !Number.isSafeInteger(amount) ||
        amount < 0
      )
        throw Error("corp_discard_public_result_amount_invalid");
      result[key] = amount;
    }
    if (typeof payload.corpDiscardCreditGainPending !== "boolean")
      throw Error("corp_discard_public_result_pending_invalid");
    result.corpDiscardCreditGainPending = payload.corpDiscardCreditGainPending;
  }
  // The Engine projects this ordered definition list only for the Runner who
  // resolved the private look. Counts and numeric identity tokens survive DTO.
  const privateLookDefinitionsKey =
    side === "runner" &&
    payload.actor === "runner" &&
    payload.hiddenZoneAction === "p3_33_private_look"
      ? payload.privateLookZone === "hq"
        ? "knownHqDefinitionIds"
        : payload.privateLookZone === "rd"
          ? "knownRndDefinitionIds"
          : undefined
      : undefined;
  if (
    privateLookDefinitionsKey &&
    payload[privateLookDefinitionsKey] !== undefined
  ) {
    const ids = payload[privateLookDefinitionsKey];
    if (!Array.isArray(ids) || !ids.every(isCardDefinitionId))
      throw new Error("invalid_private_look_definition_ids");
    result[privateLookDefinitionsKey] = [...ids];
  }
  for (const key of PUBLIC_PAYLOAD_STRING_ARRAY_KEYS) {
    const value = sanitizeStringArray(payload[key]);
    if (value) result[key] = value;
  }
  const replacement = payload.creditGainReplacement;
  if (
    replacement &&
    typeof replacement === "object" &&
    !Array.isArray(replacement)
  ) {
    const windows: Record<string, unknown> = {};
    for (const phase of ["opened", "resolved"] as const) {
      const fields = sanitizeAllowedPrimitiveRecord(
        (replacement as Record<string, unknown>)[phase],
        new Set([
          "choiceId",
          "reason",
          "serverId",
          "serverLabel",
          "requestedCredits",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          ...(phase === "resolved"
            ? [
                "poolCredits",
                "redirectedCredits",
                "hostedCredits",
                "interceptedCredits",
                "targetCardInstanceId",
                "targetDefinitionId",
              ]
            : []),
        ]),
      );
      if (Object.keys(fields).length) windows[phase] = fields;
    }
    if (Object.keys(windows).length) result.creditGainReplacement = windows;
  }
  const amounts = sanitizeNumberRecord(payload.amounts, PUBLIC_AMOUNT_KEYS);
  if (amounts) result.amounts = amounts;
  const targets = sanitizeAllowedPrimitiveRecord(
    payload.targets,
    PUBLIC_TARGET_KEYS,
  );
  if (Object.keys(targets).length > 0) result.targets = targets;
  const visibility = sanitizePublicVisibility(payload.visibility);
  if (visibility) result.visibility = visibility;
  const baseline = sanitizeAllowedPrimitiveRecord(
    payload.baseline,
    PUBLIC_BASELINE_KEYS,
  );
  if (Object.keys(baseline).length > 0) result.baseline = baseline;
  const runnerDeck = sanitizeAllowedPrimitiveRecord(
    payload.runnerDeck,
    PUBLIC_DECK_METADATA_KEYS,
  );
  if (Object.keys(runnerDeck).length > 0) result.runnerDeck = runnerDeck;
  const corpDeck = sanitizeAllowedPrimitiveRecord(
    payload.corpDeck,
    PUBLIC_DECK_METADATA_KEYS,
  );
  if (Object.keys(corpDeck).length > 0) result.corpDeck = corpDeck;
  if (Array.isArray(payload.resolvedEffects)) {
    const resolvedEffects = payload.resolvedEffects
      .filter(
        (effect): effect is PublicResolvedGameEffect =>
          typeof effect === "object" &&
          effect !== null &&
          !Array.isArray(effect) &&
          (effect as Partial<PublicResolvedGameEffect>).visibility === "public",
      )
      .map((effect) => {
        if (!isPublicResolvedGameEffectId(effect.effectId))
          throw new Error("invalid_public_resolved_game_effect_id");
        return sanitizeResolvedGameEffect(effect);
      });
    if (resolvedEffects.length > 0) result.resolvedEffects = resolvedEffects;
  }
  return result;
}

function sanitizeCorpRunnerWindowRisk(
  quote: CorpRunnerWindowRiskProjection,
  baseVersion: number,
): CorpRunnerWindowRiskProjection {
  if (!quote || typeof quote.complete !== "boolean")
    throw new Error("Missing Corp native Runner-window risk quote.");
  if (!quote.complete) {
    if (typeof quote.reason !== "string")
      throw new Error("Invalid Corp Runner-window risk boundary.");
    return { complete: false, reason: quote.reason };
  }
  if (
    (quote.additionalActions !== 0 && quote.additionalActions !== 1) ||
    quote.projectedView?.side !== "corp" ||
    quote.projectedView.activeSide !== "runner" ||
    quote.projectedView.timingPoint !== "runner_action.main" ||
    quote.projectedView.stateVersion !== baseVersion + quote.additionalActions
  )
    throw new Error("Invalid Corp native Runner-window risk binding.");
  const {
    legalActions: _actions,
    publicEvents: _events,
    ...projectedView
  } = sanitizePlayerView(
    { ...quote.projectedView, legalActions: [], publicEvents: [] },
    [],
  );
  return {
    complete: true,
    additionalActions: quote.additionalActions,
    projectedView,
  };
}

function sanitizeLegalActionPayload(
  action: LegalAction,
): NonNullable<LegalAction["payload"]> {
  const payload = action.payload as Record<string, unknown> | undefined;
  if (!payload && action.abilityRef && "sourceAbilityId" in action.abilityRef)
    throw new Error(
      "Canonical CardSpec capability Action requires an exact payload binding.",
    );
  if (!payload) return {};
  for (const key of [
    "corpIceCounterRepairQuoteJson",
    "corpIceCounterRepairSecondQuoteJson",
  ]) {
    if (payload[key] === undefined) continue;
    if (typeof payload[key] !== "string")
      throw Error("Invalid ICE counter repair payload.");
    validateIceCounterRepairQuote(JSON.parse(payload[key]));
  }
  if (payload.corpEncounterStrengthPreparationQuoteJson !== undefined) {
    if (typeof payload.corpEncounterStrengthPreparationQuoteJson !== "string")
      throw new Error("Invalid encounter strength preparation payload.");
    validateEncounterStrengthPreparationQuote(
      JSON.parse(payload.corpEncounterStrengthPreparationQuoteJson),
    );
  }
  if (
    payload.damageRecipient !== undefined &&
    payload.damageRecipient !== "runner" &&
    payload.damageRecipient !== "corp"
  )
    throw new Error("Invalid Engine damage recipient.");
  const result: NonNullable<LegalAction["payload"]> = {
    ...sanitizeAllowedPrimitiveRecord(payload, LEGAL_ACTION_PAYLOAD_KEYS),
  };
  if (payload.corpActionRiskProjectionJson !== undefined) {
    if (
      action.side !== "corp" ||
      action.timingPoint !== "corp_action.main" ||
      typeof payload.corpActionRiskProjectionJson !== "string"
    )
      throw new Error("Invalid Corp current-action risk quote surface.");
    const quote = JSON.parse(
      payload.corpActionRiskProjectionJson,
    ) as CorpActionRiskProjection;
    if (
      quote?.schemaVersion !== CORP_ACTION_RISK_VERSION ||
      quote.actionId !== action.actionId ||
      quote.stateVersion !== action.expiresAtStateVersion ||
      typeof quote.complete !== "boolean"
    )
      throw new Error("Invalid Corp current-action risk quote binding.");
    const binding = {
      schemaVersion: quote.schemaVersion,
      stateVersion: quote.stateVersion,
      actionId: quote.actionId,
    };
    if (quote.complete) {
      if (
        quote.projectedView?.side !== "corp" ||
        quote.projectedView.stateVersion !== quote.stateVersion + 1
      )
        throw new Error("Invalid Corp current-action risk quote projection.");
      const {
        legalActions: _actions,
        publicEvents: _events,
        ...projectedView
      } = sanitizePlayerView(
        { ...quote.projectedView, legalActions: [], publicEvents: [] },
        [],
      );
      const runnerWindow = sanitizeCorpRunnerWindowRisk(
        quote.runnerWindow,
        quote.stateVersion + 1,
      );
      const agendaInstallContinuations = quote.agendaInstallContinuations?.map(
        (continuation) => {
          if (
            typeof continuation.agendaCardId !== "string" ||
            typeof continuation.targetServerId !== "string" ||
            !Number.isSafeInteger(continuation.clickCost) ||
            continuation.clickCost < 0 ||
            !Number.isSafeInteger(continuation.creditCost) ||
            continuation.creditCost < 0 ||
            !projectedView.own.gripOrHq.some(
              (card) =>
                card.instanceId === continuation.agendaCardId &&
                card.type === "agenda",
            )
          )
            throw new Error("Invalid Corp agenda risk continuation binding.");
          const continuationBinding = {
            agendaCardId: continuation.agendaCardId,
            targetServerId: continuation.targetServerId,
            clickCost: continuation.clickCost,
            creditCost: continuation.creditCost,
          };
          if (!continuation.complete)
            return {
              ...continuationBinding,
              complete: false as const,
              reason: continuation.reason,
            };
          if (
            continuation.projectedView?.side !== "corp" ||
            continuation.projectedView.stateVersion !== quote.stateVersion + 2
          )
            throw new Error("Invalid Corp agenda risk continuation frame.");
          const {
            legalActions: _nextActions,
            publicEvents: _nextEvents,
            ...nextView
          } = sanitizePlayerView(
            {
              ...continuation.projectedView,
              legalActions: [],
              publicEvents: [],
            },
            [],
          );
          return {
            ...continuationBinding,
            complete: true as const,
            projectedView: nextView,
            runnerWindow: sanitizeCorpRunnerWindowRisk(
              continuation.runnerWindow,
              quote.stateVersion + 2,
            ),
          };
        },
      );
      result.corpActionRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: true,
        projectedView,
        runnerWindow,
        ...(agendaInstallContinuations ? { agendaInstallContinuations } : {}),
      });
    } else {
      if (typeof quote.reason !== "string")
        throw new Error("Missing Corp current-action risk boundary.");
      result.corpActionRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: false,
        reason: quote.reason,
      });
    }
  }
  if (payload.corpAgendaInstallRiskProjectionJson !== undefined) {
    if (
      action.side !== "corp" ||
      action.type !== "install_card" ||
      action.payload?.placement !== "root" ||
      typeof payload.corpAgendaInstallRiskProjectionJson !== "string"
    )
      throw new Error("Invalid Corp agenda-install risk quote surface.");
    const quote = JSON.parse(
      payload.corpAgendaInstallRiskProjectionJson,
    ) as CorpAgendaInstallRiskProjection;
    if (
      quote?.schemaVersion !== CORP_AGENDA_INSTALL_RISK_VERSION ||
      quote.actionId !== action.actionId ||
      quote.stateVersion !== action.expiresAtStateVersion ||
      quote.agendaCardId !== action.source ||
      quote.targetServerId !== payload.serverId ||
      typeof quote.complete !== "boolean"
    )
      throw new Error("Invalid Corp agenda-install risk quote binding.");
    const binding = {
      schemaVersion: quote.schemaVersion,
      stateVersion: quote.stateVersion,
      actionId: quote.actionId,
      agendaCardId: quote.agendaCardId,
      targetServerId: quote.targetServerId,
    };
    if (quote.complete) {
      if (
        quote.projectedView?.side !== "corp" ||
        quote.projectedView.stateVersion !== quote.stateVersion + 1
      )
        throw new Error("Invalid Corp agenda-install risk quote projection.");
      const {
        legalActions: _actions,
        publicEvents: _events,
        ...projectedView
      } = sanitizePlayerView(
        { ...quote.projectedView, legalActions: [], publicEvents: [] },
        [],
      );
      result.corpAgendaInstallRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: true,
        projectedServerId: quote.projectedServerId,
        projectedView,
        runnerWindow: sanitizeCorpRunnerWindowRisk(
          quote.runnerWindow,
          quote.stateVersion + 1,
        ),
      });
    } else {
      if (typeof quote.reason !== "string")
        throw new Error("Missing Corp agenda-install risk boundary.");
      result.corpAgendaInstallRiskProjectionJson = JSON.stringify({
        ...binding,
        complete: false,
        reason: quote.reason,
      });
    }
  }
  if (
    action.side === "corp" &&
    action.type === "trigger_ability" &&
    action.timingPoint === "run.jack_out_window" &&
    payload.fortRunWindowAbility ===
      "move_rezzed_ice_from_other_fort_to_innermost" &&
    typeof payload.passedIceId === "string"
  )
    result.passedIceId = payload.passedIceId;
  if (action.side === "runner" && action.type === "trash_accessed_card") {
    for (const key of [
      "accessTrashBaseCost",
      "accessTrashCostModifier",
      "accessTrashTotalCost",
      "upgradeTrashRecurringCreditsAvailable",
      "poltergeistRecurringCreditsAvailable",
    ] as const) {
      const amount = payload[key];
      if (
        typeof amount === "number" &&
        Number.isSafeInteger(amount) &&
        (key === "accessTrashCostModifier" || amount >= 0)
      )
        result[key] = amount;
    }
  }
  const runSpendingCap = payload.runSpendingCap;
  if (action.type === "start_run" && isNonNegativeSafeInteger(runSpendingCap)) {
    result.runSpendingCap = runSpendingCap;
  }
  if (action.abilityRef && "sourceAbilityId" in action.abilityRef) {
    const parsed = parseCanonicalCapabilityId(
      action.abilityRef.sourceAbilityId,
    );
    const bindingKind = payload.cardImplementationCapabilityBindingKind;
    const abilityId = payload.cardImplementationAbilityId;
    const abilityKey = payload.cardImplementationAbilityKey;
    if (
      bindingKind !== "card_spec_capability_key" ||
      abilityId !== action.abilityRef.sourceAbilityId ||
      abilityKey !== parsed.capabilityKey ||
      payload.cardImplementationAbilityIndex !== undefined ||
      payload.cardImplementationLifecycleAbilityIndex !== undefined
    )
      throw new Error(
        "Canonical CardSpec capability payload conflicts with its AbilityRef.",
      );
    result.cardImplementationCapabilityBindingKind = "card_spec_capability_key";
    result.cardImplementationAbilityId = action.abilityRef.sourceAbilityId;
    result.cardImplementationAbilityKey = parsed.capabilityKey;
  }
  const selectedCardId = payload.selectedCardId;
  if (
    action.type === "install_card" &&
    typeof selectedCardId === "string" &&
    action.targetRequirements.some(
      (requirement) =>
        requirement.kind === "card" && requirement.visibility === "public",
    )
  ) {
    result.selectedCardId = selectedCardId;
  }
  return result;
}

function sanitizeAllowedPrimitiveRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    return result;
  for (const key of allowedKeys) {
    const sanitized = sanitizePrimitive(
      (value as Record<string, unknown>)[key],
    );
    if (sanitized !== undefined) result[key] = sanitized;
  }
  if (
    typeof result.abilityFamily === "string" &&
    !ALLOWED_ABILITY_FAMILIES.has(result.abilityFamily as PublicAbilityFamily)
  )
    delete result.abilityFamily;
  return result;
}

function sanitizePrimitive(
  value: unknown,
): string | number | boolean | undefined {
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return undefined;
}

function sanitizeChoiceOptionMetadata(
  value: unknown,
  ownRig: readonly VisibleCard[],
  servers: readonly PlayerView["servers"][number][],
):
  | NonNullable<VisibleChoiceRequest["options"][number]["metadata"]>
  | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const metadata = value as Record<string, unknown>;
  const result: NonNullable<
    VisibleChoiceRequest["options"][number]["metadata"]
  > = {};
  const amount = metadata.amount;
  if (typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0)
    result.amount = amount;
  if (metadata.discardCreditGainUnknown === true) {
    if (metadata.discardCreditGain !== undefined)
      throw Error("corp_discard_reward_unknown_with_amount");
    result.discardCreditGainUnknown = true;
  } else if (metadata.discardCreditGain !== undefined) {
    if (
      typeof metadata.discardCreditGain !== "number" ||
      !Number.isSafeInteger(metadata.discardCreditGain) ||
      metadata.discardCreditGain < 0
    )
      throw Error("corp_discard_reward_amount_invalid");
    result.discardCreditGain = metadata.discardCreditGain;
  }
  const creditCost = metadata.creditCost;
  if (
    typeof creditCost === "number" &&
    Number.isInteger(creditCost) &&
    creditCost >= 0
  )
    result.creditCost = creditCost;
  const postBidTraceLinkDelta = metadata.postBidTraceLinkDelta;
  if (
    typeof postBidTraceLinkDelta === "number" &&
    Number.isInteger(postBidTraceLinkDelta) &&
    postBidTraceLinkDelta > 0
  )
    result.postBidTraceLinkDelta = postBidTraceLinkDelta;
  const delayedInstallRemainingCounters =
    metadata.delayedInstallRemainingCounters;
  if (
    typeof delayedInstallRemainingCounters === "number" &&
    Number.isInteger(delayedInstallRemainingCounters) &&
    delayedInstallRemainingCounters >= 0
  )
    result.delayedInstallRemainingCounters = delayedInstallRemainingCounters;
  if (typeof metadata.delayedInstallRequiresProgramTrash === "boolean") {
    result.delayedInstallRequiresProgramTrash =
      metadata.delayedInstallRequiresProgramTrash;
  }
  const targetServerId = metadata.targetServerId;
  const targetIcePosition = metadata.targetIcePosition;
  const targetServer =
    typeof targetServerId === "string"
      ? servers.find((server) => server.id === targetServerId)
      : undefined;
  if (
    targetServer &&
    isExistingRunServerId(targetServerId) &&
    typeof targetIcePosition === "number" &&
    Number.isSafeInteger(targetIcePosition) &&
    targetIcePosition >= 0 &&
    targetIcePosition < targetServer.ice.length
  ) {
    result.targetServerId = targetServerId;
    result.targetIcePosition = targetIcePosition;
  }
  const sourceCardInstanceId = metadata.sourceCardInstanceId;
  if (
    typeof sourceCardInstanceId === "string" &&
    ownRig.some(
      (card) => card.known && card.instanceId === sourceCardInstanceId,
    )
  ) {
    result.sourceCardInstanceId = sourceCardInstanceId;
  }
  const targetCardInstanceId = metadata.targetCardInstanceId;
  if (
    typeof targetCardInstanceId === "string" &&
    servers.some((server) =>
      server.ice.some(
        (card) => card.known && card.instanceId === targetCardInstanceId,
      ),
    )
  ) {
    result.targetCardInstanceId = targetCardInstanceId;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function sanitizeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const entries = value.filter(
    (entry): entry is string => typeof entry === "string",
  );
  return entries.length > 0 ? entries : undefined;
}

function sanitizeNumberRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
): Record<string, number> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const result: Record<string, number> = {};
  for (const key of allowedKeys) {
    const candidate = (value as Record<string, unknown>)[key];
    if (typeof candidate === "number" && Number.isFinite(candidate))
      result[key] = candidate;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function sanitizePublicVisibility(
  value: unknown,
): Record<string, string | boolean> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const raw = value as Record<string, unknown>;
  const result: Record<string, string | boolean> = {};
  if (typeof raw.class === "string") result.class = raw.class;
  if (typeof raw.hiddenZoneBarrier === "boolean")
    result.hiddenZoneBarrier = raw.hiddenZoneBarrier;
  if (typeof raw.redactedKind === "string")
    result.redactedKind = raw.redactedKind;
  return Object.keys(result).length > 0 ? result : undefined;
}

function sanitizeStackSearchResolution(
  value: VisibleChoiceRequest["stackSearchResolution"],
): VisibleChoiceRequest["stackSearchResolution"] | undefined {
  if (!value) return undefined;
  return {
    reveal: value.reveal,
    destination: value.destination,
    shuffleAfter: value.shuffleAfter,
    ...(value.publicRevealKind
      ? { publicRevealKind: value.publicRevealKind }
      : {}),
  };
}

function sanitizeCardSearchPresentation(
  value: VisibleChoiceRequest["cardSearchPresentation"],
): VisibleChoiceRequest["cardSearchPresentation"] | undefined {
  if (!value) return undefined;
  if (
    value.costPerTaken !== undefined &&
    (!Number.isSafeInteger(value.costPerTaken) || value.costPerTaken < 0)
  )
    throw Error("invalid_card_search_price");
  return {
    ...(value.costPerTaken === undefined
      ? {}
      : { costPerTaken: value.costPerTaken }),
    sourceZone: value.sourceZone,
    selectableFilter: value.selectableFilter,
    ...(value.installFoundCard === true
      ? { installFoundCard: true as const }
      : {}),
    reveal: value.reveal,
    destination: value.destination,
    shuffleAfter: value.shuffleAfter,
    showNonMatchingCards: value.showNonMatchingCards,
    ...(value.publicRevealKind
      ? { publicRevealKind: value.publicRevealKind }
      : {}),
    ...(value.temporaryReturnAtEndOfTurn
      ? { temporaryReturnAtEndOfTurn: value.temporaryReturnAtEndOfTurn }
      : {}),
  };
}

function sanitizeCorpRemoteRezPlanningFields(
  server: PlayerView["servers"][number],
  stateVersion: number,
): Pick<PlayerView["servers"][number], "corpRemoteRezPlanning"> {
  const source = server.corpRemoteRezPlanning;
  if (
    !isRemoteServerId(server.id) ||
    source?.stateVersion !== stateVersion ||
    source.serverId !== server.id ||
    !Array.isArray(source.iceOrder) ||
    source.iceOrder.length !== server.ice.length ||
    !source.iceOrder.every((id, index) => id === server.ice[index]?.instanceId)
  )
    return {};
  const binding = {
    stateVersion,
    serverId: server.id,
    iceOrder: [...source.iceOrder],
  };
  if (source.kind === "independent")
    return { corpRemoteRezPlanning: { ...binding, kind: source.kind } };
  if (
    source.kind !== "projected" ||
    typeof source.complete !== "boolean" ||
    !Array.isArray(source.paths)
  )
    return {};
  const paths: (typeof source.paths)[number][] = [];
  for (const path of source.paths) {
    if (
      !path ||
      !Number.isSafeInteger(path.minimumStartingCredits) ||
      path.minimumStartingCredits < 0 ||
      !Number.isSafeInteger(path.corpBidCreditsAfterRez) ||
      path.corpBidCreditsAfterRez < 0 ||
      !Array.isArray(path.rezzedIce)
    )
      continue;
    const quotes: VisibleEffectiveIceRunQuote[] = path.rezzedIce.flatMap(
      (entry: VisibleEffectiveIceRunQuote) => {
        const quote = sanitizeVisibleEffectiveIceRunQuote(entry);
        return quote ? [quote] : [];
      },
    );
    const ids = new Set(quotes.map((quote) => quote.iceInstanceId));
    if (
      ids.size !== path.rezzedIce.length ||
      quotes.some(
        (quote) =>
          !server.ice.some(
            (ice) =>
              ice.known &&
              ice.instanceId === quote.iceInstanceId &&
              ice.definitionId === quote.iceDefinitionId,
          ),
      ) ||
      server.ice.some((ice) => ice.rezzed && !ids.has(ice.instanceId))
    )
      continue;
    paths.push({
      minimumStartingCredits: path.minimumStartingCredits,
      corpBidCreditsAfterRez: path.corpBidCreditsAfterRez,
      rezzedIce: quotes,
    });
  }
  return {
    corpRemoteRezPlanning: {
      ...binding,
      kind: "projected",
      complete: source.complete && paths.length === source.paths.length,
      paths,
    },
  };
}

function sanitizeCorpRootInstallOptionQuotes(action: LegalAction) {
  const keys = [
    "schemaVersion",
    "condition",
    "stage",
    "actionId",
    "stateVersion",
    "choiceId",
    "optionId",
    "sourceCardInstanceId",
    "sourceDefinitionId",
    "sourceServerId",
    "sourceInstallCost",
    "sourceRezCredits",
    "rootOrder",
    "iceOrder",
    "kind",
  ];
  const closed = (v: object, allowed: string[]) =>
    Object.keys(v).every((k) => allowed.includes(k));
  return action.corpRootInstallOptionQuotes!.map((q) => {
    const receiver = (r: object) =>
      closed(r, [
        "cardInstanceId",
        "definitionId",
        "beforeCredits",
        "afterCredits",
      ]);
    if (
      !closed(q, [
        ...keys,
        ...(q.kind === "unavailable"
          ? ["reason"]
          : q.kind === "local_ice_rez_discount"
            ? ["subtypeOptions"]
            : q.kind === "local_root_trash_tax"
              ? ["receivers"]
              : q.kind === "successful_run_tag_toll"
                ? ["capabilityKey", "creditCost", "tags"]
                : [
                    "activationCredits",
                    "capabilityKey",
                    "movementKind",
                    "projection",
                  ]),
      ]) ||
      q.actionId !== action.actionId ||
      q.stateVersion !== action.expiresAtStateVersion ||
      action.type !== "resolve_choice" ||
      !q.choiceId ||
      !q.optionId ||
      q.stage !== "prepare_source_install" ||
      !q.sourceInstallCost ||
      !closed(q.sourceInstallCost, ["clicks", "credits"]) ||
      (q.kind === "local_ice_rez_discount" &&
        q.subtypeOptions.some(
          (o) =>
            !closed(o, ["subtype", "receivers"]) ||
            o.receivers.some((r) => !receiver(r)),
        )) ||
      (q.kind === "local_root_trash_tax" &&
        q.receivers.some((r) => !receiver(r)))
    )
      throw Error("corp_root_install_option_quote_invalid");
    if (q.kind === "run_start_ice_move")
      validateRootRunStartMovementProjection(q);
    return structuredClone(q);
  });
}
