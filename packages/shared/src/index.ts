import type {
  RunnerDelayedInstallHardwareQuote,
  RunnerInstalledAgendaScoreQuote,
} from "./runner-action-quotes";
import type { PlayerView } from "./player-view";
import type { PlayerAction } from "./player-action";
import type {
  EngineRandomizedIceInstallSelectionCommand,
  EngineRandomizedTurnPlanSelectionCommand,
  EngineRandomizedTraceBidSelectionCommand,
} from "./randomized-selection";

export {
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
  type CorpOptionalRezChoiceQuoteBinding,
  type CorpOptionalRezChoiceQuote,
  type CardToGripSearchFilter,
  type VisibleChoiceOption,
  type CorpIceInstallChoiceQuote,
  type VisibleAgendaPurgeArchivesProtectionQuote,
  type ProgramInstallMemoryTarget,
  programInstallMemoryForSelection,
  type VisibleChoiceRequest,
} from "./visible-choices";
export {
  CORP_FORT_RUN_REZ_SUPPORT_QUOTE_SCHEMA_VERSION,
  CORP_FORT_RUN_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  type CorpSuccessfulRunInterventionKind,
  corpSuccessfulRunInterventionSource,
  readCorpSuccessfulRunInterventionSource,
  type CorpFortRunRezSupportQuote,
  CORP_SCORE_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION,
  type CorpScoreCreditOutcomeQuote,
  type CorpRootRezIceInstallCostQuote,
  type CorpRootRezDiscountedIceQuote,
  type CorpHostedCreditBankCycleQuote,
} from "./corp-action-quotes";
export type {
  RunnerSuccessfulRunFortIceTrashQuote,
  RunnerRecycleDrawProjection,
  RunnerInstalledAgendaScoreQuote,
  RunnerDelayedInstallHardwareQuote,
} from "./runner-action-quotes";
export type { PlayerAction, ReplayableEngineAction } from "./player-action";
export {
  ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
  type TraceBidStakes,
  type TraceBidBehavioralBias,
  type EngineRandomizedTraceBidCandidate,
  type EngineRandomizedTraceBidAssessment,
  type EngineRandomizedSecretGuessAssessment,
  type EngineRandomizedTraceBidSelectionRequest,
  type EngineRandomizedTraceBidSelectionQuote,
  type EngineRandomizedTraceBidSelectionQuoteResult,
  type EngineRandomizedTraceBidSelectionCommand,
  type EngineRandomizedTurnPlanCandidate,
  type EngineRandomizedTurnPlanSelectionRequest,
  type EngineRandomizedTurnPlanSelectionQuote,
  type EngineRandomizedTurnPlanSelectionQuoteResult,
  type EngineRandomizedTurnPlanSelectionCommand,
  type EngineRandomizedIceInstallCandidate,
  type EngineRandomizedIceInstallSelectionRequest,
  type EngineRandomizedIceInstallSelectionQuote,
  type EngineRandomizedIceInstallSelectionQuoteResult,
  type EngineRandomizedIceInstallSelectionCommand,
  type EngineRandomizedTurnPlanSelectionReceipt,
  type EngineRandomizedIceInstallSelectionReceipt,
  type EngineRandomizedTraceBidSelectionReceipt,
  type EngineRandomizedIceInstallSelectionResult,
  type EngineRandomizedTurnPlanSelectionResult,
  type EngineRandomizedTraceBidSelectionResult,
} from "./randomized-selection";
export type {
  EngineError,
  EngineResult,
  ApplyActionOptions,
  ValidationResult,
  ReplayResult,
} from "./engine-results";
export type {
  CounterDisplayKind,
  CounterUsageHint,
  CounterCreditUse,
  CounterCreditPoolKind,
  CounterCreditRefreshTiming,
  CounterCreditRefreshBehavior,
  RunStartCreditPoolQuote,
  CounterCreditPool,
  CounterDisplay,
} from "./counter-display";
export type {
  VisibleServerRunProhibitedStatus,
  VisibleServerCostModifierStatus,
  VisibleServerRunPaymentRestrictionStatus,
  VisibleServerDuringRunIceRezSupportStatus,
  VisibleServerStatus,
  VisibleCorpAgendaRootPlacement,
  VisibleCorpRemoteRezPlanning,
} from "./server-view";
export type {
  VisibleCorpIcePostRezRunQuote,
  VisibleCorpIceRezResourceExchangeQuote,
  VisibleCorpIceRezActionResourceExchangeQuote,
  VisibleCorpTraceIceRezQuote,
  VisibleCorpPassTaxRezQuote,
  VisibleCorpEncounterDefenseQuote,
  VisibleEncounterStrengthEncounterEndCounter,
  VisibleCorpIceCounterRepairQuote,
  VisibleCorpEncounterStrengthPreparationQuote,
  VisibleCorpEncounterBreakExchangeQuote,
  VisibleCorpEncounterStrengthQuote,
} from "./encounter-quotes";
export type {
  VisibleCorpIcePostInstallFortIce,
  VisibleCorpIcePostInstallRezComposition,
  VisibleCorpIcePostInstallFortRunQuote,
  VisibleCorpIceSourceRezChoice,
  VisibleCorpIcePostInstallSourceRezFortIce,
  VisibleCorpIcePostInstallSourceRezReceipt,
  VisibleCorpIcePostInstallSourceRezBranchesQuote,
  CorpTemporaryIceStrengthPulseQuote,
} from "./ice-install-projections";
export {
  type VisibleCorpScoreContinuationQuote,
  CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
  type CorpAgendaInstallScoreHorizonPayload,
  CORP_COUNTER_BANK_PREPARATION_QUOTE_SCHEMA_VERSION,
  type VisibleCorpCounterBankPreparationQuote,
} from "./corp-score-projections";
export type {
  VisibleCardLifecycleMarker,
  VisibleRunStartRandomStrengthState,
  VisibleRunnerPaymentSupportAbility,
  VisibleCorpArchivesRootInstallAbility,
  VisibleAgendaStealCostQuote,
  VisibleCard,
} from "./visible-card";
export type { VisibleRunnerTraceSupportQuote } from "./player-board";
export {
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  type CorpPunishRouteIncompleteReason,
  type CorpPunishRouteStepKind,
  type CorpPunishRouteStepRequest,
  type CorpPunishRouteQuoteRequest,
  type CorpPunishRouteStepQuote,
  type CorpPunishRouteTagTriggerQuote,
  type CorpPunishRouteTagOutcomeEnvelope,
  type CorpPunishRouteResponsePaymentEnvelope,
  type CorpPunishRouteDamageEnvelope,
  type CorpPunishRouteNonDamageEnvelope,
  type CorpPunishRouteQuote,
  type CorpPunishRouteQuoteResult,
  type CorpPunishRouteQuoteSet,
} from "./corp-punish-route";
export type {
  VisibleTraceStartReactionQuote,
  VisibleTraceState,
} from "./trace-view";
export type {
  PlayerView,
  CorpCurrentCentralAccessQuote,
  CorpCentralAccessQuote,
} from "./player-view";

import type { LegalAction } from "./legal-actions";
import type { PublicGameEvent } from "./events";
import type { AiDifficulty } from "./game-setup";

export type {
  FixedPlayCostDefinition,
  VariableXPlayCostDefinition,
  PlayCostDefinition,
  TraceSuccessEffect,
  SubroutineType,
  SubroutineDefinition,
  MaintenanceEntryCostDefinition,
  CostRequirement,
  AbilityKind,
  ModifierKind,
  ModifierDefinition,
  AbilityRef,
  AbilityDefinition,
  CardDefinitionNumericFields,
  VariableStrengthDefinition,
  ResolvedStrengthDefinition,
  CardDefinition,
  ResolvedCardDefinition,
} from "./card-definitions";
export type {
  EventVisibilityClass,
  EffectSource,
  ImminentEventType,
  EventModificationKind,
  ReplacementEventType,
  ImminentEvent,
  EventModificationCandidate,
  EventModificationWindow,
  ReplacementCandidate,
  ReplacementWindow,
  EventModificationTestHarness,
  SpecialZoneTestHarness,
} from "./event-windows";
export {
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type PurgeableRunnerVirusCounterType,
  type PurgeableRunnerVirusCounterBucket,
  type PurgeableRunnerVirusCounterState,
  type CorpActionDebtEntry,
  type CorpActionDebtState,
  type RestrictedActionFamily,
  type TurnBoundExtraActionOffer,
  type TurnBoundExtraActionGrant,
  type FutureExtraActionGrant,
  type RestrictedActionGrantState,
  type RestrictedActionGrantBucket,
  type ActionEconomyState,
  type RunnerVirusPurgeWindowState,
} from "./turn-state";
export {
  type ResolvedGameEffectKind,
  type ResolvedGameEffect,
  type PublicAbilityFamily,
  type PublicAbilityVisibility,
  PUBLIC_COUNTER_MUTATION_SCHEMA_VERSION,
  type PublicCounterMutationScope,
  type PublicCounterMutation,
  type PublicInstalledCorpCardIdentity,
  type PublicCounterThresholdVisibilityTransition,
  type PublicResolvedGameEffect,
  isPublicResolvedGameEffectId,
  type PublicCreditChange,
  type PublicIceMeasurementChange,
  type PublicCreditGainWindow,
  type PublicEventPayload,
  type PublicGameEvent,
  type GameEvent,
  type GameJournalEvent,
} from "./events";
export type {
  SpecialZoneKind,
  SpecialZoneVisibility,
  NormalZoneRef,
  ZoneRef,
  CardInstance,
  CorpServer,
  CorpState,
  SpecialZoneState,
  RunnerRig,
  RunnerState,
} from "./card-zones";
export type { EffectCommand, EffectDefinition } from "./card-effects";
export type {
  ChoiceKind,
  ChoicePresentationKey,
  CorpForcedIceRezChoiceQuote,
  ChoiceOption,
  StackSearchResolution,
  CardSearchPresentation,
  TemporaryProgramInstallReturn,
  AdvancementDistributionParameters,
  ChoiceRequest,
  CardEffectDiscardContinuation,
  ChoiceContinuation,
  PendingChoice,
} from "./pending-choices";
export type {
  ChoiceRequirement,
  TargetRequirement,
  EncounterActionTargets,
  RunnerMaintenanceHandRepairQuote,
  RunnerProgramSwapQuote,
  CorpInstalledCardCostQuote,
  CorpTurnCompletionQuote,
  LegalAction,
  CorpArchivesRootInstallQuote,
} from "./legal-actions";
export type {
  DeckDefinition,
  DeckPublicMetadata,
  StandardDeckGuideRef,
  PlayerController,
  AiDifficulty,
  CreateGameConfig,
  SetupState,
} from "./game-setup";
export type {
  AccessStealCostModifierSnapshot,
  RunTrashCostModifierSnapshot,
  MultiServerSuccessSequenceState,
  RunState,
  AccessQueueEntry,
  BreachState,
  AccessProgress,
} from "./run-state";
export type {
  TraceCorpPaymentSourceKind,
  TraceRunnerPaymentSourceKind,
  TraceCorpPaymentChoice,
  TraceCorpPaymentSourceOffer,
  TraceCorpBidPaymentCommitment,
  TraceRunnerBidPaymentCommitment,
  TraceState,
} from "./trace-state";
export type {
  RunnerDrawSequence,
  TagAvoidanceDrawFrame,
  CardCreditGainContinuation,
  PreparedIceEncounter,
  PendingAddTagContinuation,
  HqInstallRezSequenceState,
  RunnerDelayedEffectInstance,
} from "./pending-effects";
export type {
  CardEffectDrawContinuation,
  CorpDrawContinuation,
  CorpDrawCompletionReceipt,
  CorpDrawTransaction,
} from "./draw-state";
export type { GameState, AiTurnPlanRandomDrawRecord } from "./game-state";
export {
  CORP_ROOT_REZ_CREDIT_OUTCOME_QUOTE_SCHEMA_VERSION,
  type CorpRootRezCreditOutcomeQuote,
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
  RUNNER_RECYCLE_DRAW_PROJECTION_SCHEMA_VERSION,
  CORP_ZONE_TRANSITION_PROJECTION_SCHEMA_VERSION,
  RUNNER_AGENDA_POINT_TRANSFER_QUOTE_SCHEMA_VERSION,
  RUNNER_FORT_ICE_TRASH_QUOTE_SCHEMA_VERSION,
  type RunnerDrawProjection,
  type CorpZoneTransitionProjection,
  type Cost,
  type LegalActionPayload,
} from "./action-payload";
export type {
  VisibleEffectiveSubroutine,
  VisibleConditionalEncounterEffect,
  IceEncounterGeometry,
  VisibleEffectiveIceRunQuote,
  VisibleCorpIcePostInstallRezQuoteDomain,
} from "./ice-quotes";
export type {
  VisibleMandatoryCorpRezCosts,
  VisibleInstalledCorpRezCostQuoteBinding,
  VisiblePostInstallCorpRezCostQuoteBinding,
  VisibleVariableCorpRezCostParameter,
  VisibleCorpRezCostQuote,
} from "./rez-quotes";
import { type MatchEventId, isMatchEventId } from "./identifiers";
export {
  type CardDefinitionId,
  isCardDefinitionId,
  type CardInstanceId,
  type RunId,
  type TraceId,
  isRunId,
  parseRunIdToken,
  isTraceId,
  parseTraceIdToken,
  type StateHash,
  type SubroutineProvenance,
  type RunnerPaymentWindowId,
  isRunnerPaymentWindowId,
  type CanonicalCapabilityId,
  isCanonicalCapabilityId,
  type EventWindowId,
  isEventWindowId,
  type MatchEventId,
  isMatchEventId,
} from "./identifiers";
import type { Side } from "./game-types";
export {
  type Side,
  type Phase,
  type TimingPointId,
  type ActionType,
  type CardType,
  type Winner,
  type GameEndReason,
  type DamageType,
  type CounterType,
  CARD_VIRUS_COUNTER_TYPES,
  type TraceRulesProfile,
  DEFAULT_TRACE_RULES_PROFILE,
} from "./game-types";

