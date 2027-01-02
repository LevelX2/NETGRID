export { runnerDirectInstallActionIdMatches } from "./game/turn/action-builders";
export { minimumCorpIceInstallCredits } from "./game/payment/central-ice-install-floor";
export { quoteCorpTermPayment } from "./game/corp/term-payment";
export { selectRunnerReserveInstallations } from "./game/view/runner-reserve-runs";
export { quoteRunnerDelayedInstallHardware } from "./game/view/runner-delayed-install-hardware-quote";
/**
 * Public entrypoint for @netgrid/engine.
 *
 * This facade intentionally contains no gameplay or runtime implementation.
 * Runtime internals live below game/ and engine-runtime-internal.
 */
export {
  visibleRunStartRedirects,
  type VisibleRunStartRedirect,
} from "./game/run/run-start-redirect-facts";
export { visibleClassicDeflectorOptions } from "./game/run/classic-deflector-facts";
export { settleCorpCreditGainDebt } from "./game/economy/credit-gain";
export { BAD_PUBLICITY_LOSS_THRESHOLD } from "./game/win-conditions";
export { quoteRunnerPublicityCloseout } from "./game/view/runner-publicity-closeout";
export { quoteRunnerTraceExit } from "./game/view/runner-trace-exit-quote";
export { quoteRunnerAccessAgendaImpact } from "./game/view/runner-access-agenda-impact-quote";
export { quoteRunnerInstalledAgendaScores } from "./game/view/runner-installed-agenda-score-quote";
export {
  quoteCorpAgendaInstallRisk,
  quoteCorpAgendaInstallRisks,
  quoteCorpAgendaInstallReviews,
} from "./game/view/corp-agenda-install-risk-quote";
export { quoteCorpScoreDevelopment } from "./game/view/corp-score-development-quote";
export { quoteCorpVirusRemovals } from "./game/view/corp-virus-removal-quote";
export {
  createCorpTurnForecast,
  type CorpTurnForecast,
  type CorpTurnStep,
  type CorpTurnOption,
} from "./game/view/corp-turn-forecast";
export { quoteCorpActionRisk } from "./game/view/corp-action-risk-projection";
export { quoteCorpTurnCompletion } from "./game/view/corp-turn-completion-quote";
export {
  withEngineFactFrame,
  withEngineFactFrameForState,
} from "./game/engine-fact-frame";
export { stateHashRulesContextFingerprint } from "./state-hash";
export { buildMatchPlayerOffer } from "./game/player-offer";
export { playerRuleQueries } from "./game/player-rule-queries";
export { quoteCorpRestrictedCreditRoute } from "./game/view/corp-restricted-credit-route-quote";
export { basicTagActionCosts } from "./game/turn/basic-tag-action-costs";
export { projectVisibleIceAfterPassiveRunnerInstall } from "./ability-engine/ice-strength-modifiers";
export { breakerStrengthAfterStrain } from "./ability-engine/effective-values";
export { projectVisibleConditionalStrengthForRig } from "./ability-engine/conditional-icebreaker-strength-projection";
export { icebreakerStrengthMeetsRequirement } from "./ability-engine/icebreaker-strength-requirement";
export { quoteAgendaDefinitionSelfStealCreditCost } from "./ability-engine/steal-cost-modifiers";
export { quoteAgendaPurgeArchivesProtection } from "./game/corp/scored-agenda/agenda-purge-archives-protection-quote";
export { toPublicEventForSide } from "./game/view/public-event-view";
export { projectRunnerDamageLosses } from "./game/damage/damage-losses";
export { isForcedGripRevealEffect, projectPrivateForcedGripReveals } from "./game/events/private-forced-grip-reveal";

export {
  getLegalActions,
  legalActionsFor,
  eventVisibilityForAction,
  isHiddenInfoBarrierEvent,
  checkWinConditions,
  quoteCorpRezCost,
  createGame,
  createGameAfterSetup,
  applyAction,
  applyMatchActionOffer,
  applyRandomizedIceInstallSelection,
  candidateFingerprint,
  quoteRandomizedIceInstallSelection,
  applyRandomizedTurnPlanSelection,
  quoteRandomizedTurnPlanSelection,
  turnPlanCandidateFingerprint,
  applyRandomizedTraceBidSelection,
  quoteRandomizedTraceBidSelection,
  traceBidCandidateFingerprint,
  applyGameAction,
  getPlayerView,
  playerViewFor,
  corpPunishRouteRequestFingerprint,
  quoteCorpPunishRoute,
  replayEvents,
  replayGameEvents,
  redactPublicEventForSide,
  hashGameState,
  hashState,
  validateGameState,
  validateGameStateForDebug,
  CARD_DEFINITIONS,
  CARD_DEFINITIONS_BY_ID,
  DEMO_DECKS,
  CURRENT_RULES_BASELINE,
} from "./game/engine-runtime";