export type {
  RunnerSelfDamageEconomyQuote,
  RunnerSelfDamageEconomyOutcome,
  RunnerDamageFundingResponse,
} from "./runner-self-damage-economy-quote";
export type { RunnerProgramPreservationQuote } from "./runner-program-preservation-quote";
export { readCorpStoredAccessLimitQuote } from "./corp-stored-access-limit-quote";
export type { CorpStoredAccessLimitQuote } from "./corp-stored-access-limit-quote";
export type {
  RunnerTagCreditExchangeQuote,
  RunnerTagCreditExchangeBudget,
  RunnerTagCreditExchangeOutcome,
} from "./runner-tag-credit-exchange-quote";
export type { CorpStartIncomeQuote } from "./corp-start-income-quote";
export type {
  CorpBoardRunProjection,
  CorpRunStartOptionQuote,
  CorpRunStartIceMoveTarget,
} from "./corp-board-run-projection";
export type {
  RunnerClassicDeflectionQuote,
  RunnerRunContinuationBoard,
} from "./runner-run-continuation-board";
export type { RunnerPreEncounterInstallQuote } from "./runner-pre-encounter-install-quote";
export type {
  RunnerPrivateRdOrderQuote,
  RunnerPrivateRdOrderOutcome,
  RunnerKnownAccessTree,
  RunnerKnownAccessOutcome,
} from "./runner-private-rd-order-quote";
export type { ConditionalIcebreakerStrengthQuote } from "./conditional-icebreaker-strength-quote";
export type { RunnerDrawTaxQuote } from "./runner-draw-tax-quote";
export type { RunnerRunActionQuote } from "./runner-run-action-quote";
export type { RunnerPostPassCounterPreparation } from "./runner-post-pass-counter-preparation";
export type {
  CorpInstalledDrawQuote,
  CorpDrawCountFacts,
} from "./corp-installed-draw-quote";
export type { CorpDrawChoiceQuote } from "./corp-draw-choice-quote";
export type { CorpScoreDrawQuote } from "./corp-score-draw-quote";
import {
  isCorpScoreDevelopmentQuote,
  type CorpScoreDevelopmentQuote,
} from "./corp-score-development-quote";
export {
  CORP_SCORE_DEVELOPMENT_VERSION,
  MAX_CORP_SCORE_DEVELOPMENT_STEPS,
  isCorpScoreDevelopmentQuote,
  type CorpScoreDevelopmentCheckpoint,
  type CorpScoreDevelopmentQuote,
} from "./corp-score-development-quote";
export type { CorpScoreCreditGainQuote } from "./corp-score-credit-gain-quote";
export type {
  CorpAccessRecoveryQuote,
  CorpArchivesRecyclingBudget,
} from "./corp-access-recovery-quote";
export type {
  RunnerPostPassDerezQuote,
  RunnerPostPassDerezOutcome,
  RunnerPostPassDerezPreparationFacts,
} from "./runner-post-pass-derez-quote";
export * from "./rules-format";
export type {
  RunnerTagReceiptDamageQuote,
  RunnerTagActionQuote,
} from "./runner-tag-receipt-quote";
export { runnerTagReceiptRigBinding } from "./runner-tag-receipt-quote";
export type { RunnerRunPaymentQuote } from "./runner-run-payment-quote";
export type { RunnerPreventionOptionQuote } from "./runner-prevention-option-quote";
export {
  CORP_ACTION_RISK_VERSION,
  type CorpActionRiskProjection,
  type CorpAgendaRiskContinuation,
  type CorpRunnerWindowRiskProjection,
} from "./corp-action-risk-projection";
export {
  CORP_AGENDA_INSTALL_RISK_VERSION,
  type CorpAgendaInstallRiskProjection,
} from "./corp-agenda-install-risk";
export type { RunnerProgramTrashQuote } from "./runner-program-trash-quote";
export type { CorpIceRezDerezDiscount } from "./corp-ice-rez-payment";
export type { CorpRezStateCostQuote } from "./corp-rez-state-cost-quote";
export type { CorpTrashProtectionQuote } from "./corp-trash-protection-quote";
export type {
  CorpRootRezPreparationQuote,
  CorpRootRezPreparationReceiver,
  CorpRezDiscountSubtypeOption,
} from "./corp-root-rez-preparation";
export type {
  CorpRunRezSurcharge,
  CorpRunRezSurchargeDefinition,
} from "./corp-run-rez-surcharge";
export type { RunnerEncounterIceStrengthQuote } from "./runner-encounter-ice-strength-quote";
export {
  INSTALLED_BREAKER_COUNTER_SOURCE,
  installedBreakerCounterSource,
  readInstalledBreakerCounterSource,
} from "./installed-breaker-counter-source";
export type { InstalledBreakerCounterSource } from "./installed-breaker-counter-source";
export * from "./random-purpose";
export {
  CORP_RESTRICTED_CREDIT_ROUTE_QUOTE_VERSION,
  type CorpRestrictedCreditConsumer,
  type CorpRestrictedCreditRouteRequest,
  type CorpRestrictedCreditRouteQuote,
  type CorpRestrictedCreditRouteResult,
  type CorpRestrictedCreditBankQuote,
} from "./corp-restricted-credit-route";
import type { CorpRestrictedCreditRouteQuote } from "./corp-restricted-credit-route";
export {
  ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS,
  type AbilityPayloadDiscriminatorField,
  type AbilityPayloadDiscriminators,
} from "./ability-payload";
export * from "./match-offer-contracts";
export * from "./account-ui-preferences";
export {
  isApiMatchCardPool,
  matchCardPoolIncludes,
  matchCardPoolFromSelection,
  matchCardPoolSetIds,
  matchCardPoolDisplayName,
} from "./match-card-pool";
export * from "./card-sets";
export * from "./maintenance-window-german-terms";
export { traceCorpPaymentBalance } from "./trace-payment-choice";
export * from "./corp-ice-rez-payment";
export {
  isRemoteServerId,
  type RemoteServerId,
  type ServerId,
} from "./server-ids";
export {
  PLAYER_CLOCK_VISIBILITY_LEASE_MS,
  PLAYER_CLOCK_VISIBILITY_RENEW_MS,
} from "./api-contracts";
export type {
  ApiAccountActivePublicMatchIds,
  ApiAccountMatchHistory,
  ApiAccountMatchHistoryEntry,
  ApiAccountSeriesStatistics,
  ApiAccountStatistics,
  ApiAccountStatisticsBucket,
  ApiAccountStatisticsExclusionReason,
  ApiAccountStatisticsFinishKind,
  ApiAccountStatisticsOutcome,
  ApiAccountStatisticsPeriod,
  ApiAiPacingMode,
  ApiAiTurnPresentationState,
  ApiChronicleDeltaMessage,
  ApiClientGameMode,
  ApiConnectionQuality,
  ApiCreateMatchResponse,
  ApiGameResultReason,
  ApiGameResultSummary,
  ApiJoinMatchResponse,
  ApiLifecycleResultSummary,
  ApiLobbyChatMessage,
  ApiLobbyParticipantPayload,
  ApiLobbyPayload,
  ApiMatchCardPool,
  ApiMatchFormat,
  ApiMatchMode,
  ApiMatchResultSnapshot,
  ApiMatchStartLobbyPayload,
  ApiMatchStatus,
  ApiOpponentStatus,
  ApiPendingUndoRequest,
  ApiPlayerIdentityKind,
  ApiPlayerClockConfig,
  ApiPlayerClockMode,
  ApiPlayerClockSnapshot,
  ApiPlayerClockUpdate,
  ApiPersonalRecentResults,
  ApiPublicMatchListEntry,
  ApiPublicMatchStatus,
  ApiReplayAnalysisFrame,
  ApiRecentGameResult,
  ApiRecentResultEntry,
  ApiRecentSeriesGameResult,
  ApiRecentSeriesResult,
  ApiSeriesPlayerSlot,
  ApiSeriesMode,
  ApiSeriesResultSummary,
  ApiSeriesStatus,
  ApiServerMessage,
  ApiServerWireMessage,
  ApiServicePayload,
  ApiSidePayload,
} from "./api-contracts";
export {
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  applyMatchChronicleDelta,
  buildMatchChronicleDelta,
  matchChronicleCursor,
  type MatchChronicleCursor,
} from "./match-chronicle";
export {
  CORE_DEMO_DECK_IDS,
  DEMO_DECK_IDS,
  type DemoDeckId,
} from "./demo-fixtures";
export {
  API_USER_ERROR_CODES,
  isApiUserErrorCode,
  type ApiLobbyPresentationDescriptor,
  type ApiUserErrorCode,
  type ApiUserErrorDescriptor,
  type ApiUserErrorPayload,
} from "./presentation-contracts";
export { DEMO_DECKS } from "./demo-decks";
export { ORIGINALSET_DEFAULT_DECKS } from "./originalset-default-decks";
export {
  RUNTIME_PROFILE_ENVIRONMENT_VARIABLE,
  TEST_CARD_ENVIRONMENT_VARIABLE,
  TEST_CARD_SET_ID,
  resolveTestCardAvailability,
  runtimeProfileFromEnvironment,
  testCardsEnabledFromEnvironment,
  type RuntimeProfile,
} from "./test-card-availability";
export { CURRENT_RULES_BASELINE, type RulesBaseline } from "./baselines";

export type { RunEncounterStrengthEffect } from "./run-encounter-projection-quote";

export { RUNNER_RUN_START_EXPOSURE_SOURCE } from "./runner-run-start-exposure";
export type { RunnerRunStartExposureChoice } from "./pending-choices";

export type {
  CorpMaintenanceAccessFrame,
  CorpAccessTrashPrice,
  CorpMaintenanceAccessQuote,
} from "./maintenance-access-quote";

export { corpInstalledCardCostQuote } from "./corp-installed-card-cost";
export { corpAdvancementSacrificeQuote } from "./legal-actions";
export {
  type CorpAdvancementSacrificeQuote,
  type CorpAdvancementSacrificeStep,
} from "./corp-advancement-sacrifice-quote";

export type {
  CorpAccessDamagePaymentQuote,
  CorpAccessDamagePaymentOutcome,
} from "./corp-access-damage-payment-quote";

export type { CorpDrawHorizonQuote } from "./corp-draw-horizon";
export type { CorpActivatedDrawQuote } from "./corp-activated-draw-quote";
export type { RunnerNormalMaintenancePreparationQuote } from "./runner-normal-maintenance-preparation-quote";
export type {
  RunnerInstallationRewardOption,
  RunnerInstallationRewardQuote,
} from "./runner-installation-reward-quote";
export type {
  RunnerMaintenanceFundingOption,
  RunnerMaintenanceDiscountOption,
} from "./runner-normal-maintenance-preparation-quote";

export { runnerMaintenancePayment } from "./runner-maintenance-payment";
export type { RunnerMaintenancePayment } from "./runner-maintenance-payment";

export type { RunnerAccessAgendaImpactQuote } from "./runner-access-agenda-impact-quote";

export type AiDecisionInput = {
  runnerDelayedInstallHardwareQuotes?: RunnerDelayedInstallHardwareQuote[];
  /** Actor-private, current Engine funding facts; never future action authority. */
  corpRestrictedCreditRouteQuotes?: CorpRestrictedCreditRouteQuote[];
  runnerInstalledAgendaScoreQuotes?: RunnerInstalledAgendaScoreQuote[];
  /** Actor-private match binding used only for Engine-certified commands. */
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

export const AI_DECISION_DEBUG_SCHEMA_VERSION = "ai-decision-debug-v1";

export const AI_DECISION_DEBUG_REPLAY_FIELDS = [
  "schemaVersion",
  "aiLevel",
  "planFirstDecision",
  "planKind",
  "memoryVersion",
  "facts",
  "hypotheses",
  "uncertainty",
  "fallbackUsed",
  "timeoutUsed",
  "confidence",
  "summary",
  "rankedAlternatives",
  "actionAlternatives",
  "scoreBreakdown",
  "whyNot",
  "longTermPlan",
  "warnings",
  "detailSections",
  "decisionChain",
] as const;

export type AiDecisionScoreComponent = {
  key: string;
  label: string;
  value: number;
  weight?: number;
  reason?: string;
};

export type AiDecisionRankedAlternative = {
  rank: number;
  planId?: string;
  planKind?: string;
  selectedActionType?: string;
  summary?: string;
  score?: number;
  confidence?: number;
  visibleReasons?: string[];
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyNot?: string[];
  warnings?: string[];
};

export type AiDecisionActionEconomyDetail = {
  economyKind: string;
  ability?: string;
  immediateGain?: number;
  netCredits?: number;
  storedCredits?: number;
  futurePoolAfter?: number;
  economyNeed?: string;
};

export type AiDecisionActionAlternative = {
  rank: number;
  actionId: string;
  actionType: string;
  label?: string;
  source?: string;
  sourceTitle?: string;
  selected: boolean;
  excluded?: boolean;
  score?: number;
  priority?: number;
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyChosen?: string[];
  whyNot?: string[];
  economy?: AiDecisionActionEconomyDetail;
};

export type AiDecisionDetailSection = {
  id: string;
  title: string;
  items: string[];
};

export const AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION =
  "ai-plan-first-decision-debug-v1" as const;

export type AiPlanFirstDebugTarget = {
  kind: string;
  id: string;
  label?: string;
};

export type AiPlanFirstDebugSignal = {
  signalId: string;
  kind: "goal" | "threat";
  scope: "strategic" | "tactical";
  planModuleId: string;
  planDedupeKey: string;
  evidenceCode: string;
  guarantee: string;
  target?: AiPlanFirstDebugTarget;
};

export type AiPlanFirstDebugPlanInstance = {
  instanceId: string;
  dedupeKey: string;
  moduleId: string;
  moduleVersion: string;
  viability: string;
  portfolioRole: string;
  executionState: string;
  persistencePolicy: string;
  phase: string;
  milestone: string;
  target?: AiPlanFirstDebugTarget;
  parentInstanceId?: string;
  parentNeedId?: string;
  openNeedIds: string[];
  blockers: string[];
  evidenceCodes: string[];
};

export type AiPlanFirstDebugPriority = {
  requestedClass: "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
  effectiveClass: "P1" | "P2" | "P3" | "P4" | "P5" | "P6";
  reasonCode: string;
  horizon: string;
  readiness: string;
  intentFit: "aligned" | "tactical_override" | "none";
  validationReasonCodes: string[];
  delegatedFromPlanInstanceId?: string;
  parentNeedId?: string;
  witness?: {
    kind: string;
    evidenceCode: string;
    guarantee: string;
    target?: AiPlanFirstDebugTarget;
  };
  p6Contract?:
    | "temporary_bounded_liquidity_transition"
    | "turn_completion"
    | "bounded_plan_contract";
};

export type AiPlanFirstDebugRoute = {
  planInstanceId: string;
  stepId: string;
  capabilityId: string;
  purpose: string;
  actionId: string;
  actionType: string;
  semanticActionType: string;
  stateVersion: number;
  target?: AiPlanFirstDebugTarget;
  continuation?: {
    continuationId: string;
    trigger: string;
    nextCapabilityId: string;
    purpose: string;
    target?: AiPlanFirstDebugTarget;
  };
};

export type AiPlanFirstDebugDisposition = {
  actionId: string;
  disposition: "explicitly_nonproductive" | "assessment_unknown";
  ownerModuleId: string;
  evidenceCode: string;
};

export type AiPlanFirstDebugExecutionOrigin = {
  rootPlanInstanceId: string;
  leafPlanInstanceId: string;
  commitmentId?: string;
  side: "runner" | "corp";
  windowKind:
    | "automatic_resolution"
    | "mandatory_choice"
    | "optional_ability"
    | "main_action"
    | "run"
    | "access"
    | "trace"
    | "pass_decline";
  windowId: string;
  stateVersion: number;
  timingPoint: string;
};

export type AiPlanFirstDebugStepBinding = {
  planInstanceId: string;
  stepId: string;
  parentInstanceId?: string;
  needId?: string;
  supportAssignmentId?: string;
};

export type AiPlanFirstDebugPrerunReserveQuote = {
  purpose: "information" | "access" | "multiaccess" | "contest";
  status: "not_required" | "satisfied" | "information_probe_only" | "blocked";
  riskTolerance:
    | "standard"
    | "matchpoint_with_stable_universal_coverage"
    | "terminal_remote_last_chance";
  knownPathCost: number;
  creditsAfterKnownPath: number;
  unknownIceCount: number;
  unknownIcePositions: number[];
  corpRezCredits: number;
  visibleCoverage:
    | "stable_universal"
    | "risky_universal"
    | "typed_only"
    | "none";
  requiredCredits: number;
  creditGap: number;
  requiredHandBuffer: number;
  handBufferGap: number;
  evidence: string[];
};

export type AiPlanFirstDebugSelectedRunQuote = {
  schemaVersion: "ai-selected-run-quote-v1";
  actionId: string;
  serverId: string;
  targetKind: string;
  purpose: "information" | "access" | "multiaccess" | "contest";
  recommendation: string;
  pathPassability: string;
  pathCost: number;
  creditsBeforeRun: number;
  creditsAfterRun: number;
  score: number;
  reachable: boolean;
  runCommitment: "probe_only" | "full_path";
  supportNeedId?: string;
  routePreparation?: string;
  routeValue?: {
    rawRouteScore: number;
    opportunityCost: number;
    effectiveRouteScore: number;
  };
  reserveQuote?: AiPlanFirstDebugPrerunReserveQuote;
  riskContract?: {
    schemaVersion: "runner-run-risk-contract-v1";
    observedAtStateVersion: number;
    unrezzedIceRisk: number;
    runnerCreditsAtEntry: number;
    runnerHandCountAtEntry: number;
    visibleDuringRunRezSupport: boolean;
    reserveQuote: AiPlanFirstDebugPrerunReserveQuote;
    evidenceCodes: string[];
  };
  evidenceCodes: string[];
};

export const AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION =
  "ai-turn-planning-debug-v1" as const;

export type AiTurnPlanningDebug = {
  schemaVersion: typeof AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION;
  mode: "projection_contract" | "shadow" | "cutover";
  stateVersion: number;
  sideSafePlanningFingerprint: string;
  planningRulesFingerprint: string;
  turnKey: string;
  candidateAudit?: {
    schemaVersion: "ai-turn-planning-candidate-audit-v1";
    provenance: "persisted_at_decision";
  };
  heads: Array<{
    candidateId: string;
    moduleId: string;
    rootPlanInstanceId: string;
    executorPlanInstanceId?: string;
    actionId: string;
    semanticActionType: string;
    scoreWindow?: "same_turn_closeout" | "after_runner_response";
    ownsCurrentTurnScoreBudget?: true;
    currentObservationQuote?: true;
    invocationKey: string;
    witnessValid: boolean;
    selectedInLine?: boolean;
    rootEligible?: boolean;
    dependencyCandidateIds?: string[];
    assessment?: {
      requestedPriorityClass: string;
      effectivePriorityClass: string;
      readiness: string;
      intentFit: string;
      withinClassValue: number;
      stepValue: number;
      resourceGaps: Array<{
        needId: string;
        capability: string;
        minimum: number;
        available: number;
        deadline: string;
        requirement?: "optional";
      }>;
      blockers: Array<{
        code: string;
        owner: string;
        removable: boolean;
      }>;
      evidenceCodes: string[];
    };
  }>;
  selectedLine: {
    lineId: string;
    stopReason:
      | "projected_game_end"
      | "projected_turn_end"
      | "observation_boundary"
      | "projection_not_supported"
      | "projected_plan_discovery_required"
      | "bounded_search_horizon";
    projectedFrameKey: string;
    cursor: { phaseIndex: number; nodeIndex: number };
    scoreDevelopment?: Extract<CorpScoreDevelopmentQuote, { complete: true }>;
    phases: Array<{
      phaseId: string;
      rootPlanInstanceId: string;
      rootModuleId: string;
      rootProvenance: "resident" | "admitted_child" | "admitted_support";
      entryFrameKey: string;
      completionCode: string;
      transitionKind: string;
      supportBindings: Array<{
        planInstanceId: string;
        parentNeedId: string;
        assignmentId: string;
      }>;
      nodes: Array<{
        nodeId: string;
        semanticActionType: string;
        boundaryAfter?: string;
      }>;
    }>;
  };
  commitment?: {
    commitmentId: string;
    status:
      | "prospective"
      | "active"
      | "awaiting_observation"
      | "completed"
      | "replanned"
      | "invalidated";
    cursor: {
      phaseIndex: number;
      nodeIndex: number;
      phaseId: string;
      nodeId: string;
    };
    phaseEntry: {
      phaseId: string;
      status: "projection_only" | "validated" | "pending" | "invalid";
      reasonCode: string;
    };
    rematerialization: {
      status: "not_attempted" | "executable" | "replan_required";
      actionId?: string;
      leaseId?: string;
      reasonCode?: string;
    };
    observationClass?:
      | "expected_progress"
      | "expected_phase_transition"
      | "expected_no_material_change"
      | "plan_internal_continuation_boundary"
      | "scheduled_information_boundary"
      | "material_cost_or_target_drift"
      | "material_outcome_deviation"
      | "urgent_interrupt"
      | "phase_milestone_reached"
      | "runtime_restarted"
      | "commitment_invalidated";
    replanReason?:
      | "runtime_restarted"
      | "rules_context_changed"
      | "turn_changed"
      | "state_identity_stale"
      | "current_step_not_legal"
      | "current_step_ambiguous"
      | "material_cost_drift"
      | "material_target_drift"
      | "material_choice_drift"
      | "material_outcome_deviation"
      | "scheduled_information_boundary"
      | "route_completed"
      | "route_unavailable"
      | "urgent_interrupt"
      | "higher_priority_plan_available"
      | "phase_entry_invalid"
      | "hard_plan_commitment_invalid"
      | "campaign_requote_invalid"
      | "commitment_contract_invalid";
    continuation?: {
      status: "retained" | "preempted" | "released";
      previousCommitmentId: string;
      previousOwnerRootPlanInstanceId: string;
      intendedNextMilestoneId: string;
      boundaryKind:
        | "plan_internal_continuation"
        | "route_completed"
        | "route_unavailable"
        | "higher_priority_plan_available"
        | "urgent_interrupt";
      nextCommitmentId?: string;
      takeoverRootPlanInstanceId?: string;
      evidenceCodes: string[];
    };
  };
  boundary?: {
    kind: string;
    residualTurnValueBasis: string;
    optionalityUnit: string;
    optionalityMinimum: number;
    optionalityMaximum: number;
  };
  agendaComparison?: {
    opportunityKey: string;
    selectedFamily?:
      | "safekeeping"
      | "pure_rush"
      | "combined_rush"
      | "score_continuation"
      | "safe_setup"
      | "fund_setup";
    selectionReason: string;
    randomizationEligible: boolean;
    lines: Array<{
      lineId: string;
      family:
        | "safekeeping"
        | "pure_rush"
        | "combined_rush"
        | "score_continuation"
        | "safe_setup"
        | "fund_setup";
      actionCount: number;
      agendaProgress: number;
      defense: number;
      economy: number;
      risk: number;
      worstCaseFloor: number;
      expectedValue: number;
      windowRisk?: {
        knowledge: "known" | "unknown";
        stateVersion: number;
        horizon?: "next_runner_turn";
        maximumAccessiblePoints?: number;
        conditionalPointExposure?: number;
        terminalAccessPossible?: boolean;
        runnerClicks?: number;
        runnerCredits?: number;
        reservedScoreCredits?: number;
        jointRezCredits?: number;
        servers?: Array<{
          serverId: string;
          accessProbability: { numerator: number; denominator: number };
          conditionalExpectedPoints: number;
          maximumPoints: number;
        }>;
        uncertainties?: string[];
        reason?: string;
      };
    }>;
  };
  defenseComparison?: {
    selectedLineId?: string;
    lines: Array<{
      lineId: string;
      targetServerId: string;
      disposition:
        | "install_rez_ready"
        | "fund_then_install"
        | "stage_for_later_rez"
        | "bounded_bluff"
        | "draw_for_ice";
      actionCount: number;
      fundingGapBefore: number;
      fundingGapAfter: number;
      rezReadyAfterLine: boolean;
      bluffValue: number;
      defenseValue: number;
      economyValue: number;
      totalValue: number;
    }>;
    rejected: Array<{
      defenseId: string;
      actionId?: string;
      reasonCode: string;
    }>;
  };
  campaigns?: Array<{
    campaignId: string;
    kind: "agenda" | "defense" | "opening_rush";
    status:
      | "awaiting_opponent_outcome"
      | "continuable"
      | "blocked"
      | "completed"
      | "abandoned";
    rootPlanInstanceId: string;
    moduleId: "corp.score_agenda" | "corp.defend_servers";
    milestoneId: string;
    targetServerId?: string;
    targetCardInstanceId?: string;
    openingRushOpportunityKey?: string;
    requoteStatus:
      | "current"
      | "awaiting_next_own_turn"
      | "required_now"
      | "not_applicable";
    requoteReasonCode: string;
    reactionStatus: "idle" | "paused" | "resumable" | "expired" | "terminal";
    openReactionWindowKinds: Array<"rez" | "trace" | "prevention" | "ambush">;
    reactionDeadline: "none" | "current_run_end" | "next_own_turn";
    claimDisposition: "active" | "reserved" | "requote_required" | "released";
    reactionReasonCode: string;
    publicOutcomes: Array<{
      outcomeId: string;
      eventId: MatchEventId;
      eventType: string;
      stateVersionAfter: number;
      kind:
        | "run_declared"
        | "run_completed"
        | "rez_window_opened"
        | "rez_window_resolved"
        | "corp_rez"
        | "trace_started"
        | "trace_resolved"
        | "prevention_window_opened"
        | "prevention_window_resolved"
        | "ambush_triggered"
        | "ambush_resolved"
        | "access_resolved"
        | "card_trashed"
        | "remote_compromised";
      milestoneId: string;
      origin: "public_event" | "visible_state_derivation";
      targetServerId?: string;
      targetCardInstanceId?: string;
      evidenceCode: string;
    }>;
    evidenceCodes: string[];
  }>;
  shadowComparison?: {
    liveActionId: string;
    shadowActionId?: string;
    shadowRootPlanInstanceId?: string;
    boundedBaselineActionId?: string;
    agreement: boolean;
    comparisonClass:
      | "agreement"
      | "two_step_changes_head"
      | "different_current_head"
      | "no_shadow_line";
    twoStepChangedHead: boolean;
  };
  coverage?: {
    status: "pass" | "fail";
    coveragePercent: number;
    legalActionCount: number;
    productiveActionCount: number;
    explicitlyNonproductiveActionCount: number;
    assessmentUnknownActionCount: number;
    engineWindowActionCount: number;
    missingActionCount: number;
    conflictingActionCount: number;
    issueCodes: string[];
    missingActionIds: string[];
    conflictingActionIds: string[];
    progressRoots?: Array<{
      moduleId: "corp.score_agenda" | "corp.establish_scoring_remote";
      planInstanceId: string;
      blocked: boolean;
      blockerCode?: string;
      needId?: string;
      witnessKind?:
        | "self_head"
        | "support_head"
        | "waiting_condition"
        | "replan"
        | "retarget"
        | "abandon";
      providerInstanceId?: string;
      providerActionId?: string;
      waitingConditionCode?: string;
      deadline?: string;
      reasonCode?: string;
      needBefore?: number;
      needAfter?: number;
      parentProgress?: boolean;
    }>;
  };
  search?: {
    headCount: number;
    lineCount: number;
    expandedNodeCount: number;
    protectedPartitionCount: number;
    conservativeBaselineCount: number;
    maximumDepth: number;
    maximumExpandedNodes: number;
    maximumBranchesPerPartition: number;
    maximumParetoLinesPerPartition: number;
    selectedLineScalarValue: number;
    selectedLineStepCount: number;
  };
  consideredLines?: Array<{
    lineId: string;
    firstActionId: string;
    rootPlanInstanceId: string;
    stepCount: number;
    scalarValue: number;
    upperBoundValue?: number;
    partitionKey?: string;
    priorityClass?: string;
    stopReason:
      | "projected_game_end"
      | "projected_turn_end"
      | "observation_boundary"
      | "projection_not_supported"
      | "projected_plan_discovery_required"
      | "bounded_search_horizon";
    violatedObligationCount: number;
    steps: Array<{
      candidateId: string;
      semanticActionType: string;
      rootPlanInstanceId: string;
      nextMilestoneId: string;
      currentActionId?: string;
      actionId?: string;
    }>;
    projectedEndState?: {
      creditMinimum: number;
      creditMaximum: number;
      unrestrictedActionMinimum: number;
      unrestrictedActionMaximum: number;
      handMinimum: number;
      handMaximum: number;
      pendingBoundaryKind?: string;
    };
    evaluationValues: Record<string, number>;
    evidenceCodes: string[];
  }>;
  pruneEvents: Array<{
    candidateId: string;
    reasonCode: string;
    partitionKey?: string;
    prefixLineId?: string;
  }>;
  evidenceCodes: string[];
};

export type AiPlanFirstDecisionDebug = {
  schemaVersion: typeof AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION;
  stateVersion: number;
  lane: "plan" | "engine_window";
  selectionAuthority:
    | "resident_plan_instance"
    | "turn_plan_commitment"
    | "engine_window";
  rootPlanInstanceId: string;
  leafExecutorInstanceId: string;
  executionOrigin: AiPlanFirstDebugExecutionOrigin;
  selectedStep: AiPlanFirstDebugStepBinding;
  selectedRunQuote?: AiPlanFirstDebugSelectedRunQuote;
  selectedPlan?: AiPlanFirstDebugPlanInstance;
  priority?: AiPlanFirstDebugPriority;
  route?: AiPlanFirstDebugRoute;
  engineWindowAction?: {
    actionId: string;
    actionType: string;
    reasonCode: string;
  };
  strategicContext: {
    authority: "diagnostic_only";
    primaryStrategyId?: string;
    phase?: string;
    intentFit?: "aligned" | "tactical_override" | "none";
    signals: AiPlanFirstDebugSignal[];
  };
  engineQuoteEvidence: {
    status: "certified" | "unknown" | "not_reported";
    evidenceCodes: string[];
  };
  assessmentEvidenceCodes: string[];
  dispositions: AiPlanFirstDebugDisposition[];
  portfolio: AiPlanFirstDebugPlanInstance[];
  turnPlanning?: AiTurnPlanningDebug;
};

export const AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION =
  "ai-decision-chain-debug-v1" as const;

export type AiDecisionSelectionRoute =
  | "runner_run_plan"
  | "inevitable_corp_deckout"
  | "reactive_choice"
  | "self_damage_immediate_win"
  | "opponent_matchpoint_contest"
  | "tactical_plan_mapping"
  | "tactical_plan_override"
  | "semantic_score"
  | "semantic_coverage_fallback";

export type AiDecisionChainDebug = {
  schemaVersion: typeof AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION;
  legalActionCount: number;
  legalActionIds: string[];
  exclusions: Array<{
    actionId: string;
    key: string;
  }>;
  rawScoreWinner?: {
    actionId: string;
    score: number;
  };
  planSelection?: {
    planId: string;
    planKind: string;
    mappedActionIds: string[];
    contributionMode: "diagnostic_only" | "action_capacity_scoring";
  };
  planArbitration?: {
    outcome?:
      | "plan_mapping_selected"
      | "semantic_choice_selected"
      | "semantic_choice_blocked";
    selectedActionId?: string;
    mappedActionId?: string;
    overrideActionId?: string;
    overrideBlockedActionId?: string;
    reason?: string;
    scoreGap?: number;
    threshold?: number | "absolute";
    policy?: "score_gap" | "absolute_plan_control";
  };
  priorityCandidates: Array<{
    route: AiDecisionSelectionRoute;
    actionId: string;
  }>;
  initialSelection: {
    route: AiDecisionSelectionRoute;
    actionId: string;
  };
  adjustments: Array<{
    kind: "runner_run_only_adjustment";
    fromActionId: string;
    toActionId: string;
  }>;
  finalSelection: {
    actionId: string;
    selectedOptionCount: number;
    choiceResolution?: {
      choiceId: string;
      kind: string;
      source: string;
      selectedOptionIds: string[];
    };
  };
};

export type AiDecisionDebug = {
  schemaVersion: typeof AI_DECISION_DEBUG_SCHEMA_VERSION;
  aiLevel: number;
  planFirstDecision?: AiPlanFirstDecisionDebug;
  summary?: string;
  planId?: string;
  planKind?: string;
  selectedActionType?: string;
  score?: number;
  confidence?: number;
  visibleReasons?: string[];
  rankedAlternatives?: AiDecisionRankedAlternative[];
  actionAlternatives?: AiDecisionActionAlternative[];
  scoreBreakdown?: AiDecisionScoreComponent[];
  whyNot?: string[];
  longTermPlan?: string[];
  warnings?: string[];
  detailSections?: AiDecisionDetailSection[];
  decisionChain?: AiDecisionChainDebug;
  uncertainty?: string[];
  evidence?: string[];
  fallbackUsed?: boolean;
  seed?: string;
  profileId?: string;
  timeBudgetMs?: number;
  timeoutUsed?: boolean;
  memoryVersion?: string;
  facts?: string[];
  hypotheses?: string[];
  invalidations?: string[];
  beliefUncertainty?: string[];
  opponentModel?: Record<string, unknown>;
};

const AI_DECISION_DEBUG_FORBIDDEN_KEY_PATTERN =
  /(?:privatePayload|cardInstances|fullGameState|FullState|sessionToken|reconnectToken|joinToken|tokenHash|privateDeckSnapshots|decklist|deckList|deckContents|runnerDeck|corpDeck|opponentHand|opponentHq|hqContents|rdContents|rndContents|stackContents|handContents|deckCards|sessions?)/i;
const AI_DECISION_DEBUG_FORBIDDEN_VALUE_PATTERN =
  /(?:privatePayload|cardInstances|fullGameState|FullState|sessionToken|reconnectToken|joinToken|tokenHash|decklist|hidden-card|hidden-deck-card)/i;
const AI_DECISION_DEBUG_DETAIL_SECTION_ITEM_LIMIT = 256;

export function sanitizeAiDecisionDebug(
  debug: unknown,
): AiDecisionDebug | undefined {
  if (!debug || typeof debug !== "object" || Array.isArray(debug))
    return undefined;
  const source = debug as Record<string, unknown>;
  const aiLevel =
    typeof source.aiLevel === "number" && Number.isFinite(source.aiLevel)
      ? source.aiLevel
      : 0;
  const result: AiDecisionDebug = {
    schemaVersion: AI_DECISION_DEBUG_SCHEMA_VERSION,
    aiLevel,
  };
  const stringFields = [
    "summary",
    "planId",
    "planKind",
    "selectedActionType",
    "seed",
    "profileId",
    "memoryVersion",
  ] as const;
  for (const field of stringFields) {
    const value = sanitizeAiDecisionDebugString(source[field]);
    if (value !== undefined) result[field] = value;
  }
  const numberFields = ["score", "confidence", "timeBudgetMs"] as const;
  for (const field of numberFields) {
    const value = source[field];
    if (typeof value === "number" && Number.isFinite(value))
      result[field] = value;
  }
  const booleanFields = ["fallbackUsed", "timeoutUsed"] as const;
  for (const field of booleanFields) {
    const value = source[field];
    if (typeof value === "boolean") result[field] = value;
  }
  const stringArrayFields = [
    "visibleReasons",
    "whyNot",
    "longTermPlan",
    "warnings",
    "uncertainty",
    "evidence",
    "facts",
    "hypotheses",
    "invalidations",
    "beliefUncertainty",
  ] as const;
  for (const field of stringArrayFields) {
    const value = sanitizeAiDecisionDebugStringArray(source[field]);
    if (value) result[field] = value;
  }
  const rankedAlternatives = sanitizeAiDecisionRankedAlternatives(
    source.rankedAlternatives,
  );
  if (rankedAlternatives) result.rankedAlternatives = rankedAlternatives;
  const actionAlternatives = sanitizeAiDecisionActionAlternatives(
    source.actionAlternatives,
  );
  if (actionAlternatives) result.actionAlternatives = actionAlternatives;
  const scoreBreakdown = sanitizeAiDecisionScoreComponents(
    source.scoreBreakdown,
  );
  if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
  const detailSections = sanitizeAiDecisionDetailSections(
    source.detailSections,
  );
  if (detailSections) result.detailSections = detailSections;
  const planFirstDecision = sanitizeAiPlanFirstDecisionDebug(
    source.planFirstDecision,
  );
  if (planFirstDecision) result.planFirstDecision = planFirstDecision;
  const decisionChain = sanitizeAiDecisionChainDebug(source.decisionChain);
  if (decisionChain) result.decisionChain = decisionChain;
  const opponentModel = sanitizeAiDecisionDebugJson(source.opponentModel);
  if (
    opponentModel &&
    typeof opponentModel === "object" &&
    !Array.isArray(opponentModel)
  )
    result.opponentModel = opponentModel as Record<string, unknown>;
  return result;
}

function sanitizeAiDecisionRankedAlternatives(
  value: unknown,
): AiDecisionRankedAlternative[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const alternatives = value
    .slice(0, 24)
    .map((entry): AiDecisionRankedAlternative | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const rank =
        typeof source.rank === "number" && Number.isFinite(source.rank)
          ? Math.max(1, Math.round(source.rank))
          : undefined;
      if (rank === undefined) return undefined;
      const result: AiDecisionRankedAlternative = { rank };
      for (const field of [
        "planId",
        "planKind",
        "selectedActionType",
        "summary",
      ] as const) {
        const sanitized = sanitizeAiDecisionDebugString(source[field]);
        if (sanitized !== undefined) result[field] = sanitized;
      }
      for (const field of ["score", "confidence"] as const) {
        const numberValue = source[field];
        if (typeof numberValue === "number" && Number.isFinite(numberValue))
          result[field] = numberValue;
      }
      for (const field of ["visibleReasons", "whyNot", "warnings"] as const) {
        const values = sanitizeAiDecisionDebugStringArray(source[field]);
        if (values) result[field] = values;
      }
      const scoreBreakdown = sanitizeAiDecisionScoreComponents(
        source.scoreBreakdown,
      );
      if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
      return result;
    })
    .filter(
      (entry): entry is AiDecisionRankedAlternative => entry !== undefined,
    );
  return alternatives.length > 0 ? alternatives : undefined;
}