export {
  traceBaseLinkCardImplementationQuotesForDefinition,
  type TraceBaseLinkCardImplementationQuote,
} from "./game/trace/base-link";

export {
  traceSuccessEffectCardImplementationQuotesForDefinition,
  type TraceSuccessEffectCardImplementationQuote,
} from "./game/trace/success-effect-quote";

export {
  isBlindTraceProfile,
  isTraceRulesProfile,
  normalizeTraceRulesProfile,
  traceComparisonIsSuccessful,
  traceCorpBaseStrength,
  traceRulesDefinition,
  traceRulesDefinitionForState,
  traceRulesDefinitionForTrace,
  type TraceRulesDefinition,
} from "./game/trace/trace-rules-profile";

export type { TraceRulesProfile } from "@netgrid/shared";

export { parseRunnerProgramInstallMemoryContinuation } from "./game/install/runner-program-install-memory";
export { cardImplementationForDefinitionId } from "./card-implementations/registry";

export { icebreakerAbilitiesForDefinition } from "./ability-engine/icebreaker-abilities";

export {
  CARD_IMPLEMENTATION_PRIMITIVE_CONTRACT_VERSION,
  createCurrentCardRegistryRulesContext,
} from "./card-registry-rules-context";

export {
  visibleBreakerEncounterQuote,
  visibleBreakerCoverageQuote,
  type VisibleBreakerCoverageQuote,
  type VisibleBreakerEncounterQuote,
} from "./game/view/visible-breaker-encounter-quote";
export { visibleProgramHostInstallVariants } from "./game/view/visible-program-host-install";
export { visibleFortPassProtection } from "./game/view/visible-fort-pass-protection";
export { visibleCorpOperationSurcharge } from "./game/payment/corp-operation-surcharge";
export { visibleCorpMandatoryDrawCount } from "./game/view/visible-corp-mandatory-draw-count";
export {
  visibleRunnerPreparationIncomePerClick,
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerInitialProgramInstallCredits,
} from "./game/view/visible-runner-preparation-income";

export type {
  ActionType,
  ChoiceRequest,
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CardType,
  CounterType,
  CorpServer,
  CorpPunishRouteQuoteRequest,
  CorpPunishRouteQuoteResult,
  CreateGameConfig,
  DeckDefinition,
  DeckPublicMetadata,
  DemoDeckId,
  DamageType,
  ApplyActionOptions,
  EngineError,
  EngineResult,
  EngineRandomizedIceInstallCandidate,
  EngineRandomizedIceInstallSelectionCommand,
  EngineRandomizedIceInstallSelectionQuote,
  EngineRandomizedIceInstallSelectionQuoteResult,
  EngineRandomizedIceInstallSelectionReceipt,
  EngineRandomizedIceInstallSelectionRequest,
  EngineRandomizedIceInstallSelectionResult,
  EventVisibilityClass,
  EventModificationCandidate,
  EventModificationWindow,
  EffectCommand,
  GameEvent,
  GameEndReason,
  GameState,
  ImminentEvent,
  LegalAction,
  PlayerAction,
  ReplayableEngineAction,
  PlayerController,
  PlayerView,
  PublicGameEvent,
  ReplacementCandidate,
  ReplacementWindow,
  ReplayResult,
  RulesBaseline,
  ServerId,
  SetupState,
  Side,
  StateHash,
  SpecialZoneKind,
  SpecialZoneState,
  SpecialZoneVisibility,
  ValidationResult,
  VisibleCard,
  Winner,
} from "./game/engine-runtime";

export {
  quoteAgendaDefinitionScorePoints,
  type AgendaDefinitionScoreQuote,
} from "./ability-engine/agenda-definition-score-quote";

export {
  quoteCentralCounterRunRequirements,
  quoteLastCentralCounterConversion,
  quoteConvertibleCentralCounterAmount,
  type CentralCounterConversionQuote,
} from "./game/view/visible-central-counter-conversion";

export { runnerVirusCounterEffectThreshold } from "./game/counters/runner-virus-counter-effect-threshold";
export { quoteCorpGlobalPurgeMandatoryGrossDraw } from "./game/counters/virus-purge-preservation";
export { activeFortVirusCounterCount } from "./mechanics/fort-virus-counter-effects";

export {
  visibleRunnerDrawTaxSourceCosts,
  runnerDrawTaxCreditsRequired,
  projectRunnerDrawTaxes,
} from "./mechanics/runner-draw-tax";