function sanitizeAiDecisionActionAlternatives(
  value: unknown,
): AiDecisionActionAlternative[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const alternatives = value
    .slice(0, 32)
    .map((entry): AiDecisionActionAlternative | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const rank =
        typeof source.rank === "number" && Number.isFinite(source.rank)
          ? Math.max(1, Math.round(source.rank))
          : undefined;
      const actionId = sanitizeAiDecisionDebugString(source.actionId);
      const actionType = sanitizeAiDecisionDebugString(source.actionType);
      const selected = source.selected;
      if (
        rank === undefined ||
        !actionId ||
        !actionType ||
        typeof selected !== "boolean"
      )
        return undefined;
      const result: AiDecisionActionAlternative = {
        rank,
        actionId,
        actionType,
        selected,
      };
      if (typeof source.excluded === "boolean")
        result.excluded = source.excluded;
      for (const field of ["label", "source", "sourceTitle"] as const) {
        const sanitized = sanitizeAiDecisionDebugString(source[field]);
        if (sanitized !== undefined) result[field] = sanitized;
      }
      for (const field of ["score", "priority"] as const) {
        const numberValue = source[field];
        if (typeof numberValue === "number" && Number.isFinite(numberValue))
          result[field] = numberValue;
      }
      const scoreBreakdown = sanitizeAiDecisionScoreComponents(
        source.scoreBreakdown,
      );
      if (scoreBreakdown) result.scoreBreakdown = scoreBreakdown;
      const whyChosen = sanitizeAiDecisionDebugStringArray(source.whyChosen);
      if (whyChosen) result.whyChosen = whyChosen;
      const whyNot = sanitizeAiDecisionDebugStringArray(source.whyNot);
      if (whyNot) result.whyNot = whyNot;
      const economy = sanitizeAiDecisionActionEconomy(source.economy);
      if (economy) result.economy = economy;
      return result;
    })
    .filter(
      (entry): entry is AiDecisionActionAlternative => entry !== undefined,
    );
  return alternatives.length > 0 ? alternatives : undefined;
}

function sanitizeAiDecisionActionEconomy(
  value: unknown,
): AiDecisionActionEconomyDetail | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const source = value as Record<string, unknown>;
  const economyKind = sanitizeAiDecisionDebugString(source.economyKind);
  if (!economyKind) return undefined;
  const result: AiDecisionActionEconomyDetail = { economyKind };
  const ability = sanitizeAiDecisionDebugString(source.ability);
  if (ability !== undefined) result.ability = ability;
  const economyNeed = sanitizeAiDecisionDebugString(source.economyNeed);
  if (economyNeed !== undefined) result.economyNeed = economyNeed;
  for (const field of [
    "immediateGain",
    "netCredits",
    "storedCredits",
    "futurePoolAfter",
  ] as const) {
    const numberValue = source[field];
    if (typeof numberValue === "number" && Number.isFinite(numberValue))
      result[field] = numberValue;
  }
  return result;
}

function sanitizeAiDecisionScoreComponents(
  value: unknown,
): AiDecisionScoreComponent[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const components = value
    .slice(0, 16)
    .map((entry): AiDecisionScoreComponent | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const key = sanitizeAiDecisionDebugString(source.key);
      const label = sanitizeAiDecisionDebugString(source.label);
      const componentValue = source.value;
      if (
        !key ||
        !label ||
        typeof componentValue !== "number" ||
        !Number.isFinite(componentValue)
      )
        return undefined;
      const result: AiDecisionScoreComponent = {
        key,
        label,
        value: componentValue,
      };
      const weight = source.weight;
      if (typeof weight === "number" && Number.isFinite(weight))
        result.weight = weight;
      const reason = sanitizeAiDecisionDebugString(source.reason);
      if (reason !== undefined) result.reason = reason;
      return result;
    })
    .filter((entry): entry is AiDecisionScoreComponent => entry !== undefined);
  return components.length > 0 ? components : undefined;
}

function sanitizeAiDecisionDetailSections(
  value: unknown,
): AiDecisionDetailSection[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const sections = value
    .slice(0, 16)
    .map((entry): AiDecisionDetailSection | undefined => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return undefined;
      const source = entry as Record<string, unknown>;
      const id = sanitizeAiDecisionDebugString(source.id);
      const title = sanitizeAiDecisionDebugString(source.title);
      const items = sanitizeAiDecisionDebugStringArray(
        source.items,
        AI_DECISION_DEBUG_DETAIL_SECTION_ITEM_LIMIT,
      );
      if (!id || !title || !items) return undefined;
      return { id, title, items };
    })
    .filter((entry): entry is AiDecisionDetailSection => entry !== undefined);
  return sections.length > 0 ? sections : undefined;
}

function sanitizeAiDecisionDebugJson(
  value: unknown,
  depth = 0,
  limits: { maxDepth: number; arrayEntries: number; objectEntries: number } = {
    maxDepth: 10,
    arrayEntries: 16,
    objectEntries: 32,
  },
): unknown {
  // Turn-planning phases contain bound support records and action nodes below
  // the existing plan-first envelope. The object/array size limits still bound
  // the payload, while this depth preserves the declared typed contract.
  if (depth > limits.maxDepth) return undefined;
  if (typeof value === "string") return sanitizeAiDecisionDebugString(value);
  if (typeof value === "number")
    return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) {
    return value
      .slice(0, limits.arrayEntries)
      .map((entry) => sanitizeAiDecisionDebugJson(entry, depth + 1, limits))
      .filter((entry) => entry !== undefined);
  }
  if (!value || typeof value !== "object") return undefined;
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(
    value as Record<string, unknown>,
  ).slice(0, limits.objectEntries)) {
    if (AI_DECISION_DEBUG_FORBIDDEN_KEY_PATTERN.test(key)) {
      result[key] = "[redacted-debug-field]";
      continue;
    }
    const sanitized = sanitizeAiDecisionDebugJson(entry, depth + 1, limits);
    if (sanitized !== undefined) result[key] = sanitized;
  }
  return result;
}

function sanitizeAiPlanFirstDecisionDebug(
  value: unknown,
): AiPlanFirstDecisionDebug | undefined {
  const sanitized = sanitizeAiDecisionDebugJson(value, 0, {
    maxDepth: 16,
    arrayEntries: 128,
    objectEntries: 64,
  });
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return undefined;
  }
  const candidate = sanitized as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(candidate, [
      "schemaVersion",
      "stateVersion",
      "lane",
      "selectionAuthority",
      "rootPlanInstanceId",
      "leafExecutorInstanceId",
      "executionOrigin",
      "selectedStep",
      "selectedRunQuote",
      "selectedPlan",
      "priority",
      "route",
      "engineWindowAction",
      "strategicContext",
      "engineQuoteEvidence",
      "assessmentEvidenceCodes",
      "dispositions",
      "portfolio",
      "turnPlanning",
    ]) ||
    candidate.schemaVersion !== AI_PLAN_FIRST_DECISION_DEBUG_SCHEMA_VERSION ||
    typeof candidate.stateVersion !== "number" ||
    !Number.isFinite(candidate.stateVersion) ||
    (candidate.lane !== "plan" && candidate.lane !== "engine_window") ||
    (candidate.selectionAuthority !== "resident_plan_instance" &&
      candidate.selectionAuthority !== "turn_plan_commitment" &&
      candidate.selectionAuthority !== "engine_window") ||
    typeof candidate.rootPlanInstanceId !== "string" ||
    typeof candidate.leafExecutorInstanceId !== "string" ||
    !isAiPlanFirstExecutionOrigin(candidate.executionOrigin) ||
    candidate.executionOrigin.rootPlanInstanceId !==
      candidate.rootPlanInstanceId ||
    candidate.executionOrigin.leafPlanInstanceId !==
      candidate.leafExecutorInstanceId ||
    candidate.executionOrigin.stateVersion !== candidate.stateVersion ||
    !isAiPlanFirstStepBinding(candidate.selectedStep) ||
    (candidate.selectedRunQuote !== undefined &&
      !isAiPlanFirstSelectedRunQuote(candidate.selectedRunQuote)) ||
    !isAiPlanFirstStrategicContext(candidate.strategicContext) ||
    !isAiPlanFirstQuoteEvidence(candidate.engineQuoteEvidence) ||
    !Array.isArray(candidate.assessmentEvidenceCodes) ||
    !candidate.assessmentEvidenceCodes.every(
      (entry) => typeof entry === "string",
    ) ||
    !Array.isArray(candidate.dispositions) ||
    !candidate.dispositions.every(isAiPlanFirstDisposition) ||
    !Array.isArray(candidate.portfolio) ||
    !candidate.portfolio.every(isAiPlanFirstPlanInstance) ||
    (candidate.turnPlanning !== undefined &&
      !isAiTurnPlanningDebug(candidate.turnPlanning))
  ) {
    return undefined;
  }
  if (
    candidate.lane === "plan" &&
    ((candidate.selectionAuthority !== "resident_plan_instance" &&
      candidate.selectionAuthority !== "turn_plan_commitment") ||
      candidate.engineWindowAction !== undefined ||
      !isAiPlanFirstPlanInstance(candidate.selectedPlan) ||
      !isAiPlanFirstPriority(candidate.priority) ||
      !isAiPlanFirstRoute(candidate.route) ||
      candidate.selectedStep.planInstanceId !==
        candidate.route.planInstanceId ||
      candidate.selectedStep.stepId !== candidate.route.stepId ||
      candidate.selectedPlan.instanceId !== candidate.route.planInstanceId ||
      candidate.selectedPlan.instanceId !== candidate.leafExecutorInstanceId ||
      candidate.route.stateVersion !== candidate.stateVersion)
  ) {
    return undefined;
  }
  if (
    candidate.lane === "engine_window" &&
    (candidate.selectionAuthority !== "engine_window" ||
      candidate.selectedPlan !== undefined ||
      candidate.priority !== undefined ||
      candidate.route !== undefined ||
      candidate.selectedRunQuote !== undefined ||
      !isAiPlanFirstEngineWindowAction(candidate.engineWindowAction))
  ) {
    return undefined;
  }
  return sanitized as AiPlanFirstDecisionDebug;
}

function isAiPlanFirstStepBinding(
  value: unknown,
): value is AiPlanFirstDebugStepBinding {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "planInstanceId",
      "stepId",
      "parentInstanceId",
      "needId",
      "supportAssignmentId",
    ]) &&
    typeof candidate.planInstanceId === "string" &&
    typeof candidate.stepId === "string" &&
    [
      candidate.parentInstanceId,
      candidate.needId,
      candidate.supportAssignmentId,
    ]
      .filter((entry) => entry !== undefined)
      .every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstSelectedRunQuote(
  value: unknown,
): value is AiPlanFirstDebugSelectedRunQuote {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.schemaVersion === "ai-selected-run-quote-v1" &&
    typeof candidate.actionId === "string" &&
    typeof candidate.serverId === "string" &&
    typeof candidate.targetKind === "string" &&
    ["information", "access", "multiaccess", "contest"].includes(
      String(candidate.purpose),
    ) &&
    typeof candidate.recommendation === "string" &&
    typeof candidate.pathPassability === "string" &&
    [
      candidate.pathCost,
      candidate.creditsBeforeRun,
      candidate.creditsAfterRun,
      candidate.score,
    ].every((entry) => typeof entry === "number" && Number.isFinite(entry)) &&
    typeof candidate.reachable === "boolean" &&
    (candidate.runCommitment === "probe_only" ||
      candidate.runCommitment === "full_path") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstExecutionOrigin(
  value: unknown,
): value is AiPlanFirstDebugExecutionOrigin {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "rootPlanInstanceId",
      "leafPlanInstanceId",
      "commitmentId",
      "side",
      "windowKind",
      "windowId",
      "stateVersion",
      "timingPoint",
    ]) &&
    typeof candidate.rootPlanInstanceId === "string" &&
    typeof candidate.leafPlanInstanceId === "string" &&
    (candidate.commitmentId === undefined ||
      typeof candidate.commitmentId === "string") &&
    (candidate.side === "runner" || candidate.side === "corp") &&
    [
      "automatic_resolution",
      "mandatory_choice",
      "optional_ability",
      "main_action",
      "run",
      "access",
      "trace",
      "pass_decline",
    ].includes(String(candidate.windowKind)) &&
    typeof candidate.windowId === "string" &&
    typeof candidate.stateVersion === "number" &&
    Number.isFinite(candidate.stateVersion) &&
    typeof candidate.timingPoint === "string"
  );
}

function isAiTurnPlanningDebug(value: unknown): value is AiTurnPlanningDebug {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(candidate, [
      "schemaVersion",
      "mode",
      "stateVersion",
      "sideSafePlanningFingerprint",
      "planningRulesFingerprint",
      "turnKey",
      "candidateAudit",
      "heads",
      "selectedLine",
      "commitment",
      "boundary",
      "agendaComparison",
      "defenseComparison",
      "campaigns",
      "shadowComparison",
      "coverage",
      "search",
      "consideredLines",
      "pruneEvents",
      "evidenceCodes",
    ]) ||
    candidate.schemaVersion !== AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION ||
    (candidate.mode !== "projection_contract" &&
      candidate.mode !== "shadow" &&
      candidate.mode !== "cutover") ||
    typeof candidate.stateVersion !== "number" ||
    !Number.isFinite(candidate.stateVersion) ||
    typeof candidate.sideSafePlanningFingerprint !== "string" ||
    typeof candidate.planningRulesFingerprint !== "string" ||
    typeof candidate.turnKey !== "string" ||
    (candidate.candidateAudit !== undefined &&
      !isAiTurnPlanningCandidateAudit(candidate.candidateAudit)) ||
    !Array.isArray(candidate.heads) ||
    !candidate.heads.every(isAiTurnPlanningDebugHead) ||
    !isAiTurnPlanningDebugLine(candidate.selectedLine) ||
    (candidate.commitment !== undefined &&
      !isAiTurnPlanningDebugCommitment(candidate.commitment)) ||
    (candidate.boundary !== undefined &&
      !isAiTurnPlanningDebugBoundary(candidate.boundary)) ||
    (candidate.agendaComparison !== undefined &&
      !isAiTurnPlanningAgendaComparison(candidate.agendaComparison)) ||
    (candidate.defenseComparison !== undefined &&
      !isAiTurnPlanningDefenseComparison(candidate.defenseComparison)) ||
    (candidate.campaigns !== undefined &&
      !isAiTurnPlanningCampaigns(candidate.campaigns)) ||
    (candidate.shadowComparison !== undefined &&
      !isAiTurnPlanningShadowComparison(candidate.shadowComparison)) ||
    (candidate.coverage !== undefined &&
      !isAiTurnPlanningCoverage(candidate.coverage)) ||
    (candidate.search !== undefined &&
      !isAiTurnPlanningSearch(candidate.search)) ||
    (candidate.consideredLines !== undefined &&
      !isAiTurnPlanningConsideredLines(candidate.consideredLines)) ||
    !Array.isArray(candidate.pruneEvents) ||
    !candidate.pruneEvents.every(isAiTurnPlanningPruneEvent) ||
    !Array.isArray(candidate.evidenceCodes) ||
    !candidate.evidenceCodes.every((entry) => typeof entry === "string")
  ) {
    return false;
  }
  return true;
}

function isAiTurnPlanningCandidateAudit(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["schemaVersion", "provenance"]) &&
    candidate.schemaVersion === "ai-turn-planning-candidate-audit-v1" &&
    candidate.provenance === "persisted_at_decision"
  );
}

function isAiTurnPlanningCampaigns(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const campaign = entry as Record<string, unknown>;
    if (
      !hasOnlyAiPlanFirstFields(campaign, [
        "campaignId",
        "kind",
        "status",
        "rootPlanInstanceId",
        "moduleId",
        "milestoneId",
        "targetServerId",
        "targetCardInstanceId",
        "openingRushOpportunityKey",
        "requoteStatus",
        "requoteReasonCode",
        "reactionStatus",
        "openReactionWindowKinds",
        "reactionDeadline",
        "claimDisposition",
        "reactionReasonCode",
        "publicOutcomes",
        "evidenceCodes",
      ]) ||
      ![
        "campaignId",
        "rootPlanInstanceId",
        "moduleId",
        "milestoneId",
        "requoteReasonCode",
        "reactionReasonCode",
      ].every((field) => typeof campaign[field] === "string") ||
      ![
        "targetServerId",
        "targetCardInstanceId",
        "openingRushOpportunityKey",
      ].every(
        (field) =>
          campaign[field] === undefined || typeof campaign[field] === "string",
      ) ||
      !["agenda", "defense", "opening_rush"].includes(String(campaign.kind)) ||
      ![
        "awaiting_opponent_outcome",
        "continuable",
        "blocked",
        "completed",
        "abandoned",
      ].includes(String(campaign.status)) ||
      ![
        "current",
        "awaiting_next_own_turn",
        "required_now",
        "not_applicable",
      ].includes(String(campaign.requoteStatus)) ||
      !["idle", "paused", "resumable", "expired", "terminal"].includes(
        String(campaign.reactionStatus),
      ) ||
      !["none", "current_run_end", "next_own_turn"].includes(
        String(campaign.reactionDeadline),
      ) ||
      !["active", "reserved", "requote_required", "released"].includes(
        String(campaign.claimDisposition),
      ) ||
      !Array.isArray(campaign.openReactionWindowKinds) ||
      !campaign.openReactionWindowKinds.every((kind) =>
        ["rez", "trace", "prevention", "ambush"].includes(String(kind)),
      ) ||
      !Array.isArray(campaign.evidenceCodes) ||
      !campaign.evidenceCodes.every((code) => typeof code === "string") ||
      !Array.isArray(campaign.publicOutcomes)
    ) {
      return false;
    }
    return campaign.publicOutcomes.every((outcome) => {
      if (!outcome || typeof outcome !== "object" || Array.isArray(outcome))
        return false;
      const record = outcome as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(record, [
          "outcomeId",
          "eventId",
          "eventType",
          "stateVersionAfter",
          "kind",
          "milestoneId",
          "origin",
          "targetServerId",
          "targetCardInstanceId",
          "evidenceCode",
        ]) &&
        ["outcomeId", "eventType", "milestoneId", "evidenceCode"].every(
          (field) => typeof record[field] === "string",
        ) &&
        isMatchEventId(record.eventId) &&
        typeof record.stateVersionAfter === "number" &&
        Number.isFinite(record.stateVersionAfter) &&
        [
          "run_declared",
          "run_completed",
          "rez_window_opened",
          "rez_window_resolved",
          "corp_rez",
          "trace_started",
          "trace_resolved",
          "prevention_window_opened",
          "prevention_window_resolved",
          "ambush_triggered",
          "ambush_resolved",
          "access_resolved",
          "card_trashed",
          "remote_compromised",
        ].includes(String(record.kind)) &&
        ["public_event", "visible_state_derivation"].includes(
          String(record.origin),
        ) &&
        ["targetServerId", "targetCardInstanceId"].every(
          (field) =>
            record[field] === undefined || typeof record[field] === "string",
        )
      );
    });
  });
}

function isAiTurnPlanningShadowComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "liveActionId",
      "shadowActionId",
      "shadowRootPlanInstanceId",
      "boundedBaselineActionId",
      "agreement",
      "comparisonClass",
      "twoStepChangedHead",
    ]) &&
    typeof candidate.liveActionId === "string" &&
    [
      "shadowActionId",
      "shadowRootPlanInstanceId",
      "boundedBaselineActionId",
    ].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    typeof candidate.agreement === "boolean" &&
    [
      "agreement",
      "two_step_changes_head",
      "different_current_head",
      "no_shadow_line",
    ].includes(String(candidate.comparisonClass)) &&
    typeof candidate.twoStepChangedHead === "boolean"
  );
}

function isAiTurnPlanningCoverage(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "status",
      "coveragePercent",
      "legalActionCount",
      "productiveActionCount",
      "explicitlyNonproductiveActionCount",
      "assessmentUnknownActionCount",
      "engineWindowActionCount",
      "missingActionCount",
      "conflictingActionCount",
      "issueCodes",
      "missingActionIds",
      "conflictingActionIds",
      "progressRoots",
    ]) &&
    (candidate.status === "pass" || candidate.status === "fail") &&
    [
      "coveragePercent",
      "legalActionCount",
      "productiveActionCount",
      "explicitlyNonproductiveActionCount",
      "assessmentUnknownActionCount",
      "engineWindowActionCount",
      "missingActionCount",
      "conflictingActionCount",
    ].every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    Array.isArray(candidate.issueCodes) &&
    candidate.issueCodes.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.missingActionIds) &&
    candidate.missingActionIds.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.conflictingActionIds) &&
    candidate.conflictingActionIds.every(
      (entry) => typeof entry === "string",
    ) &&
    (candidate.progressRoots === undefined ||
      (Array.isArray(candidate.progressRoots) &&
        candidate.progressRoots.every(isAiTurnPlanningProgressRoot)))
  );
}

function isAiTurnPlanningProgressRoot(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "moduleId",
      "planInstanceId",
      "blocked",
      "blockerCode",
      "needId",
      "witnessKind",
      "providerInstanceId",
      "providerActionId",
      "waitingConditionCode",
      "deadline",
      "reasonCode",
      "needBefore",
      "needAfter",
      "parentProgress",
    ]) &&
    ["corp.score_agenda", "corp.establish_scoring_remote"].includes(
      String(candidate.moduleId),
    ) &&
    typeof candidate.planInstanceId === "string" &&
    typeof candidate.blocked === "boolean" &&
    [
      "blockerCode",
      "needId",
      "providerInstanceId",
      "providerActionId",
      "waitingConditionCode",
      "deadline",
      "reasonCode",
    ].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    (candidate.witnessKind === undefined ||
      [
        "self_head",
        "support_head",
        "waiting_condition",
        "replan",
        "retarget",
        "abandon",
      ].includes(String(candidate.witnessKind))) &&
    ["needBefore", "needAfter"].every(
      (field) =>
        candidate[field] === undefined ||
        (typeof candidate[field] === "number" &&
          Number.isFinite(candidate[field])),
    ) &&
    (candidate.parentProgress === undefined ||
      typeof candidate.parentProgress === "boolean")
  );
}

function isAiTurnPlanningSearch(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const fields = [
    "headCount",
    "lineCount",
    "expandedNodeCount",
    "protectedPartitionCount",
    "conservativeBaselineCount",
    "maximumDepth",
    "maximumExpandedNodes",
    "maximumBranchesPerPartition",
    "maximumParetoLinesPerPartition",
    "selectedLineScalarValue",
    "selectedLineStepCount",
  ];
  return (
    hasOnlyAiPlanFirstFields(candidate, fields) &&
    fields.every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    )
  );
}

function isAiTurnPlanningConsideredLines(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const line = entry as Record<string, unknown>;
    return (
      hasOnlyAiPlanFirstFields(line, [
        "lineId",
        "firstActionId",
        "rootPlanInstanceId",
        "stepCount",
        "scalarValue",
        "upperBoundValue",
        "partitionKey",
        "priorityClass",
        "stopReason",
        "violatedObligationCount",
        "steps",
        "projectedEndState",
        "evaluationValues",
        "evidenceCodes",
      ]) &&
      ["lineId", "firstActionId", "rootPlanInstanceId"].every(
        (field) => typeof line[field] === "string",
      ) &&
      ["stepCount", "scalarValue", "violatedObligationCount"].every(
        (field) =>
          typeof line[field] === "number" && Number.isFinite(line[field]),
      ) &&
      (line.upperBoundValue === undefined ||
        (typeof line.upperBoundValue === "number" &&
          Number.isFinite(line.upperBoundValue))) &&
      (line.partitionKey === undefined ||
        typeof line.partitionKey === "string") &&
      (line.priorityClass === undefined ||
        typeof line.priorityClass === "string") &&
      Array.isArray(line.steps) &&
      line.steps.every((entry) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry))
          return false;
        const step = entry as Record<string, unknown>;
        return (
          hasOnlyAiPlanFirstFields(step, [
            "candidateId",
            "semanticActionType",
            "rootPlanInstanceId",
            "nextMilestoneId",
            "currentActionId",
            "actionId",
          ]) &&
          [
            "candidateId",
            "semanticActionType",
            "rootPlanInstanceId",
            "nextMilestoneId",
          ].every((field) => typeof step[field] === "string") &&
          (step.currentActionId === undefined ||
            typeof step.currentActionId === "string") &&
          (step.actionId === undefined || typeof step.actionId === "string")
        );
      }) &&
      (line.projectedEndState === undefined ||
        isAiTurnPlanningProjectedEndState(line.projectedEndState)) &&
      Boolean(
        line.evaluationValues &&
        typeof line.evaluationValues === "object" &&
        !Array.isArray(line.evaluationValues) &&
        Object.values(line.evaluationValues).every(
          (entry) => typeof entry === "number" && Number.isFinite(entry),
        ),
      ) &&
      Array.isArray(line.evidenceCodes) &&
      line.evidenceCodes.every((entry) => typeof entry === "string") &&
      [
        "projected_game_end",
        "projected_turn_end",
        "observation_boundary",
        "projection_not_supported",
        "projected_plan_discovery_required",
        "bounded_search_horizon",
      ].includes(String(line.stopReason))
    );
  });
}

function isAiTurnPlanningProjectedEndState(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const numericFields = [
    "creditMinimum",
    "creditMaximum",
    "unrestrictedActionMinimum",
    "unrestrictedActionMaximum",
    "handMinimum",
    "handMaximum",
  ];
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      ...numericFields,
      "pendingBoundaryKind",
    ]) &&
    numericFields.every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    (candidate.pendingBoundaryKind === undefined ||
      typeof candidate.pendingBoundaryKind === "string")
  );
}

function isAiTurnPlanningPruneEvent(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "candidateId",
      "reasonCode",
      "partitionKey",
      "prefixLineId",
    ]) &&
    typeof candidate.candidateId === "string" &&
    typeof candidate.reasonCode === "string" &&
    (candidate.partitionKey === undefined ||
      typeof candidate.partitionKey === "string") &&
    (candidate.prefixLineId === undefined ||
      typeof candidate.prefixLineId === "string")
  );
}

function isAiTurnPlanningDebugCommitment(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const cursor = candidate.cursor;
  const phaseEntry = candidate.phaseEntry;
  const rematerialization = candidate.rematerialization;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "commitmentId",
      "status",
      "cursor",
      "phaseEntry",
      "rematerialization",
      "observationClass",
      "replanReason",
      "continuation",
    ]) &&
    typeof candidate.commitmentId === "string" &&
    [
      "prospective",
      "active",
      "awaiting_observation",
      "completed",
      "replanned",
      "invalidated",
    ].includes(String(candidate.status)) &&
    Boolean(cursor && typeof cursor === "object" && !Array.isArray(cursor)) &&
    hasOnlyAiPlanFirstFields(cursor as Record<string, unknown>, [
      "phaseIndex",
      "nodeIndex",
      "phaseId",
      "nodeId",
    ]) &&
    ["phaseIndex", "nodeIndex"].every(
      (field) =>
        typeof (cursor as Record<string, unknown>)[field] === "number" &&
        Number.isSafeInteger(
          (cursor as Record<string, unknown>)[field] as number,
        ) &&
        Number((cursor as Record<string, unknown>)[field]) >= 0,
    ) &&
    ["phaseId", "nodeId"].every(
      (field) => typeof (cursor as Record<string, unknown>)[field] === "string",
    ) &&
    Boolean(
      phaseEntry &&
      typeof phaseEntry === "object" &&
      !Array.isArray(phaseEntry),
    ) &&
    hasOnlyAiPlanFirstFields(phaseEntry as Record<string, unknown>, [
      "phaseId",
      "status",
      "reasonCode",
    ]) &&
    typeof (phaseEntry as Record<string, unknown>).phaseId === "string" &&
    ["projection_only", "validated", "pending", "invalid"].includes(
      String((phaseEntry as Record<string, unknown>).status),
    ) &&
    typeof (phaseEntry as Record<string, unknown>).reasonCode === "string" &&
    Boolean(
      rematerialization &&
      typeof rematerialization === "object" &&
      !Array.isArray(rematerialization),
    ) &&
    hasOnlyAiPlanFirstFields(rematerialization as Record<string, unknown>, [
      "status",
      "actionId",
      "leaseId",
      "reasonCode",
    ]) &&
    ["not_attempted", "executable", "replan_required"].includes(
      String((rematerialization as Record<string, unknown>).status),
    ) &&
    ["actionId", "leaseId", "reasonCode"].every(
      (field) =>
        (rematerialization as Record<string, unknown>)[field] === undefined ||
        typeof (rematerialization as Record<string, unknown>)[field] ===
          "string",
    ) &&
    (candidate.observationClass === undefined ||
      [
        "expected_progress",
        "expected_phase_transition",
        "expected_no_material_change",
        "plan_internal_continuation_boundary",
        "scheduled_information_boundary",
        "material_cost_or_target_drift",
        "material_outcome_deviation",
        "urgent_interrupt",
        "phase_milestone_reached",
        "runtime_restarted",
        "commitment_invalidated",
      ].includes(String(candidate.observationClass))) &&
    (candidate.replanReason === undefined ||
      [
        "runtime_restarted",
        "rules_context_changed",
        "turn_changed",
        "state_identity_stale",
        "current_step_not_legal",
        "current_step_ambiguous",
        "material_cost_drift",
        "material_target_drift",
        "material_choice_drift",
        "material_outcome_deviation",
        "scheduled_information_boundary",
        "route_completed",
        "route_unavailable",
        "urgent_interrupt",
        "higher_priority_plan_available",
        "phase_entry_invalid",
        "hard_plan_commitment_invalid",
        "campaign_requote_invalid",
        "commitment_contract_invalid",
      ].includes(String(candidate.replanReason))) &&
    (candidate.continuation === undefined ||
      isAiTurnPlanningDebugContinuation(candidate.continuation))
  );
}

function isAiTurnPlanningDebugContinuation(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "status",
      "previousCommitmentId",
      "previousOwnerRootPlanInstanceId",
      "intendedNextMilestoneId",
      "boundaryKind",
      "nextCommitmentId",
      "takeoverRootPlanInstanceId",
      "evidenceCodes",
    ]) &&
    ["retained", "preempted", "released"].includes(String(candidate.status)) &&
    [
      "previousCommitmentId",
      "previousOwnerRootPlanInstanceId",
      "intendedNextMilestoneId",
    ].every((field) => typeof candidate[field] === "string") &&
    [
      "plan_internal_continuation",
      "route_completed",
      "route_unavailable",
      "higher_priority_plan_available",
      "urgent_interrupt",
    ].includes(String(candidate.boundaryKind)) &&
    ["nextCommitmentId", "takeoverRootPlanInstanceId"].every(
      (field) =>
        candidate[field] === undefined || typeof candidate[field] === "string",
    ) &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiTurnPlanningDefenseComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "selectedLineId",
      "lines",
      "rejected",
    ]) &&
    (candidate.selectedLineId === undefined ||
      typeof candidate.selectedLineId === "string") &&
    Array.isArray(candidate.lines) &&
    candidate.lines.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const line = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(line, [
          "lineId",
          "targetServerId",
          "disposition",
          "actionCount",
          "fundingGapBefore",
          "fundingGapAfter",
          "rezReadyAfterLine",
          "bluffValue",
          "defenseValue",
          "economyValue",
          "totalValue",
        ]) &&
        typeof line.lineId === "string" &&
        typeof line.targetServerId === "string" &&
        [
          "install_rez_ready",
          "fund_then_install",
          "stage_for_later_rez",
          "bounded_bluff",
          "draw_for_ice",
        ].includes(String(line.disposition)) &&
        typeof line.rezReadyAfterLine === "boolean" &&
        [
          "actionCount",
          "fundingGapBefore",
          "fundingGapAfter",
          "bluffValue",
          "defenseValue",
          "economyValue",
          "totalValue",
        ].every(
          (field) =>
            typeof line[field] === "number" && Number.isFinite(line[field]),
        )
      );
    }) &&
    Array.isArray(candidate.rejected) &&
    candidate.rejected.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const rejected = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(rejected, [
          "defenseId",
          "actionId",
          "reasonCode",
        ]) &&
        typeof rejected.defenseId === "string" &&
        (rejected.actionId === undefined ||
          typeof rejected.actionId === "string") &&
        typeof rejected.reasonCode === "string"
      );
    })
  );
}

function isAiTurnPlanningAgendaComparison(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "opportunityKey",
      "selectedFamily",
      "selectionReason",
      "randomizationEligible",
      "lines",
    ]) &&
    typeof candidate.opportunityKey === "string" &&
    (candidate.selectedFamily === undefined ||
      [
        "safekeeping",
        "pure_rush",
        "combined_rush",
        "score_continuation",
        "safe_setup",
        "fund_setup",
      ].includes(String(candidate.selectedFamily))) &&
    typeof candidate.selectionReason === "string" &&
    typeof candidate.randomizationEligible === "boolean" &&
    Array.isArray(candidate.lines) &&
    candidate.lines.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const line = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(line, [
          "lineId",
          "family",
          "actionCount",
          "agendaProgress",
          "defense",
          "economy",
          "risk",
          "worstCaseFloor",
          "expectedValue",
          "windowRisk",
        ]) &&
        typeof line.lineId === "string" &&
        [
          "safekeeping",
          "pure_rush",
          "combined_rush",
          "score_continuation",
          "safe_setup",
          "fund_setup",
        ].includes(String(line.family)) &&
        [
          "actionCount",
          "agendaProgress",
          "defense",
          "economy",
          "risk",
          "worstCaseFloor",
          "expectedValue",
        ].every(
          (field) =>
            typeof line[field] === "number" && Number.isFinite(line[field]),
        ) &&
        (line.windowRisk === undefined ||
          isAiAgendaWindowRiskDebug(line.windowRisk))
      );
    })
  );
}

function isAiAgendaWindowRiskDebug(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const risk = value as Record<string, unknown>;
  if (
    !hasOnlyAiPlanFirstFields(risk, [
      "knowledge",
      "stateVersion",
      "horizon",
      "maximumAccessiblePoints",
      "conditionalPointExposure",
      "terminalAccessPossible",
      "runnerClicks",
      "runnerCredits",
      "reservedScoreCredits",
      "jointRezCredits",
      "servers",
      "uncertainties",
      "reason",
    ]) ||
    !Number.isSafeInteger(risk.stateVersion) ||
    Number(risk.stateVersion) < 0
  )
    return false;
  if (risk.knowledge === "unknown") return typeof risk.reason === "string";
  return (
    risk.knowledge === "known" &&
    risk.horizon === "next_runner_turn" &&
    [
      "maximumAccessiblePoints",
      "conditionalPointExposure",
      "runnerClicks",
      "runnerCredits",
      "reservedScoreCredits",
      "jointRezCredits",
    ].every(
      (field) =>
        typeof risk[field] === "number" &&
        Number.isFinite(risk[field]) &&
        Number(risk[field]) >= 0,
    ) &&
    typeof risk.terminalAccessPossible === "boolean" &&
    Array.isArray(risk.uncertainties) &&
    risk.uncertainties.every((item) => typeof item === "string") &&
    Array.isArray(risk.servers) &&
    risk.servers.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const server = entry as Record<string, unknown>;
      if (
        !hasOnlyAiPlanFirstFields(server, [
          "serverId",
          "accessProbability",
          "conditionalExpectedPoints",
          "maximumPoints",
        ]) ||
        typeof server.serverId !== "string" ||
        !["conditionalExpectedPoints", "maximumPoints"].every(
          (field) =>
            typeof server[field] === "number" &&
            Number.isFinite(server[field]) &&
            Number(server[field]) >= 0,
        )
      )
        return false;
      if (
        !server.accessProbability ||
        typeof server.accessProbability !== "object" ||
        Array.isArray(server.accessProbability)
      )
        return false;
      const probability = server.accessProbability as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(probability, ["numerator", "denominator"]) &&
        Number.isSafeInteger(probability.numerator) &&
        Number.isSafeInteger(probability.denominator) &&
        Number(probability.numerator) >= 0 &&
        Number(probability.denominator) > 0 &&
        Number(probability.numerator) <= Number(probability.denominator)
      );
    })
  );
}

function isAiTurnPlanningDebugHead(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "candidateId",
      "moduleId",
      "rootPlanInstanceId",
      "executorPlanInstanceId",
      "actionId",
      "semanticActionType",
      "invocationKey",
      "witnessValid",
      "selectedInLine",
      "rootEligible",
      "dependencyCandidateIds",
      "assessment",
      "scoreWindow",
      "ownsCurrentTurnScoreBudget",
      "currentObservationQuote",
    ]) &&
    [
      "candidateId",
      "moduleId",
      "rootPlanInstanceId",
      "actionId",
      "semanticActionType",
      "invocationKey",
    ].every((field) => typeof candidate[field] === "string") &&
    (candidate.executorPlanInstanceId === undefined ||
      typeof candidate.executorPlanInstanceId === "string") &&
    (candidate.scoreWindow === undefined ||
      candidate.scoreWindow === "same_turn_closeout" ||
      candidate.scoreWindow === "after_runner_response") &&
    (candidate.ownsCurrentTurnScoreBudget === undefined ||
      candidate.ownsCurrentTurnScoreBudget === true) &&
    (candidate.currentObservationQuote === undefined ||
      candidate.currentObservationQuote === true) &&
    typeof candidate.witnessValid === "boolean" &&
    (candidate.selectedInLine === undefined ||
      typeof candidate.selectedInLine === "boolean") &&
    (candidate.rootEligible === undefined ||
      typeof candidate.rootEligible === "boolean") &&
    (candidate.dependencyCandidateIds === undefined ||
      (Array.isArray(candidate.dependencyCandidateIds) &&
        candidate.dependencyCandidateIds.every(
          (entry) => typeof entry === "string",
        ))) &&
    (candidate.assessment === undefined ||
      isAiTurnPlanningHeadAssessment(candidate.assessment))
  );
}

function isAiTurnPlanningHeadAssessment(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "requestedPriorityClass",
      "effectivePriorityClass",
      "readiness",
      "intentFit",
      "withinClassValue",
      "stepValue",
      "resourceGaps",
      "blockers",
      "evidenceCodes",
    ]) &&
    [
      "requestedPriorityClass",
      "effectivePriorityClass",
      "readiness",
      "intentFit",
    ].every((field) => typeof candidate[field] === "string") &&
    ["withinClassValue", "stepValue"].every(
      (field) =>
        typeof candidate[field] === "number" &&
        Number.isFinite(candidate[field]),
    ) &&
    Array.isArray(candidate.resourceGaps) &&
    candidate.resourceGaps.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const gap = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(gap, [
          "needId",
          "capability",
          "minimum",
          "available",
          "deadline",
          "requirement",
        ]) &&
        (gap.requirement === undefined || gap.requirement === "optional") &&
        ["needId", "capability", "deadline"].every(
          (field) => typeof gap[field] === "string",
        ) &&
        ["minimum", "available"].every(
          (field) =>
            typeof gap[field] === "number" && Number.isFinite(gap[field]),
        )
      );
    }) &&
    Array.isArray(candidate.blockers) &&
    candidate.blockers.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const blocker = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(blocker, ["code", "owner", "removable"]) &&
        typeof blocker.code === "string" &&
        typeof blocker.owner === "string" &&
        typeof blocker.removable === "boolean"
      );
    }) &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiTurnPlanningDebugLine(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const cursor = candidate.cursor;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "lineId",
      "stopReason",
      "projectedFrameKey",
      "cursor",
      "phases",
      "scoreDevelopment",
    ]) &&
    typeof candidate.lineId === "string" &&
    [
      "projected_game_end",
      "projected_turn_end",
      "observation_boundary",
      "projection_not_supported",
      "projected_plan_discovery_required",
      "bounded_search_horizon",
    ].includes(String(candidate.stopReason)) &&
    typeof candidate.projectedFrameKey === "string" &&
    Boolean(cursor && typeof cursor === "object" && !Array.isArray(cursor)) &&
    typeof (cursor as Record<string, unknown>).phaseIndex === "number" &&
    Number.isSafeInteger((cursor as Record<string, unknown>).phaseIndex) &&
    Number((cursor as Record<string, unknown>).phaseIndex) >= 0 &&
    typeof (cursor as Record<string, unknown>).nodeIndex === "number" &&
    Number.isSafeInteger((cursor as Record<string, unknown>).nodeIndex) &&
    Number((cursor as Record<string, unknown>).nodeIndex) >= 0 &&
    (candidate.scoreDevelopment === undefined ||
      (isCorpScoreDevelopmentQuote(candidate.scoreDevelopment) &&
        candidate.scoreDevelopment.complete)) &&
    Array.isArray(candidate.phases) &&
    candidate.phases.every(isAiTurnPlanningDebugPhase)
  );
}

function isAiTurnPlanningDebugPhase(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "phaseId",
      "rootPlanInstanceId",
      "rootModuleId",
      "rootProvenance",
      "entryFrameKey",
      "completionCode",
      "transitionKind",
      "supportBindings",
      "nodes",
    ]) &&
    [
      "phaseId",
      "rootPlanInstanceId",
      "rootModuleId",
      "entryFrameKey",
      "completionCode",
      "transitionKind",
    ].every((field) => typeof candidate[field] === "string") &&
    ["resident", "admitted_child", "admitted_support"].includes(
      String(candidate.rootProvenance),
    ) &&
    Array.isArray(candidate.supportBindings) &&
    candidate.supportBindings.every((entry) =>
      recordHasExactStringFields(entry, [
        "planInstanceId",
        "parentNeedId",
        "assignmentId",
      ]),
    ) &&
    Array.isArray(candidate.nodes) &&
    candidate.nodes.every((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return false;
      const node = entry as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(node, [
          "nodeId",
          "semanticActionType",
          "boundaryAfter",
        ]) &&
        typeof node.nodeId === "string" &&
        typeof node.semanticActionType === "string" &&
        (node.boundaryAfter === undefined ||
          typeof node.boundaryAfter === "string")
      );
    })
  );
}

function isAiTurnPlanningDebugBoundary(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "kind",
      "residualTurnValueBasis",
      "optionalityUnit",
      "optionalityMinimum",
      "optionalityMaximum",
    ]) &&
    [
      "private_observation",
      "public_random_outcome",
      "opponent_response_window",
      "engine_continuation",
      "projection_not_supported",
      "projected_plan_discovery_required",
    ].includes(String(candidate.kind)) &&
    [
      "remaining_capacity",
      "open_need_hit_distribution",
      "hand_quality_distribution",
      "public_outcome_distribution",
    ].includes(String(candidate.residualTurnValueBasis)) &&
    [
      "usable_actions",
      "need_hit_probability",
      "hand_quality_band",
      "public_outcome_band",
    ].includes(String(candidate.optionalityUnit)) &&
    typeof candidate.optionalityMinimum === "number" &&
    Number.isFinite(candidate.optionalityMinimum) &&
    typeof candidate.optionalityMaximum === "number" &&
    Number.isFinite(candidate.optionalityMaximum)
  );
}

function recordHasExactStringFields(
  value: unknown,
  fields: readonly string[],
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, fields) &&
    fields.every((field) => typeof candidate[field] === "string")
  );
}

function isAiPlanFirstPlanInstance(
  value: unknown,
): value is AiPlanFirstDebugPlanInstance {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "instanceId",
      "dedupeKey",
      "moduleId",
      "moduleVersion",
      "viability",
      "portfolioRole",
      "executionState",
      "persistencePolicy",
      "phase",
      "milestone",
      "target",
      "parentInstanceId",
      "parentNeedId",
      "openNeedIds",
      "blockers",
      "evidenceCodes",
    ]) &&
    [
      "instanceId",
      "dedupeKey",
      "moduleId",
      "moduleVersion",
      "viability",
      "portfolioRole",
      "executionState",
      "persistencePolicy",
      "phase",
      "milestone",
    ].every((field) => typeof candidate[field] === "string") &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target)) &&
    (candidate.parentInstanceId === undefined ||
      typeof candidate.parentInstanceId === "string") &&
    (candidate.parentNeedId === undefined ||
      typeof candidate.parentNeedId === "string") &&
    Array.isArray(candidate.openNeedIds) &&
    candidate.openNeedIds.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.blockers) &&
    candidate.blockers.every((entry) => typeof entry === "string") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstPriority(
  value: unknown,
): value is AiPlanFirstDebugPriority {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const priorityClasses = new Set(["P1", "P2", "P3", "P4", "P5", "P6"]);
  const p6Contracts = new Set([
    "temporary_bounded_liquidity_transition",
    "turn_completion",
    "bounded_plan_contract",
  ]);
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "requestedClass",
      "effectiveClass",
      "reasonCode",
      "horizon",
      "readiness",
      "intentFit",
      "validationReasonCodes",
      "delegatedFromPlanInstanceId",
      "parentNeedId",
      "witness",
      "p6Contract",
    ]) &&
    typeof candidate.requestedClass === "string" &&
    priorityClasses.has(candidate.requestedClass) &&
    typeof candidate.effectiveClass === "string" &&
    priorityClasses.has(candidate.effectiveClass) &&
    typeof candidate.reasonCode === "string" &&
    typeof candidate.horizon === "string" &&
    typeof candidate.readiness === "string" &&
    (candidate.intentFit === "aligned" ||
      candidate.intentFit === "tactical_override" ||
      candidate.intentFit === "none") &&
    Array.isArray(candidate.validationReasonCodes) &&
    candidate.validationReasonCodes.every(
      (entry) => typeof entry === "string",
    ) &&
    (candidate.delegatedFromPlanInstanceId === undefined ||
      typeof candidate.delegatedFromPlanInstanceId === "string") &&
    (candidate.parentNeedId === undefined ||
      typeof candidate.parentNeedId === "string") &&
    (candidate.witness === undefined ||
      isAiPlanFirstWitness(candidate.witness)) &&
    (candidate.effectiveClass === "P6"
      ? typeof candidate.p6Contract === "string" &&
        p6Contracts.has(candidate.p6Contract)
      : candidate.p6Contract === undefined)
  );
}

function isAiPlanFirstRoute(value: unknown): value is AiPlanFirstDebugRoute {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "planInstanceId",
      "stepId",
      "capabilityId",
      "purpose",
      "actionId",
      "actionType",
      "semanticActionType",
      "stateVersion",
      "target",
      "continuation",
    ]) &&
    [
      "planInstanceId",
      "stepId",
      "capabilityId",
      "purpose",
      "actionId",
      "actionType",
      "semanticActionType",
    ].every((field) => typeof candidate[field] === "string") &&
    typeof candidate.stateVersion === "number" &&
    Number.isFinite(candidate.stateVersion) &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target)) &&
    (candidate.continuation === undefined ||
      isAiPlanFirstContinuation(candidate.continuation))
  );
}

function isAiPlanFirstStrategicContext(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "authority",
      "primaryStrategyId",
      "phase",
      "intentFit",
      "signals",
    ]) &&
    candidate.authority === "diagnostic_only" &&
    (candidate.primaryStrategyId === undefined ||
      typeof candidate.primaryStrategyId === "string") &&
    (candidate.phase === undefined || typeof candidate.phase === "string") &&
    (candidate.intentFit === undefined ||
      candidate.intentFit === "aligned" ||
      candidate.intentFit === "tactical_override" ||
      candidate.intentFit === "none") &&
    Array.isArray(candidate.signals) &&
    candidate.signals.every((signal) => {
      if (!signal || typeof signal !== "object" || Array.isArray(signal)) {
        return false;
      }
      const entry = signal as Record<string, unknown>;
      return (
        hasOnlyAiPlanFirstFields(entry, [
          "signalId",
          "kind",
          "scope",
          "planModuleId",
          "planDedupeKey",
          "evidenceCode",
          "guarantee",
          "target",
        ]) &&
        typeof entry.signalId === "string" &&
        (entry.kind === "goal" || entry.kind === "threat") &&
        (entry.scope === "strategic" || entry.scope === "tactical") &&
        typeof entry.planModuleId === "string" &&
        typeof entry.planDedupeKey === "string" &&
        typeof entry.evidenceCode === "string" &&
        typeof entry.guarantee === "string" &&
        (entry.target === undefined || isAiPlanFirstTarget(entry.target))
      );
    })
  );
}

function isAiPlanFirstQuoteEvidence(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["status", "evidenceCodes"]) &&
    (candidate.status === "certified" ||
      candidate.status === "unknown" ||
      candidate.status === "not_reported") &&
    Array.isArray(candidate.evidenceCodes) &&
    candidate.evidenceCodes.every((entry) => typeof entry === "string")
  );
}

function isAiPlanFirstDisposition(
  value: unknown,
): value is AiPlanFirstDebugDisposition {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "actionId",
      "disposition",
      "ownerModuleId",
      "evidenceCode",
    ]) &&
    typeof candidate.actionId === "string" &&
    (candidate.disposition === "explicitly_nonproductive" ||
      candidate.disposition === "assessment_unknown") &&
    typeof candidate.ownerModuleId === "string" &&
    typeof candidate.evidenceCode === "string"
  );
}

function isAiPlanFirstEngineWindowAction(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "actionId",
      "actionType",
      "reasonCode",
    ]) &&
    typeof candidate.actionId === "string" &&
    typeof candidate.actionType === "string" &&
    typeof candidate.reasonCode === "string"
  );
}

function isAiPlanFirstTarget(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, ["kind", "id", "label"]) &&
    typeof candidate.kind === "string" &&
    typeof candidate.id === "string" &&
    (candidate.label === undefined || typeof candidate.label === "string")
  );
}

function isAiPlanFirstWitness(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "kind",
      "evidenceCode",
      "guarantee",
      "target",
    ]) &&
    typeof candidate.kind === "string" &&
    typeof candidate.evidenceCode === "string" &&
    typeof candidate.guarantee === "string" &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target))
  );
}

function isAiPlanFirstContinuation(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    hasOnlyAiPlanFirstFields(candidate, [
      "continuationId",
      "trigger",
      "nextCapabilityId",
      "purpose",
      "target",
    ]) &&
    typeof candidate.continuationId === "string" &&
    typeof candidate.trigger === "string" &&
    typeof candidate.nextCapabilityId === "string" &&
    typeof candidate.purpose === "string" &&
    (candidate.target === undefined || isAiPlanFirstTarget(candidate.target))
  );
}

function hasOnlyAiPlanFirstFields(
  value: Record<string, unknown>,
  allowedFields: readonly string[],
): boolean {
  const allowed = new Set(allowedFields);
  return Object.keys(value).every((field) => allowed.has(field));
}

function sanitizeAiDecisionChainDebug(
  value: unknown,
): AiDecisionChainDebug | undefined {
  const sanitized = sanitizeAiDecisionDebugJson(value);
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return undefined;
  }
  const candidate = sanitized as Record<string, unknown>;
  if (
    candidate.schemaVersion !== AI_DECISION_CHAIN_DEBUG_SCHEMA_VERSION ||
    typeof candidate.legalActionCount !== "number" ||
    !Array.isArray(candidate.legalActionIds) ||
    !Array.isArray(candidate.exclusions) ||
    !Array.isArray(candidate.priorityCandidates) ||
    !candidate.initialSelection ||
    typeof candidate.initialSelection !== "object" ||
    !Array.isArray(candidate.adjustments) ||
    !candidate.finalSelection ||
    typeof candidate.finalSelection !== "object"
  ) {
    return undefined;
  }
  return sanitized as AiDecisionChainDebug;
}

function sanitizeAiDecisionDebugStringArray(
  value: unknown,
  limit = 16,
): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .slice(0, limit)
    .map((entry) => sanitizeAiDecisionDebugString(entry))
    .filter((entry): entry is string => entry !== undefined);
}

function sanitizeAiDecisionDebugString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return AI_DECISION_DEBUG_FORBIDDEN_VALUE_PATTERN.test(value)
    ? "[redacted-debug-value]"
    : value;
}

type AiDecisionBase = {
  reasonCode: string;
  explanation: string;
  consideredActionIds: string[];
  fallbackUsed: boolean;
  confidence?: number;
  evidence?: string[];
  decisionDebug?: AiDecisionDebug;
  timeoutUsed?: boolean;
  profileId?: string;
  difficulty?: AiDifficulty;
  reason?: string;
};

export type AiDecision = AiDecisionBase &
  (
    | {
        selectionKind?: "direct";
        actionId: string;
        selectedChoices?: PlayerAction["selectedChoices"];
        engineCommand?: never;
      }
    | {
        selectionKind: "engine_randomized_ice_install_selection";
        engineCommand: EngineRandomizedIceInstallSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
    | {
        selectionKind: "engine_randomized_turn_plan_selection";
        engineCommand: EngineRandomizedTurnPlanSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
    | {
        selectionKind: "engine_randomized_trace_bid_selection";
        engineCommand: EngineRandomizedTraceBidSelectionCommand;
        actionId?: never;
        selectedChoices?: never;
      }
  );
export {
  NETGRID_PRODUCT_VERSION,
  isServerBuildInfo,
  type ServerBuildInfo,
} from "./product-version";
export type { CorpScoreRecoveryQuote } from "./corp-score-recovery-quote";
export {
  isDamageRandomSource,
  isSubroutineProvenance,
  type DamageRandomSource,
} from "./damage-random-source";

export type {
  CorpMaintenancePreparationQuote,
  CorpMaintenancePreparationFrame,
  CorpMaintenanceReceiverFunction,
} from "./maintenance-preparation-quote";
export type {
  RunnerPrepaidRunQuote,
  RunnerPrepaidRunRoute,
} from "./runner-prepaid-run-quote";
export type { MaintenanceIncomeRepairQuote } from "./maintenance-income-repair-quote";
export type {
  CorpIceMaintenanceRepairQuote,
  CorpRepairedActiveIceFact,
} from "./corp-ice-maintenance-repair-quote";
export {
  maintenanceEntryRigBasis,
  maintenanceEntryIdentityBasis,
  type MaintenanceEntryFacts,
  type MaintenanceEntryRigCard,
  type MaintenanceEntryBreaker,
} from "./maintenance-entry-facts";
export type { CorpPostPassIceMoveQuote } from "./post-pass-ice-move-quote";
export type {
  VisiblePrintedSubroutineModeOutcomeQuote,
  CorpPrintedModeFollowupQuote,
  CorpPrintedModeFollowupRoute,
  CorpPrintedModeFollowupEncounter,
  CorpPrintedModeSourceState,
  VisiblePrintedTraceResponseFrontier,
  VisiblePrintedTraceResponse,
} from "./printed-subroutine-mode-quote";

export type { CorpIceReserveQuote } from "./corp-ice-reserve-quote";
export type {
  CorpRootToHqQuote,
  CorpRootAccessRemovalBudget,
} from "./corp-root-to-hq-quote";

export type { RunnerTrashPreventionQuote } from "./runner-trash-prevention-quote";
