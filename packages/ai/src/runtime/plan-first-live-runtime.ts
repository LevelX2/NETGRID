import { bindRunnerSparePartMemoryCoverage } from "../runner/rig-coverage/coverage-spare-part-memory";
import { isCorpIceReserveChoice } from "../corp/defense/ice-reserve";
import { scoreBluffVariation } from "../corp/score/score-bluff-variation";
import { runnerInstalledCardCostExclusion } from "../runner/economy/installed-card-cost-assessment";
import { corpPrintedDrawChoiceSignal } from "../corp/hand-management/printed-draw-choice";
import { isRunnerInstalledExposureChoice } from "../runner/expose-information/expose-installed-choice-plan";
import { resolveRunnerFundingDamageChoice } from "../runner/economy/self-damage-funding-continuation";
import { currentRunnerTagReduction } from "../actions/tag-effect-semantics";
import { isRunnerRunSpendDeclaration } from "../runner/run-window/run-window-spend-declaration";
import { resolvePlanBoundRunnerRunStartExposureReview } from "../runner/run-window/run-window-start-exposure";
import { isRunnerRunStartExposureChoice } from "../actions/runner-run-start-exposure-facts";
import {
  isPaidLocalAdvancementChoice,
  scorePaidAdvancementChoiceSignals,
} from "../corp/score/score-paid-advancement-choice";
import { scoreNormalAdvanceChoiceSignals } from "../corp/score/score-normal-advance-choice";
import { economyNormalAdvanceChoiceSignals } from "../corp/economy/economy-normal-advance-choice";
import { ambushNormalAdvanceChoiceSignals } from "../corp/ambush/ambush-normal-advance-choice";
import {
  resolvePlanBoundRunnerOptionalRunChoice,
  bindRunnerOptionalRunChoice,
} from "../runner/run-window/run-window-optional-choices";
import { isRemoteServerId } from "@netgrid/shared";
import { bindCurrentCorpHandArchiveSemantics } from "../actions/corp-hand-archive-facts";
import {
  hqUpgradeActivationSignals,
  hqUpgradeChoiceSignal,
  hqUpgradeSource,
} from "../corp/hand-management/hq-upgrade-install";
import {
  upgradeExchangeSearchSignals,
  upgradeExchangeChoiceSignal,
  upgradeExchangeSource,
} from "../corp/hand-management/upgrade-exchange";
import { corpHandArchivePreparationSignals } from "../corp/hand-management/hand-archive-preparation";
import { corpHqRetainPaymentSignal } from "../corp/hand-management/hq-retain-payment-choice";
import { isCorpHqRetainPaymentChoice } from "./corp-hq-retain-payment-facts";
import {
  corpHandArchiveChoiceSignal,
  corpHandArchiveFunctionSignals,
} from "../corp/hand-management/hand-archive-owner";
import { isMaintenancePreventionChoice } from "../runner/run-window/maintenance-prevention-choice";
import { runnerBankRunFundingContinuation } from "../run-analysis/runner-bank-run-funding-continuation";
import {
  candidateTargetIds,
  exactBasicLiquidCreditCandidate,
} from "../actions/action-candidate-facts";
import { runnerRemoteRunDispositions } from "../runner/remote-contest/remote-contest-dispositions";
import {
  runnerCentralRunDispositions,
  runnerDirectCentralRunDispositions,
  runnerInactiveBoundCentralRunEvidence,
} from "../runner/central-pressure/central-pressure-dispositions";
import { bindRunnerCentralSelfTagProtection } from "../runner/central-pressure/self-tag-protection-preparation";
import { isRunnerDamageReplacementWindow } from "../runner/defense-recovery/grip-damage-replacement";
import { isRunnerProgramTrashBackupWindow } from "../runner/defense-recovery/program-trash-backup";
import { corpOptionalStartDrawSignal } from "../corp/hand-management/hand-start-draw";
import {
  bindSelectedRunnerCoverageMultiSearchChoice,
  resolvePlanBoundRunnerCoverageMultiSearchChoice,
} from "../runner/rig-coverage/coverage-multi-search-choice";
import {
  AI_DECISION_DEBUG_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type AiDecision,
  type AiDecisionInput,
  type AiPlanFirstDecisionDebug,
  type AiTurnPlanningDebug,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import type { BuildActionSemanticCandidatesParams } from "../action-semantic-candidate";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { projectRunnerEncounterCashCost } from "../actions/runner-encounter-cost-projection";
import { buildCorpAmbushPlanSignals } from "../corp/ambush/corp-ambush-plan-signals";
import { maintenancePreparationSignal } from "../corp/defense/maintenance-preparation";
import { maintenanceReceiverSupports } from "../corp/defense/maintenance-current-head";
import { corpAvailableRemoteRezCredits } from "../corp/defense/corp-defense-remote-rez-budget";
import { resolvePlanBoundCorpDelayedSuccessChoice } from "../corp/defense/defense-choice-continuation";
import { corpClassicDeflectorDefenseChoiceSignal } from "../corp/defense/defense-choice-signals";
import { corpStartRunRedirectDefenseChoiceSignal } from "../corp/defense/start-run-redirect-choice";
import {
  buildCorpDefenseNeeds,
  buildCorpDefenseProtectionSignals,
  prepareCorpDefenseDiscovery,
} from "../corp/defense/defense-discovery";
import {
  CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  corpDefenseSignalOwnsAction,
} from "../corp/defense/defense-discovery-support";
import { corpDefensiveUpgradePlacement } from "../corp/defense/defense-install-discovery";
import {
  bindSelectedCorpDefenseDrawAttempt,
  bindSelectedCorpDefenseHqHold,
} from "../corp/defense/defense-memory";
import {
  corpDefenseActionDispositions,
  corpDefenseMaterializedActionIds,
} from "../corp/defense/defense-plan-module";
import {
  corpConditionalRezSupportWithoutCurrentRouteEvidence,
  corpRunDefenseAbilityAssessment,
} from "../corp/defense/defense-run-response";
import {
  buildCorpEconomySignals,
  corpEconomyFundingActionIds,
  withCorpHostedBankRestTurnDevelopment,
} from "../corp/economy/economy-discovery";
import { automaticRunIncomeFacts } from "../corp/economy/automatic-run-income-choice";
import {
  bindSelectedCorpLiquidGain,
  resolveCorpLiquidGainWindow,
} from "../corp/economy/liquid-gain-continuation";
import {
  corpCandidateIsImmediateRootRezEconomySource,
  corpOpenEconomyPlanOwnsAction,
} from "../corp/economy/economy-signals";
import {
  bindSelectedCorpArchivesToHqChoiceContinuation,
  corpCorporateShuffleHqChoiceSignal,
  corpDiscardWindowSignal,
  corpStrategicPlanningGroupDrawChoiceSignal,
  resolvePlanBoundCorpArchivesToHqChoice,
} from "../corp/hand-management/hand-choice-bindings";
import {
  buildCorpHandManagementSignals,
  corpEmptyRdDrawOperationDispositionEvidence,
} from "../corp/hand-management/hand-development-signals";
import {
  arbitrateCorpHandConversionBeforeDraw,
  corpHandDomainRouteClaims,
} from "../corp/hand-management/hand-draw-arbitration";
import { corpPunishHandDrawSignals } from "../corp/hand-management/hand-punish-draw";
import { prepareCorpHandInventoryFacts } from "../corp/hand-management/hand-inventory-facts";
import {
  bindSelectedCorpHqOverflowConversion,
  corpDrawCandidatePreservesHandCapacity,
  corpExactOverflowHandConversionPlanOwnsCandidate,
  corpHandSignalMatchesCandidate,
  corpHqOverflowReservedScoreServerDispositionEvidence,
} from "../corp/hand-management/hand-overflow";
import { corpPunishCampaignOwnsCandidate } from "../corp/punish/punish-plan-support";
import { planFirstDecisionDebug } from "./plan-first-decision-debug";
import { withDecisionLocalCorpPunishRouteQuotes } from "../corp/punish/punish-route-quote-input";
import {
  corpConditionalPunishTagSourceHasNoVisiblePayoff,
  corpDefinitionSupportsPunishPlan,
  corpPunishQuoteRequestExists,
  punishSignals,
} from "../corp/punish/punish-signals";
import {
  boundCorpPunishTraceChoices,
  resolveCorpPunishTraceWindow,
} from "../corp/punish/punish-trace-binding";
import { resolveCorpResourceTrashWindow } from "../corp/punish/resource-trash-choice";
import {
  boundCorpSubroutineModeTraceChoices,
  resolveCorpSubroutineModeTraceWindow,
} from "../corp/defense/subroutine-mode-trace-binding";
import { buildCorpAgendaTurnPlanningSlice } from "../corp/score/corp-agenda-turn-planning";
import { bindSelectedCorpDeferredAdvanceWindow } from "../corp/score/score-deferred-advance-window";
import { NORMAL_ADVANCE_CHOICE_SOURCE } from "../corp/normal-advance-choice";
import { bindSelectedCorpScoreChoiceContinuation } from "../corp/score/score-choice-continuation";
import {
  discoverCorpDirectScoreProjects,
  reconcileCorpScoreProjects,
} from "../corp/score/score-discovery";
import { corpScorePlanTarget } from "../corp/score/score-plan-module";
import {
  corpCandidateIsScoreAccelerationSupport,
  corpRemoteCreationLockRemovalAction,
  corpScoreAccelerationSetupBinding,
  corpScoredAgendaRevealWithoutPurposeDispositionEvidence,
  corpScoreProjectAssessmentIsUnknown,
  corpScoreProjectId,
} from "../corp/score/score-project-signals";
import { buildCorpScoringRemoteDiscovery } from "../corp/scoring-remote/scoring-remote-discovery";
import { buildCorpVirusPressureSignals } from "../corp/virus-pressure/virus-pressure-signals";
import type { DeckCapabilityProfile } from "../deck-capabilities";
import { rolesForDeckDoctrineCard } from "../deck-doctrine-card-roles";
import { semanticRuntimeDecisionDebugTopLevelWhyNot } from "../diagnostics/semantic-runtime-decision-debug";
import {
  collectCorpActionDispositions,
  type CorpActionDispositionContributorFacts,
} from "../plans/corp-action-disposition-contributors";
import { createCorpCorePlanModules } from "../plans/corp-core-plan-modules";
import {
  corpCampaignDescriptors,
  reconcileCorpCampaignContinuity,
} from "../plans/corp-opponent-campaign-continuity";
import { type CorpPlanDomain } from "../plans/corp-tactical-plan-contracts";
import { createCorpTacticalPlanModules } from "../plans/corp-tactical-plan-modules";
import {
  resolvePreparedTurnPlannerCutover,
  type TurnPlannerCutoverResult,
} from "../plans/corp-turn-planner-cutover";
import {
  buildCorpTurnPlannerShadow,
  prepareCorpTurnPlanner,
} from "../plans/corp-turn-planner-shadow";
import { assertCorpTurnPlanningModuleRegistry } from "../plans/corp-turn-planning-coverage";
import {
  CORP_PLAN_PRIORITY_POLICY,
  RUNNER_PLAN_PRIORITY_POLICY,
} from "../plans/plan-assessment";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  createSidePlanRegistry,
  runPlanScheduler,
  type EngineWindowResolution,
  type PlanActionDisposition,
  type PlanSchedulerContext,
  type PlanSchedulerResult,
  type SidePlanRegistry,
} from "../plans/plan-scheduler";
import {
  selectResidentPlanPortfolioExecutor,
  type ResidentPlanPortfolio,
} from "../plans/resident-plan-portfolio";
import {
  rememberResidentPlanPortfolio,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { type RunnerCorePlanDomain } from "../plans/runner-core-plan-contracts";
import { createRunnerCorePlanModules } from "../plans/runner-core-plan-modules";
import { runnerRolesCoverCoverageGap } from "../plans/runner-coverage-contracts";
import { runnerDevelopmentCardAdmission } from "../plans/runner-development-contracts";

import type { RunnerFundingNeedSignal } from "../plans/runner-funding-contracts";
import { runnerMaintenanceIncomeRepairSignals } from "../runner/economy/maintenance-income-repair";
import { runnerCentralMultiaccessRepairDispositions } from "../runner/hand-development/central-multiaccess-repair";
import { ActiveRunnerRunRoot } from "../plans/runner-run-origin-contract";
import {
  type RunnerPlanDomain,
  type RunnerRunRiskReassessmentSignal,
} from "../plans/runner-tactical-plan-contracts";
import { runnerDevelopmentProgramTrashInstallDispositions } from "../runner/hand-development/development-install-dispositions";
import {
  runnerDevelopmentHeapRecoveryDispositions,
  runnerDevelopmentDerezRepairDispositions,
} from "../runner/hand-development/development-recovery-dispositions";
import { createRunnerTacticalPlanModules } from "../plans/runner-tactical-plan-modules";
import { prepareRunnerTurnPlanner } from "../plans/runner-turn-planner-shadow";
import { assertRunnerTurnPlanningModuleRegistry } from "../plans/runner-turn-planning-coverage";
import {
  TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
  type TransientPlanSignal,
} from "../plans/transient-plan-signals";
import { createTurnCompletionPlanModule } from "../plans/turn-completion-plan-module";
import {
  buildPlanningStateIdentity,
  PlanningActionSet,
  turnPlanEngineSelectionKey,
} from "../plans/turn-planning-contracts";
import {
  bestRunTargetsByServer,
  runnerRunFundingSupport,
  runnerRunHasExactUrgency,
  runnerRunRequiredPostRunReserve,
  runnerRunTargetCanConvertNow,
} from "../run-analysis/runner-plan-run-funding";
import { runnerRunLockReleaseRoutes } from "../run-analysis/runner-run-lock-release-routes";
import { runnerSameTurnAccessPreparationSourceDefinitionId } from "../run-analysis/runner-run-preparation";
import { bindSelectedRunnerTargetedPreparationChoiceContinuation } from "../run-analysis/runner-run-preparation-choice-binding";
import { runnerEffectsProvideTopTrashRecovery } from "../runner-canonical-hint-semantics";
import { runnerRecoveryActionContract } from "../runner/hand-development/development-search-targets";
import { runnerRecentFutureEncounterDamageSafetyAbort } from "../runner-damage-threat-assessment";
import { corpScoreProjectReservesSlotAfterCampaign } from "./corp-scoreline/score-hand-support";
import { runnerEconomyHandFacts } from "../runner-economy-posture";
import { projectInternalRunnerRunActions } from "../actions/run-action-projection";
import type { RunnerCoverageGapSignal } from "../plans/runner-coverage-contracts";
import { prepareRunnerHandCards } from "../runner/hand-development/hand-development-evaluation";
import {
  quoteRunnerRunAfterGuaranteedFunding,
  quoteRunnerRunAfterGuaranteedBankCashouts,
} from "../runner-run-target-evaluation";
import type {
  PreparedRunnerRunTargets,
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../runner-run-target-evaluation";
import type { RunnerStrategicIntentProfile } from "../runner-strategic-intent";
import { runnerCentralPressureDevelopmentSignals } from "../runner/central-pressure/central-pressure-development";
import { buildRunnerCentralPressureFunding } from "../runner/central-pressure/central-pressure-funding";
import {
  buildRunnerCentralPressureSignals,
  runnerCentralPressureCadence,
  runnerCentralPressureHasMaterialMarginalValue,
} from "../runner/central-pressure/central-pressure-signals";
import {
  runnerCreditBankActionDispositions,
  runnerHostedCreditReservationDispositions,
} from "../runner/credit-bank/credit-bank-dispositions";
import { bindRunnerCreditBankCoverageFunding } from "../runner/credit-bank/credit-bank-coverage-funding";
import { runnerCreditBankSignals } from "../runner/credit-bank/credit-bank-signals";
import { reconcileRunnerCreditBankRunFunding } from "../runner/credit-bank/credit-bank-funding-revalidation";
import { bindRunnerCreditBankDefenseFunding } from "../runner/credit-bank/credit-bank-defense-funding";
import { runnerRunFundingParentHasCurrentNeed } from "../plans/runner-funding-parent";
import {
  runnerDefenseSafetyDispositions,
  runnerDefenseSupportDispositions,
  runnerNextCorpTurnGripBlocksAction,
} from "../runner/defense-recovery/defense-dispositions";
import {
  runnerDefenseDeferredHandBufferDispositions,
  runnerDefenseCurrentHeadActionIds,
  runnerDefenseReactionReserveIsCurrentPhase,
  runnerDefenseTagClearFundingIsCurrentPhase,
  runnerDefensePersistentCounterFundingIsCurrentPhase,
} from "../runner/defense-recovery/defense-plan-module";
import {
  buildRunnerDefenseSignals,
  runnerDefenseHandBufferFacts,
  runnerDefenseSupportSignals,
} from "../runner/defense-recovery/defense-signals";
import { type RunnerDiscardChoiceBinding } from "../runner/defense-recovery/defense-types";
import { runnerDiscardChoicePlanBinding } from "../runner/defense-recovery/runner-discard-choice-plan";
import {
  buildRunnerEconomySignals,
  runnerEconomyReserveFacts,
} from "../runner/economy/economy-signals";
import { runnerInstalledCardLiquidationChoiceSignal } from "../runner/economy/installed-card-liquidation";
import { runnerExposeInformationActionDispositions } from "../runner/expose-information/expose-information-dispositions";
import { bindSelectedRunnerExposeInformationMemory } from "../runner/expose-information/expose-information-memory";
import {
  bindSelectedRunnerRunProgramSearch,
  resolvePlanBoundRunnerRunProgramSearchChoice,
} from "../runner/run-window/run-window-program-search-binding";
import { runnerExposeInformationSignals } from "../runner/expose-information/expose-information-signals";
import type { RunnerExposeInformationSignal } from "../runner/expose-information/expose-information-types";
import {
  advanceRunnerDevelopmentSearchChoice,
  bindSelectedRunnerDelayedProgramSearchChoice,
  bindSelectedRunnerEventInstallChoiceContinuation,
  bindSelectedRunnerProgramInstallTrashChoiceContinuation,
  bindSelectedRunnerProgramSearchAction,
  bindSelectedRunnerRecoverySearchAction,
  resolvePlanBoundRunnerDelayedProgramSearchChoice,
  resolvePlanBoundRunnerDevelopmentSearchChoice,
  resolvePlanBoundRunnerEventInstallMemoryChoice,
  resolvePlanBoundRunnerProgramTrashChoice,
} from "../runner/hand-development/development-choice-bindings";
import { buildRunnerCardDevelopmentSignals } from "../runner/hand-development/development-discovery";
import { runnerSameTurnDevelopmentFundingRoute } from "../runner/hand-development/development-funding";
import {
  runnerRestrictedActionCapacityDisposition,
  runnerRestrictedProgramInstallSequenceSignals,
} from "../runner/hand-development/development-restricted-sequence";
import type { RunnerDevelopmentInstallServices } from "../runner/hand-development/development-services";
import {
  runnerAccessPayoffDevelopmentLacksBoundAccessRoute,
  runnerEventInstallChoiceDevelopmentSignals,
  runnerGenericDrawDevelopmentSignals,
  runnerHardwareSearchDevelopmentSignals,
  runnerHandDevelopmentExplicitlyRejected,
  runnerHandDevelopmentRejectionForCandidate,
  runnerImmediateAgendaPointDevelopmentSignals,
  runnerLiquiditySaturationOptionDevelopment,
  runnerStackSearchResolvedThisTurn,
  runnerProgramSearchStrategyDevelopmentSignals,
} from "../runner/hand-development/development-signals";
import type { RunnerHandDevelopmentEvaluation } from "../runner/hand-development/hand-development-evaluation";
import { runnerInstalledAgendaScoreSignals } from "../runner/installed-agenda/installed-agenda-signals";
import { runnerRecurringEconomyActionDispositions } from "../runner/recurring-economy/recurring-economy-dispositions";
import { runnerRecurringEconomyRunDeferral } from "../runner/recurring-economy/recurring-economy-run-deferral";
import { runnerRecurringEconomySignals } from "../runner/recurring-economy/recurring-economy-signals";
import {
  runnerTerminalRemoteContestIsDirectlyMandatory,
  runnerTerminalRemoteContestVisibleHazardFundingGap,
  runnerTerminalRemoteLastChanceKnownPathFundingGap,
} from "../runner/remote-contest/remote-contest-admission";
import {
  buildRunnerRemoteContestSignals,
  runnerRemoteHasCurrentContestMaterial,
  runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash,
} from "../runner/remote-contest/remote-contest-signals";
import { runnerRemoteCoveragePaymentNeed } from "../runner/remote-contest/remote-contest-payment-need";
import { runnerResourceLifecycleActionDispositions } from "../runner/resource-lifecycle/resource-lifecycle-dispositions";
import { runnerResourceLifecycleFundingNeeds } from "../runner/resource-lifecycle/resource-lifecycle-funding-needs";
import { runnerResourceLifecycleSignals } from "../runner/resource-lifecycle/resource-lifecycle-signals";
import {
  runnerCoverageOwnedActionIds,
  runnerDrawActionHasCurrentCoveragePurpose,
} from "../runner/rig-coverage/coverage-actions";
import {
  bindRunnerCoverageSearchProgramTrashSacrifices,
  bindSelectedCoverageSearchAction,
  bindSelectedRunnerCoverageSearchChoiceContinuation,
  reconcileRunnerCoverageRequesterBindings,
  resolvePlanBoundRunnerCoverageSearchSourceChoice,
} from "../runner/rig-coverage/coverage-bindings";
import {
  addRunnerCoverageMemoryDispositions,
  addRunnerCoverageRejectedSearchDispositions,
  applyRunnerCoverageCandidateDisposition,
  runnerCoverageInstallDeferrals,
  runnerCoverageAlternativeCopyDisposition,
  runnerCoverageDrawPhaseDisposition,
  runnerMatchpointReserveBlocksOverlappingBreakerInstall,
} from "../runner/rig-coverage/coverage-dispositions";
import { uniqueCoverageGaps } from "../runner/rig-coverage/coverage-signals";
import type { RunnerRigDemandProjection } from "../runner/rig-demand/runner-rig-demand-projection";
import { isRunnerRunWindowCandidate } from "../runner/run-window/run-window-action-facts";
import {
  runnerRunRiskContractReassessment,
  runnerRunWindowActionAssessments,
  runnerRunWindowEncounterRequiredHandFloor,
} from "../runner/run-window/run-window-assessment";
import {
  resolvePlanBoundRunnerBrokenIceVirusCounterChoice,
  resolvePlanBoundRunnerPostBreakStealthLossChoice,
} from "../runner/run-window/run-window-break-continuation";
import {
  reconcileSelectedRunnerCostPenaltySupportOrigin,
  resolvePlanBoundRunnerCostPenaltyContinuation,
} from "../runner/run-window/run-window-cost-continuation";
import { buildRunnerRunWindowSignals } from "../runner/run-window/run-window-discovery";
import { addRunnerRunWindowDispositions } from "../runner/run-window/run-window-dispositions";
import { resolvePlanBoundRunnerHiddenDrawChoice } from "../runner/run-window/run-window-hidden-draw-continuation";
import { normalMaintenanceDrawDevelopments } from "../runner/hand-development/normal-maintenance-draw";
import {
  handDiscardChoiceSource,
  handDiscardDevelopments,
} from "../runner/hand-development/hand-discard-choice";
import {
  isStackInspectionChoice,
  stackInspectionDevelopments,
} from "../runner/hand-development/stack-inspection";
import { optionalGripInstallDevelopments } from "../runner/hand-development/optional-grip-install";
import { runnerUniqueCleanupDevelopments } from "../runner/hand-development/unique-cleanup";
import { corpUniqueCleanupSignal } from "../corp/hand-management/unique-cleanup";
import { bindRunnerCoverageRepairPreparations } from "../runner/rig-coverage/maintenance-breaker-repair";
import { resolvePlanBoundRunnerSubroutinePayment } from "../runner/run-window/run-window-subroutine-payment";
import {
  activeRunRootPlan,
  reassessActiveInformationRunParent,
} from "../runner/run-window/run-window-origin";
import { bindSelectedPlanActionOrigin } from "../runner/run-window/run-window-selected-origin";
import {
  advanceSelectedRunnerRunStartOrderOrigin,
  resolvePlanBoundRunnerRunStartOrderChoice,
} from "../runner/run-window/run-window-start-continuation";
import {
  boundRulesRunnerTraceStartChoices,
  resolvePlanBoundRunnerTraceBaseLinkChoice,
  resolvePlanBoundRunnerTraceStartFailureChoice,
  resolvePlanBoundRunnerTraceSuccessCancelChoice,
} from "../runner/run-window/run-window-trace-continuation";
import {
  bindSelectedEngineWindowRunnerVacuumLinkOrigin,
  resolvePlanBoundRunnerVacuumLinkChoice,
} from "../runner/run-window/run-window-vacuum-link-continuation";
import { runnerActionRequiresTargetedBypassPlan } from "../runner/run-window/runner-targeted-bypass-plan";
import { runnerShellTradersActionDispositions } from "../runner/shell-traders/shell-traders-dispositions";
import { buildRunnerShellTradersPipelineSignals } from "../runner/shell-traders/shell-traders-plan-signals";
import {
  runnerImmediateAgendaPointTerminalWinSignals,
  runnerTerminalWinSignals,
} from "../runner/terminal-win/terminal-win-signals";
import { rememberStrategicIntentState } from "../strategic-intent-memory";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import {
  certifyRunnerCentralAccessVariation,
  reconcileRunnerCentralAccessVariation,
  runnerCentralAccessVariationCommand,
  type RunnerCentralAccessVariation,
} from "../plans/runner-central-access-variation";
import type { AiDecisionRuntimeOptions } from "./choose-ai-action";
import { corpRdReorderChoiceSignal } from "../corp/hand-management/rd-reorder-choice";
import {
  corpScoreBuildChoiceSignal,
  scoreBuildPrefix,
} from "../corp/hand-management/score-draw-or-install";
import { uniqueBy } from "./collection";
import { corpCandidateProjectsCardDraw } from "./corp-draw-action-facts";
import { corpScorelineFeasibilityForDecisionInput } from "./corp-scoreline-feasibility";
import type { DiscardKeepScorer } from "./discard-choice-selection";
import {
  runnerCentralPayoffServer,
  runnerCentralPayoffServerForDefinition,
} from "./runner-access-payoff-facts";
import {
  runnerCandidateSourceDefinitionId,
  runnerInstallSourceInstanceId,
  visibleOwnCardByInstanceId,
} from "./runner-action-source-facts";
import {
  runnerCandidateIsOneShotSearch,
  runnerCandidateIsOptionalProgramTrashInstall,
} from "./runner-development-action-facts";
import {
  runnerExactFundingRouteContract,
  runnerImmediateGeneralLiquidEconomyRoute,
} from "./runner-exact-funding-routes";
import {
  assessRunnerHandRotation,
  runnerKnownNeedDrawFacts,
} from "./runner-hand-rotation-assessment";
import {
  runnerCandidateIsCentralInformationAbility,
  runnerCandidateIsRemoteExposePreparation,
} from "./runner-information-action-facts";
import type { RunnerProgramInstallTrashAssessment } from "./runner-program-install-trash-policy";
import { runnerCandidateExecutesProgramSearch } from "./runner-program-search-facts";
import {
  bindRunnerRigDemandProjectionToCoverageGaps,
  buildRunnerRigDemandProjectionForCoverage,
  runnerCoverageRigDemandInputsComplete,
} from "./runner-rig-demand-adapter";
import {
  runnerStrategicExchangeHardExclusion,
  runnerStrategicExchangeKinds,
  runnerStrategicExchangeRequiresBoundParent,
} from "./runner-strategic-exchange";
import { runnerActionRequiresTargetedIceTrashPlan } from "./runner-targeted-ice-trash-plan";
import { runnerTerminalContestThreat } from "./runner-terminal-contest-threat";
import { turnKey } from "./runtime-identifiers";
import type { SemanticRuntimeExclusion } from "./semantic-runtime-types";
import { assessTraceBidCandidates } from "./trace-bid-assessment";
import { assessSecretGuessCandidates } from "./secret-guess-assessment";
import { latestTraceContext } from "./trace-context";
import {
  candidateIsVisibleCorpAgendaInstall,
  candidateIsVisibleCorpIceInstall,
  isCorpInstallServerId,
  visibleKnownCardType,
} from "./visible-action-facts";
import { archivesIsKnownWithoutAgenda } from "./visible-server-agenda-facts";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";

export type PlanFirstLiveDependencies = {
  buildActionSemanticCandidates: (
    input: BuildActionSemanticCandidatesParams,
  ) => ActionSemanticCandidate[];
  deckCapabilitiesForInput: (input: AiDecisionInput) => DeckCapabilityProfile;
  runnerStrategicIntentForInput: (
    input: AiDecisionInput,
    deckCapabilities: DeckCapabilityProfile,
  ) => RunnerStrategicIntentProfile;
  evaluateRunnerHandDevelopment: (
    input: Parameters<typeof prepareRunnerHandCards>[0] & {
      input: AiDecisionInput;
      strategicIntent: RunnerStrategicIntentProfile;
      deckCapabilities: DeckCapabilityProfile;
      actionCandidates: readonly ActionSemanticCandidate[];
      rigDemandProjection?: RunnerRigDemandProjection;
    },
    handCards: ReturnType<typeof prepareRunnerHandCards>,
  ) => RunnerHandDevelopmentEvaluation[];
  buildRunnerEconomyPosture: (input: {
    input: AiDecisionInput;
    strategicIntent: RunnerStrategicIntentProfile;
    deckCapabilities: DeckCapabilityProfile;
    handDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
  }) => RunnerEconomyPosture;
  evaluateRunnerRunTargets: (
    input: {
      input: AiDecisionInput;
      strategicIntent: RunnerStrategicIntentProfile;
      deckCapabilities: DeckCapabilityProfile;
      actionCandidates: readonly ActionSemanticCandidate[];
      handDevelopmentEvaluations?: readonly RunnerHandDevelopmentEvaluation[];
    },
    prepared: PreparedRunnerRunTargets,
  ) => RunnerRunTargetEvaluation[];
  discardKeepScore?: DiscardKeepScorer;
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
  runnerEncounterActionExclusion: (
    input: AiDecisionInput,
    action: AiDecisionInput["legalActions"][number],
    requiredHandFloor?: number,
  ) => SemanticRuntimeExclusion | undefined;
  runnerProgramInstallTrashAssessmentForAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined;
  runnerProgramInstallTrashAssessmentForCard: (
    input: AiDecisionInput,
    card: VisibleCard,
  ) => RunnerProgramInstallTrashAssessment;
};

const CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS = {
  turnKey,
  candidateTargetIds,
  candidateIsVisibleCorpIceInstall,
  candidateIsVisibleCorpAgendaInstall,
  isCorpInstallServerId,
  corpCandidateIsImmediateRootRezEconomySource,
  corpCandidateIsScoreAccelerationSupport,
  corpCandidateProjectsCardDraw,
  corpConditionalRezSupportWithoutCurrentRouteEvidence,
  corpDefenseSignalOwnsAction,
  corpDefenseMaterializedActionIds,
  corpDefensiveUpgradePlacement,
  corpDefinitionSupportsPunishPlan,
  corpConditionalPunishTagSourceHasNoVisiblePayoff,
  corpPunishQuoteRequestExists,
  corpDrawCandidatePreservesHandCapacity,
  corpEmptyRdDrawOperationDispositionEvidence,
  corpExactExecutableNonEconomyPlanOwnsAction,
  corpExactOverflowHandConversionPlanOwnsCandidate,
  corpHqOverflowReservedScoreServerDispositionEvidence,
  corpHandSignalMatchesCandidate,
  corpOpenEconomyPlanOwnsAction,
  corpRemoteCreationLockRemovalAction,
  corpRunDefenseAbilityAssessment,
  corpScoreProjectAssessmentIsUnknown,
  corpScoreProjectId,
  corpScoredAgendaRevealWithoutPurposeDispositionEvidence,
  visibleKnownCardType,
  defenseDomainSignalFacts: CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
} satisfies CorpActionDispositionContributorFacts;

export function choosePlanFirstLiveAction(
  decisionInput: AiDecisionInput,
  options: AiDecisionRuntimeOptions,
  dependencies: PlanFirstLiveDependencies,
): AiDecision {
  const quotedInput = withDecisionLocalCorpPunishRouteQuotes(
    decisionInput,
    options.quoteCorpPunishRoute,
  ) as AiDecisionInputWithDeckCapabilities;
  const actionSet = quotedInput.planningRulesContext
    ? new PlanningActionSet(quotedInput.legalActions)
    : undefined;
  const input = actionSet
    ? {
        ...quotedInput,
        planningStateIdentity: buildPlanningStateIdentity(
          quotedInput,
          actionSet,
        ),
      }
    : quotedInput;
  const candidates = attachActiveRunContext(
    input,
    dependencies.buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }),
  );
  const previous = reconcileRunnerCentralAccessVariation(
    input as AiDecisionInputWithDeckCapabilities,
    residentPlanPortfolioSnapshot(input),
  );
  const registry =
    input.side === "runner"
      ? createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: currentRunnerPlanModules(),
        })
      : createSidePlanRegistry({
          side: "corp",
          priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
          modules: currentCorpPlanModules(),
        });
  const windowContext: PlanSchedulerContext = {
    input,
    actionCandidates: candidates,
    turnKey: turnKey(input),
  };
  const planBoundRunnerEventInstallChoice =
    input.side === "runner" &&
    input.playerView.pendingChoice?.continuation?.family ===
      "runner_grip_install_with_temporary_credits";
  const resolveCurrentEngineWindow = (
    schedulerContext: PlanSchedulerContext,
  ): EngineWindowResolution | undefined => {
    if (planBoundRunnerEventInstallChoice) return undefined;
    return (
      resolveCorpLiquidGainWindow(schedulerContext, previous) ??
      resolveCorpPunishTraceWindow(schedulerContext, previous) ??
      resolveCorpSubroutineModeTraceWindow(schedulerContext, previous) ??
      resolveCorpResourceTrashWindow(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunProgramSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCoverageMultiSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerDelayedProgramSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerDevelopmentSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCoverageSearchSourceChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerEventInstallMemoryChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerProgramTrashChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerPostBreakStealthLossChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCostPenaltyContinuation(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerHiddenDrawChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerSubroutinePayment(schedulerContext, previous) ??
      resolvePlanBoundCorpArchivesToHqChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunStartExposureReview(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerOptionalRunChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunStartOrderChoice(schedulerContext, previous) ??
      resolveRunnerFundingDamageChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerTraceStartFailureChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerTraceBaseLinkChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerTraceSuccessCancelChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerBrokenIceVirusCounterChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerVacuumLinkChoice(schedulerContext, previous) ??
      resolvePlanBoundCorpDelayedSuccessChoice(schedulerContext, previous) ??
      resolveEngineWindow(schedulerContext, previous)
    );
  };
  const boundEngineWindow = resolveCurrentEngineWindow(windowContext);
  const context = boundEngineWindow
    ? windowContext
    : input.side === "runner"
      ? runnerContext(input, candidates, dependencies, previous)
      : corpContext(input, candidates, previous, dependencies.discardKeepScore);
  rememberCurrentStrategicIntent(input, options);
  let turnPlannerCutover: TurnPlannerCutoverResult | undefined;
  let turnPlanningDebug: AiTurnPlanningDebug | undefined;
  let result = runPlanScheduler({
    context,
    registry,
    ...(previous ? { previousPortfolio: previous } : {}),
    resolveEngineWindow: boundEngineWindow
      ? () => boundEngineWindow
      : resolveCurrentEngineWindow,
  });
  if (result.lane === "engine_window") {
    context.actionDispositions =
      reconcileSelectedEngineWindowActionDispositions({
        dispositions: context.actionDispositions,
        selectedActionId: result.actionId,
        stateVersion: input.playerView.stateVersion,
        origin: result.origin,
        legalActions: input.legalActions,
      });
  }
  if (input.side === "corp" && result.lane === "plan" && context.domain) {
    const domain = context.domain as CorpPlanDomain;
    result.portfolio.campaigns = reconcileCorpCampaignContinuity({
      input,
      previous: previous?.campaigns ?? [],
      descriptors: corpCampaignDescriptors({
        domain,
        portfolio: result.portfolio,
      }),
    });
    const planningInput = input as AiDecisionInputWithDeckCapabilities;
    const hasTurnPlanningContracts =
      planningInput.planningRulesContext !== undefined &&
      planningInput.planningStateIdentity !== undefined;
    if (
      options.corpTurnPlannerMode !== "legacy_compare" &&
      !hasTurnPlanningContracts
    ) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: input.legalActions.map(
          (action) => action.actionId,
        ),
        owner: "rules_contract",
        removalCondition:
          "The productive Corp TurnPlanner requires current planning rules and state identity contracts.",
      });
    }
    if (options.corpTurnPlannerMode === "legacy_compare") {
      if (hasTurnPlanningContracts) {
        const planner = buildCorpTurnPlannerShadow({
          input,
          context,
          registry,
          runtimeResult: result,
          selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
          authorityMode: "shadow",
        });
        turnPlanningDebug = planner?.debug;
      }
    } else {
      const prepared = prepareCorpTurnPlanner({
        input,
        ...(actionSet ? { actionSet } : {}),
        context,
        registry,
        runtimeResult: result,
        selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
        authorityMode: "cutover",
      });
      if (!prepared) {
        throw new Error("corp_turn_planner_cutover_result_missing");
      }
      turnPlannerCutover = resolvePreparedTurnPlannerCutover({
        input,
        prepared,
        portfolio: result.portfolio,
        candidates,
        rulesContext: planningInput.planningRulesContext!,
        stateIdentity: planningInput.planningStateIdentity!,
        runtimeInstanceId: "corp-turn-planner-runtime-v1",
      });
      turnPlanningDebug = turnPlannerCutover.debug;
      result = applyTurnPlannerCutoverSelection(
        input,
        candidates,
        context,
        result,
        turnPlannerCutover,
      );
    }
  }
  if (input.side === "runner" && result.lane === "plan" && context.domain) {
    const planningInput = input as AiDecisionInputWithDeckCapabilities;
    const hasTurnPlanningContracts =
      planningInput.planningRulesContext !== undefined &&
      planningInput.planningStateIdentity !== undefined;
    if (
      options.runnerTurnPlannerMode !== "legacy_compare" &&
      !hasTurnPlanningContracts
    ) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: input.legalActions.map(
          (action) => action.actionId,
        ),
        owner: "rules_contract",
        removalCondition:
          "The productive Runner TurnPlanner requires current planning rules and state identity contracts.",
      });
    }
    const prepared = hasTurnPlanningContracts
      ? prepareRunnerTurnPlanner({
          input,
          ...(actionSet ? { actionSet } : {}),
          context,
          registry,
          runtimeResult: result,
          selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
          authorityMode:
            options.runnerTurnPlannerMode === "legacy_compare"
              ? "shadow"
              : "cutover",
        })
      : undefined;
    if (options.runnerTurnPlannerMode === "legacy_compare") {
      turnPlanningDebug = prepared?.finish().debug;
    } else {
      if (!prepared) {
        throw new Error("runner_turn_planner_cutover_result_missing");
      }
      turnPlannerCutover = resolvePreparedTurnPlannerCutover({
        input,
        prepared,
        portfolio: result.portfolio,
        candidates,
        rulesContext: planningInput.planningRulesContext!,
        stateIdentity: planningInput.planningStateIdentity!,
        runtimeInstanceId: "runner-turn-planner-runtime-v1",
      });
      turnPlanningDebug = turnPlannerCutover.debug;
      result = applyTurnPlannerCutoverSelection(
        input,
        candidates,
        context,
        result,
        turnPlannerCutover,
      );
    }
  }
  bindSelectedCorpLiquidGain(input, result, candidates);
  bindSelectedCoverageSearchAction(input, result);
  bindSelectedRunnerProgramSearchAction(input, result, candidates);
  bindSelectedRunnerRunProgramSearch(input, result);
  bindSelectedRunnerRecoverySearchAction(input, result, candidates);
  bindSelectedRunnerProgramInstallTrashChoiceContinuation(
    input,
    result,
    dependencies.runnerProgramInstallTrashAssessmentForAction,
  );
  bindSelectedRunnerEventInstallChoiceContinuation(input, result);
  bindSelectedRunnerTargetedPreparationChoiceContinuation(
    input,
    result,
    candidates,
  );
  bindSelectedCorpScoreChoiceContinuation(
    input,
    result,
    dependencies.discardKeepScore,
  );
  bindSelectedCorpDeferredAdvanceWindow(input, result);
  bindSelectedCorpDefenseDrawAttempt(input, result);
  bindSelectedCorpHqOverflowConversion(input, result);
  bindSelectedCorpArchivesToHqChoiceContinuation(
    input,
    result,
    candidates,
    dependencies.discardKeepScore,
  );
  bindSelectedCorpDefenseHqHold(input, result);
  bindSelectedPlanActionOrigin(
    input,
    result,
    candidates,
    input.side === "runner"
      ? (context.domain as RunnerPlanDomain | undefined)?.runTargetEvaluations
      : undefined,
  );
  bindSelectedRunnerExposeInformationMemory(input, result);
  bindSelectedEngineWindowRunnerVacuumLinkOrigin(input, result, previous);
  reconcileSelectedRunnerCostPenaltySupportOrigin(input, result, previous);
  bindRunnerOptionalRunChoice(input, result, previous);
  bindSelectedRunnerCoverageMultiSearchChoice(input, result);
  bindSelectedRunnerDelayedProgramSearchChoice(
    input,
    result,
    dependencies.runnerProgramInstallTrashAssessmentForCard,
  );
  const runnerAccessVariation =
    options.runnerCentralAccessVariation === true &&
    input.side === "runner" &&
    turnPlannerCutover
      ? certifyRunnerCentralAccessVariation({
          input,
          cutover: turnPlannerCutover,
          previous,
          runTargets: (context.domain as RunnerPlanDomain).runTargetEvaluations,
        })
      : undefined;
  const decision = decisionFromScheduler(
    input,
    candidates,
    context,
    result,
    registry,
    dependencies,
    options,
    turnPlanningDebug,
    runnerAccessVariation,
    input.side === "corp" &&
      result.lane === "plan" &&
      turnPlannerCutover &&
      turnPlannerCutover.head.currentBinding.actionId === result.route.head.actionId &&
      previous?.turnPlanCommitment?.status !== "active"
      ? scoreBluffVariation(
          input,
          turnPlannerCutover,
          (context.domain as CorpPlanDomain).scoreProjects,
          options,
        )
      : undefined,
  );
  if (result.lane === "plan" && decision.engineCommand) {
    const lease = result.portfolio.turnPlanExecutionLease;
    if (lease?.stateIdentity.stateVersion === input.playerView.stateVersion) {
      lease.engineSelectionKey = turnPlanEngineSelectionKey(
        decision.engineCommand,
      );
      if (
        runnerAccessVariation &&
        decision.selectionKind === "engine_randomized_turn_plan_selection"
      ) {
        result.portfolio.pendingRunnerCentralAccessVariation = {
          engineSelectionKey: lease.engineSelectionKey,
          origins: runnerAccessVariation.origins,
        };
      }
    }
  }
  bindSelectedRunnerCoverageSearchChoiceContinuation(
    input,
    result,
    decision,
    dependencies.runnerProgramInstallTrashAssessmentForCard,
  );
  advanceSelectedRunnerRunStartOrderOrigin(input, result, previous);
  advanceRunnerDevelopmentSearchChoice(input, result, decision, previous);
  if (
    options.persistTacticalPlanMemory !== false &&
    result.portfolio &&
    result.portfolio.stateVersion === input.playerView.stateVersion
  ) {
    rememberResidentPlanPortfolio(input, result.portfolio);
  }
  return decision;
}

export function reconcileSelectedTurnPlannerActionDispositions(params: {
  dispositions: readonly PlanActionDisposition[] | undefined;
  selectedActionId: string;
  stateVersion: number;
  lease: TurnPlannerCutoverResult["lease"];
}): readonly PlanActionDisposition[] {
  if (
    params.lease.currentBinding.actionId !== params.selectedActionId ||
    params.lease.currentBinding.stateVersion !== params.stateVersion ||
    params.lease.stateIdentity.stateVersion !== params.stateVersion
  ) {
    throw new Error("turn_planner_selected_action_binding_mismatch");
  }
  return (params.dispositions ?? []).filter(
    (disposition) => disposition.actionId !== params.selectedActionId,
  );
}

export function reconcileSelectedEngineWindowActionDispositions(params: {
  dispositions: readonly PlanActionDisposition[] | undefined;
  selectedActionId: string;
  stateVersion: number;
  origin: EngineWindowResolution["origin"];
  legalActions: readonly LegalAction[];
}): readonly PlanActionDisposition[] {
  const selectedAction = params.legalActions.find(
    (action) => action.actionId === params.selectedActionId,
  );
  if (
    !selectedAction ||
    selectedAction.expiresAtStateVersion !== params.stateVersion ||
    params.origin.stateVersion !== params.stateVersion
  ) {
    throw new Error("engine_window_selected_action_binding_mismatch");
  }
  return (params.dispositions ?? []).filter(
    (disposition) => disposition.actionId !== params.selectedActionId,
  );
}

function applyTurnPlannerCutoverSelection(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  context: PlanSchedulerContext,
  result: Extract<PlanSchedulerResult, { lane: "plan" }>,
  cutover: TurnPlannerCutoverResult,
): Extract<PlanSchedulerResult, { lane: "plan" }> {
  const binding = cutover.planner.headBindings.find(
    (entry) => entry.candidateId === cutover.head.candidateId,
  );
  const candidate = candidates.find(
    (entry) => entry.actionId === cutover.head.currentBinding.actionId,
  );
  const legalAction = input.legalActions.find(
    (action) => action.actionId === cutover.head.currentBinding.actionId,
  );
  if (
    !binding ||
    binding.planInstanceId !== cutover.selectedPlanInstanceId ||
    !candidate ||
    !legalAction ||
    candidate.stateVersion !== input.playerView.stateVersion ||
    legalAction.expiresAtStateVersion !== input.playerView.stateVersion
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [cutover.head.currentBinding.actionId],
      owner: "plan_registry",
      removalCondition: `Bind the ${input.side} TurnPlanner winner to its exact current plan instance, semantic candidate and LegalAction witness.`,
    });
  }
  context.actionDispositions = reconcileSelectedTurnPlannerActionDispositions({
    dispositions: context.actionDispositions,
    selectedActionId: legalAction.actionId,
    stateVersion: input.playerView.stateVersion,
    lease: cutover.lease,
  });
  const portfolio = selectResidentPlanPortfolioExecutor({
    portfolio: result.portfolio,
    selectedExecutorInstanceId: cutover.selectedPlanInstanceId,
    timingPoint: input.playerView.timingPoint,
    reason:
      result.portfolio.executorInstanceId === cutover.selectedPlanInstanceId
        ? "executor_selected"
        : "preempted_by_validated_value",
  });
  portfolio.turnPlanCommitment = structuredClone(cutover.commitment);
  portfolio.turnPlanExecutionLease = structuredClone(cutover.lease);
  return {
    lane: "plan",
    route: {
      planInstanceId: cutover.selectedPlanInstanceId,
      step: structuredClone(binding.step),
      head: {
        planInstanceId: cutover.selectedPlanInstanceId,
        stepId: binding.step.stepId,
        actionId: legalAction.actionId,
        actionType: legalAction.type,
        semanticActionType: candidate.semanticActionType,
        stateVersion: input.playerView.stateVersion,
        ...(binding.step.target
          ? { target: structuredClone(binding.step.target) }
          : {}),
      },
      ...(binding.continuation
        ? { continuation: structuredClone(binding.continuation) }
        : {}),
    },
    selectedAssessment: structuredClone(binding.assessment),
    portfolio,
    ...(result.engineRandomizedIceInstallNearTie?.candidates.some(
      (entry) => entry.actionId === legalAction.actionId,
    )
      ? {
          engineRandomizedIceInstallNearTie: structuredClone(
            result.engineRandomizedIceInstallNearTie,
          ),
        }
      : {}),
    diagnostics: [
      ...result.diagnostics,
      {
        stage: "select",
        code: `${input.side}_turn_planner_cutover_winner`,
        instanceId: cutover.selectedPlanInstanceId,
        moduleId: cutover.head.moduleId,
        priorityClass: cutover.head.priorityClass,
      },
      ...(cutover.replanReason
        ? [
            {
              stage: "reconcile" as const,
              code: `${input.side}_turn_plan_replanned:${cutover.replanReason}`,
              instanceId: cutover.selectedPlanInstanceId,
              moduleId: cutover.head.moduleId,
            },
          ]
        : []),
    ],
  };
}

function currentCorpPlanModules() {
  const modules = [
    ...createCorpCorePlanModules(),
    ...createCorpTacticalPlanModules(),
    createTurnCompletionPlanModule("corp"),
  ];
  assertCorpTurnPlanningModuleRegistry(
    modules.map((module) => module.moduleId),
  );
  return modules;
}

function currentRunnerPlanModules() {
  const modules = [
    ...createRunnerCorePlanModules(),
    ...createRunnerTacticalPlanModules(),
    createTurnCompletionPlanModule("runner"),
  ];
  assertRunnerTurnPlanningModuleRegistry(
    modules.map((module) => module.moduleId),
  );
  return modules;
}

function rememberCurrentStrategicIntent(
  input: AiDecisionInput,
  options: AiDecisionRuntimeOptions,
): void {
  if (options.persistTacticalPlanMemory === false) return;
  const strategicIntent = (input as AiDecisionInputWithDeckCapabilities)
    .ownStrategicIntentState;
  if (strategicIntent) rememberStrategicIntentState(input, strategicIntent);
}

function runnerContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  dependencies: PlanFirstLiveDependencies,
  previous: ResidentPlanPortfolio | undefined,
): PlanSchedulerContext {
  const deckCapabilities = dependencies.deckCapabilitiesForInput(input);
  const strategicIntent = dependencies.runnerStrategicIntentForInput(
    input,
    deckCapabilities,
  );
  const factsInput = { input, strategicIntent, deckCapabilities };
  const runInput = { ...factsInput, actionCandidates: candidates };
  const handCards = prepareRunnerHandCards(runInput);
  const evaluateHandDevelopment = (
    rigDemandProjection?: RunnerRigDemandProjection,
  ) =>
    dependencies
      .evaluateRunnerHandDevelopment(
        {
          ...runInput,
          ...(rigDemandProjection ? { rigDemandProjection } : {}),
        },
        handCards,
      )
      .map((evaluation) => {
        if (!evaluation.legalActionId) return evaluation;
        const action = input.legalActions.find(
          (candidate) => candidate.actionId === evaluation.legalActionId,
        );
        if (!action) return evaluation;
        const assessment =
          dependencies.runnerProgramInstallTrashAssessmentForAction(
            input,
            action,
          );
        if (
          assessment?.memoryRequired !== true ||
          assessment.canFreeRequiredMemory
        ) {
          return evaluation;
        }
        return {
          ...evaluation,
          availability: "missing_mu" as const,
          strategicFit: "blocked" as const,
          deferReason: "missing_mu" as const,
          evidence: [
            ...evaluation.evidence,
            "runner_program_trash_install_has_no_acceptable_sacrifice",
            ...assessment.evidence,
          ],
        };
      });
  const restrictedProgramInstallSequenceDevelopments =
    runnerRestrictedProgramInstallSequenceSignals(input, candidates, previous);
  const activeRunRoot = reassessActiveInformationRunParent(
    input,
    activeRunRootPlan(previous, input),
  );
  const runRiskReassessment = runnerRunRiskContractReassessment(
    input,
    activeRunRoot,
  );
  const exposeInformation = runnerExposeInformationSignals(
    input,
    candidates,
    previous,
  );
  const discardChoiceBinding = runnerDiscardChoicePlanBinding({
    input,
    candidates,
    ...(dependencies.discardKeepScore
      ? { discardKeepScore: dependencies.discardKeepScore }
      : {}),
  });
  const assessProgramInstallTarget =
    dependencies.runnerProgramInstallTrashAssessmentForCard;
  const projections = projectInternalRunnerRunActions(runInput);
  function factsForHand(
    handDevelopment: RunnerHandDevelopmentEvaluation[],
    previousFacts?: RunnerDecisionFacts,
  ): RunnerDecisionFacts {
    if (previousFacts?.handDevelopment === handDevelopment)
      return previousFacts;
    const economyKey = JSON.stringify(runnerEconomyHandFacts(handDevelopment));
    if (previousFacts?.economyKey === economyKey) {
      return { ...previousFacts, handDevelopment };
    }
    const economy = dependencies.buildRunnerEconomyPosture({
      ...factsInput,
      handDevelopmentEvaluations: handDevelopment,
    });
    const runTargets = dependencies.evaluateRunnerRunTargets(
      { ...runInput, handDevelopmentEvaluations: handDevelopment },
      { projections, economy },
    );
    return { handDevelopment, economyKey, economy, runTargets };
  }
  const domainContext: RunnerDomainContext = {
    ...runInput,
    evaluateInstallOption: (installChoiceOptionId, installMemoryAssessment) => {
      const params = {
        ...runInput,
        installChoiceOptionId,
        ...(installMemoryAssessment ? { installMemoryAssessment } : {}),
        ...(rigDemandProjection ? { rigDemandProjection } : {}),
      };
      return dependencies.evaluateRunnerHandDevelopment(
        params,
        prepareRunnerHandCards(params),
      );
    },
    activeRunRoot,
    runRiskReassessment,
    exposeInformation,
    previous,
    discardChoiceBinding,
    restrictedProgramInstallSequenceDevelopments,
    discardKeepScore: dependencies.discardKeepScore,
    assessProgramInstallTarget,
  };

  let initialFacts: RunnerDecisionFacts | undefined;
  let initialDomain: ReturnType<typeof prepareRunnerDomain> | undefined;
  let coverageWithoutRuns: RunnerCoverageGapSignal[] | undefined;
  let rigDemandProjection: RunnerRigDemandProjection | undefined;
  if (runnerRigDemandProjectionInputAvailable(input)) {
    const needsRunFacts =
      projections.some(
        (projection) => projection.projectionStatus === "concrete_target",
      ) || previous?.pendingRunnerCostPenaltySupportOrigin !== undefined;
    let coverageGaps: RunnerCoverageGapSignal[];
    if (!needsRunFacts) {
      coverageWithoutRuns = discoverRunnerCoverageForFrame(domainContext);
      coverageGaps = bindRunnerCoverageSearchProgramTrashSacrifices(
        input,
        { coverageGaps: coverageWithoutRuns },
        assessProgramInstallTarget,
      ).coverageGaps;
    } else {
      initialFacts = factsForHand(evaluateHandDevelopment());
      initialDomain = prepareRunnerDomain(domainContext, initialFacts);
      coverageGaps = initialDomain.coverageGapsForRigDemand();
    }
    if (
      runnerCoverageRigDemandInputsComplete({
        input,
        deckCapabilities,
        coverageGaps,
      })
    ) {
      rigDemandProjection = buildRunnerRigDemandProjectionForCoverage({
        input,
        strategicIntent,
        deckCapabilities,
        coverageGaps,
        rolesForDefinitionId: rolesForDeckDoctrineCard,
      });
    }
  }
  const handDevelopment =
    initialFacts &&
    (!rigDemandProjection || initialFacts.handDevelopment.length === 0)
      ? initialFacts.handDevelopment
      : evaluateHandDevelopment(rigDemandProjection);
  const facts = factsForHand(handDevelopment, initialFacts);
  const { economy, runTargets } = facts;
  const reusableCoverage =
    runTargets === initialFacts?.runTargets
      ? initialDomain?.rawCoverageGaps
      : runTargets.length === 0
        ? coverageWithoutRuns
        : undefined;
  const prepared =
    !rigDemandProjection && initialDomain
      ? initialDomain
      : prepareRunnerDomain(
          domainContext,
          facts,
          rigDemandProjection,
          reusableCoverage,
        );
  const runWindowActionAssessments = runnerRunWindowActionAssessments(
    input,
    candidates,
    runTargets,
    economy,
    dependencies,
    activeRunRoot,
    runRiskReassessment,
  );
  const unboundDomain = bindRunnerCoverageRepairPreparations(
    input,
    prepared.finish(runWindowActionAssessments),
  );
  const domain = bindRunnerCoverageSearchProgramTrashSacrifices(
    input,
    unboundDomain,
    assessProgramInstallTarget,
  );
  const actionDispositions = runnerActionDispositions(
    input,
    candidates,
    domain,
    handDevelopment,
    runTargets,
    dependencies.runnerProgramInstallTrashAssessmentForAction,
  );
  return {
    input,
    actionCandidates: candidates,
    actionDispositions,
    transientSignals: runnerTransientPlanSignals(input, domain),
    turnKey: turnKey(input),
    domain,
  };
}

function runnerRigDemandProjectionInputAvailable(
  input: AiDecisionInput,
): boolean {
  const extended = input as AiDecisionInputWithDeckCapabilities;
  const memoryUsed = input.playerView.own.memoryUsed;
  const memoryLimit = input.playerView.own.memoryLimit;
  return (
    extended.planningStateIdentity !== undefined &&
    typeof memoryUsed === "number" &&
    Number.isSafeInteger(memoryUsed) &&
    memoryUsed >= 0 &&
    typeof memoryLimit === "number" &&
    Number.isSafeInteger(memoryLimit) &&
    memoryLimit >= 0
  );
}

function runnerTransientPlanSignals(
  input: AiDecisionInput,
  domain: RunnerPlanDomain,
): TransientPlanSignal[] {
  const current = {
    schemaVersion: TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
    side: "runner" as const,
    observedAtStateVersion: input.playerView.stateVersion,
  };
  const remoteSignals: TransientPlanSignal[] = domain.remoteContests.flatMap(
    (signal) =>
      signal.marginalValue > 0 &&
      (signal.knownAgendaThreat ||
        signal.terminalPatternThreat ||
        signal.reachable ||
        signal.supportNeedId !== undefined)
        ? [
            {
              ...current,
              signalId: `runner-remote:${signal.contestId}`,
              planModuleId: "runner.contest_remote",
              planDedupeKey: signal.contestId,
              kind:
                signal.knownAgendaThreat || signal.terminalPatternThreat
                  ? "threat"
                  : "goal",
              scope: "tactical",
              evidenceCode: signal.evidenceCode,
              guarantee: signal.knownAgendaThreat
                ? "visible_state_forced"
                : "robust_but_reactive",
              target: { kind: "server", id: signal.serverId },
            },
          ]
        : [],
  );
  const defense = domain.defense;
  const survivalNeedOpen =
    defense.activeTags > 0 ||
    defense.pendingDamage > 0 ||
    defense.damagePreventionNeeded ||
    defense.handSize < defense.minimumHandBuffer ||
    defense.forgoUnsafeRunCapacity ||
    defense.discardChoiceBinding !== undefined ||
    defense.damageReplacementBinding !== undefined ||
    defense.maintenancePreventionChoice !== undefined ||
    defense.programTrashBackupBinding !== undefined ||
    defense.reactionReserveNeed !== undefined ||
    defense.persistentHazardCounterRemovalAvailable ||
    defense.persistentHazardCounterFundingNeed !== undefined ||
    (defense.defenseSupportInstallActionIds?.length ?? 0) > 0;
  const survivalSignals: TransientPlanSignal[] = survivalNeedOpen
    ? [
        {
          ...current,
          signalId: "runner-survival:runner",
          planModuleId: "runner.defense_and_recovery",
          planDedupeKey: "runner",
          kind: "threat",
          scope: "tactical",
          evidenceCode:
            defense.evidenceCodes[0] ?? "runner_visible_survival_need",
          guarantee: "robust_but_reactive",
          target: { kind: "player", id: "runner" },
        },
      ]
    : [];
  const terminalSignals: TransientPlanSignal[] = domain.terminalWins.map(
    (signal) => ({
      ...current,
      signalId: `runner-terminal:${signal.terminalId}`,
      planModuleId: "runner.secure_terminal_win",
      planDedupeKey: signal.terminalId,
      kind: "goal",
      scope: "tactical",
      evidenceCode: signal.evidenceCode,
      guarantee: "rules_proven",
      target: { kind: "player", id: "corp" },
    }),
  );
  return [...remoteSignals, ...survivalSignals, ...terminalSignals];
}

type RunnerRunLockReleaseBoundRouteDisposition = {
  executable: boolean;
  ownerModuleId: "runner.pressure_central" | "runner.contest_remote";
  evidenceCode: string;
};

function runnerRunLockReleaseBoundRouteDisposition(
  domain: RunnerPlanDomain,
  actionId: string,
): RunnerRunLockReleaseBoundRouteDisposition {
  const centralRoute = domain.centralPressure.find(
    (signal) =>
      signal.routePreparation === "release_run_lock" &&
      signal.runActionIds?.includes(actionId) === true,
  );
  if (centralRoute) {
    const exclusions = centralRoute.runActionExclusions?.[actionId] ?? [];
    const executable =
      centralRoute.reachable &&
      centralRoute.marginalValue > 0 &&
      exclusions.length === 0;
    return {
      executable,
      ownerModuleId: "runner.pressure_central",
      evidenceCode: executable
        ? `runner_run_lock_release_bound_route_executable:${centralRoute.serverId}`
        : exclusions.length > 0
          ? `runner_run_lock_release_bound_route_excluded:${centralRoute.serverId}:${exclusions.join("|")}`
          : centralRoute.supportNeedId
            ? `runner_run_lock_release_waits_for_bound_support:${centralRoute.serverId}:${centralRoute.supportNeedId}`
            : `runner_run_lock_release_bound_route_not_executable:${centralRoute.serverId}:${centralRoute.evidenceCode}`,
    };
  }

  for (const remoteRoute of domain.remoteContests) {
    if (remoteRoute.routePreparation !== "release_run_lock") continue;
    const assessment = remoteRoute.runActionAssessments[actionId];
    if (!assessment) continue;
    return {
      executable: assessment.verdict === "executable",
      ownerModuleId: "runner.contest_remote",
      evidenceCode:
        assessment.evidenceCodes[0] ??
        `runner_remote_run_lock_release_bound_route_not_executable:${remoteRoute.serverId}`,
    };
  }

  return {
    executable: false,
    ownerModuleId: "runner.pressure_central",
    evidenceCode: "runner_run_lock_release_without_bound_run_plan",
  };
}

export function runnerActionDispositions(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: RunnerPlanDomain,
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  runTargets: readonly RunnerRunTargetEvaluation[],
  runnerProgramInstallTrashAssessmentForAction: (
    input: AiDecisionInput,
    action: LegalAction,
  ) => RunnerProgramInstallTrashAssessment | undefined,
): PlanActionDisposition[] {
  const dispositions: PlanActionDisposition[] = [];
  const addDisposition = (disposition: PlanActionDisposition) => {
    if (
      dispositions.some(
        (existing) =>
          existing.actionId === disposition.actionId &&
          existing.disposition === disposition.disposition &&
          existing.ownerModuleId === disposition.ownerModuleId,
      )
    ) {
      return;
    }
    dispositions.push(disposition);
  };
  const add = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    addDisposition({
      actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId,
      evidenceCode,
    });
  };
  const addUnknown = (
    actionId: string,
    ownerModuleId: PlanActionDisposition["ownerModuleId"],
    evidenceCode: string,
  ) => {
    addDisposition({
      actionId,
      disposition: "assessment_unknown",
      ownerModuleId,
      evidenceCode,
    });
  };
  addRunnerCoverageMemoryDispositions(domain, add);
  for (const repair of domain.maintenanceIncomeRepairs ?? []) {
    if (repair.status === "deferred")
      addDisposition({
        actionId: repair.actionId,
        disposition: "explicitly_nonproductive",
        ownerModuleId: "runner.economy",
        evidenceCode: repair.evidenceCode,
      });
  }
  const specializedEconomyActionIds = new Set([
    ...domain.creditBanks.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
  ]);
  const admissibleRunWindowActionIds = new Set(
    domain.runWindows.flatMap((window) =>
      Object.entries(window.actionAssessments ?? {}).flatMap(
        ([actionId, assessment]) => (assessment.admissible ? [actionId] : []),
      ),
    ),
  );
  const exposeInformationActionIds = new Set(
    (domain.exposeInformation ?? []).flatMap(
      (signal) => signal.actionIds ?? [signal.selectedActionId],
    ),
  );
  for (const disposition of runnerExposeInformationActionDispositions(
    domain.exposeInformation ?? [],
  )) {
    addDisposition(disposition);
  }
  const activeRestrictedSequence = domain.developments.find(
    (signal) =>
      signal.phase === "execute_restricted_sequence" ||
      signal.phase === "complete_restricted_sequence",
  );
  if (activeRestrictedSequence) {
    const committedNow = new Set(activeRestrictedSequence.actionIds);
    for (const candidate of candidates) {
      const action = input.legalActions.find(
        (entry) => entry.actionId === candidate.actionId,
      );
      if (
        committedNow.has(candidate.actionId) ||
        action?.payload?.actionCapacityRestriction !== "program_install_only" ||
        action.payload?.restrictedActionGrantActionType !== "install_card" ||
        Number(action.payload?.restrictedActionGrantRemainingActions) <= 0
      ) {
        continue;
      }
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        candidate.actionType === "stop_restricted_action_sequence"
          ? "runner_restricted_program_sequence_stop_before_commitment_completed"
          : "runner_restricted_program_sequence_action_not_next_committed_target",
      );
    }
  }
  const delegatedFundingActionIds = runnerDelegatedFundingActionIds(
    input,
    domain,
    candidates,
    input.playerView.stateVersion,
  );
  const boundStrategicExchangeFundingActionIds =
    runnerBoundStrategicExchangeFundingActionIds(domain);
  const coverageOwnedActionIds = runnerCoverageOwnedActionIds(
    input,
    candidates,
    domain.coverageGaps,
  );
  const terminalWinOwnedActionIds = new Set(
    (domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
  );
  const coverageInstallDeferrals = runnerCoverageInstallDeferrals(
    input,
    candidates,
    domain,
    dispositions,
    turnKey(input),
  );
  for (const candidate of candidates) {
    if (
      applyRunnerCoverageCandidateDisposition(
        {
          input,
          candidate,
          domain,
          coverageOwnedActionIds,
          deferrals: coverageInstallDeferrals,
        },
        add,
        addUnknown,
      )
    )
      continue;
    const installedCostExclusion = runnerInstalledCardCostExclusion(
      input,
      candidate,
    );
    if (installedCostExclusion) {
      add(candidate.actionId, "runner.economy", installedCostExclusion);
      continue;
    }
    const strategicExchangeExclusion = runnerStrategicExchangeHardExclusion(
      input,
      candidate,
    );
    if (strategicExchangeExclusion) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        strategicExchangeExclusion,
      );
      continue;
    }
    if (runnerStrategicExchangeRequiresBoundParent(candidate)) {
      if (!boundStrategicExchangeFundingActionIds.has(candidate.actionId)) {
        add(
          candidate.actionId,
          "runner.economy",
          runnerStrategicExchangeKinds(candidate).includes("self_damage")
            ? "runner_self_damage_economy_requires_bound_parent_funding"
            : "strategic_exchange_requires_bound_parent",
        );
      }
      // Bound strategic exchanges are exclusively owned by their exact
      // parent-support route. Generic development and economy classification
      // must not create a second authority for the same action.
      continue;
    }
    if (
      runnerMatchpointReserveBlocksOverlappingBreakerInstall(
        input,
        candidate,
        coverageOwnedActionIds,
        domain.coverageGaps,
      ) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_matchpoint_remote_reserve_blocks_overlapping_breaker_install",
      );
      continue;
    }
    if (
      candidate.semanticActionType === "turn_flow.end_turn" &&
      candidate.sourceKind === "card" &&
      !specializedEconomyActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.resource_lifecycle",
        "runner_card_scoped_end_turn_missing_bound_lifecycle_contract",
      );
      continue;
    }
    if (
      candidate.sourceKind === "basic_action" &&
      candidate.actionType === "gain_credit" &&
      candidate.semanticActionType === "economy.gain_credit" &&
      !exactBasicLiquidCreditCandidate(candidate)
    ) {
      addUnknown(
        candidate.actionId,
        "runner.economy",
        "runner_basic_credit_assessment_unknown:incomplete_exact_liquid_projection",
      );
      continue;
    }
    const cardDevelopmentAdmissions = domain.developments
      .filter((development) =>
        development.actionIds.includes(candidate.actionId),
      )
      .map((development) => ({
        development,
        admission: runnerDevelopmentCardAdmission({
          assignedDomainPlanIds: development.assignedDomainPlanIds,
          ...(development.purposeCode
            ? { concretePurposeCode: development.purposeCode }
            : {}),
          duplicateAlreadyInstalled: development.duplicateAlreadyInstalled,
          affordableOrSupportable: development.affordableOrSupportable,
        }),
      }));
    const cardDevelopmentOwnsActionRoute = cardDevelopmentAdmissions.some(
      ({ admission }) => admission.admitted,
    );
    const alternativeCopyDisposition = runnerCoverageAlternativeCopyDisposition(
      {
        input,
        candidate,
        candidates,
        coverageGaps: domain.coverageGaps,
        developments: cardDevelopmentAdmissions.flatMap(({ development }) =>
          typeof development.definitionId === "number"
            ? [
                {
                  definitionId: development.definitionId,
                  assignedDomainPlanIds: development.assignedDomainPlanIds,
                },
              ]
            : [],
        ),
      },
    );
    if (
      alternativeCopyDisposition &&
      !cardDevelopmentOwnsActionRoute &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !terminalWinOwnedActionIds.has(candidate.actionId) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.rig_and_coverage",
        alternativeCopyDisposition,
      );
      continue;
    }
    const unconcreteDevelopment = cardDevelopmentAdmissions.find(
      ({ admission }) => admission.reasonCode === "no_concrete_plan_purpose",
    );
    if (
      unconcreteDevelopment &&
      !cardDevelopmentOwnsActionRoute &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !terminalWinOwnedActionIds.has(candidate.actionId) &&
      !runnerCandidateIsOptionalProgramTrashInstall(input, candidate)
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_card_development_rejected_no_concrete_plan_purpose",
      );
      continue;
    }
    if (
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !cardDevelopmentOwnsActionRoute &&
      runnerImmediateGeneralLiquidEconomyRoute(candidate) &&
      !specializedEconomyActionIds.has(candidate.actionId) &&
      !runnerDefenseCurrentHeadActionIds({
        input,
        actionCandidates: candidates,
        signals: domain.defense,
        actionDispositions: dispositions,
      }).includes(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.economy",
        "runner_immediate_credit_route_has_no_bound_funding_need",
      );
    }
  }
  if (input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize) {
    for (const candidate of candidates) {
      if (
        candidate.actionType === "draw_card" &&
        candidate.semanticActionType === "draw.card" &&
        candidate.sourceKind === "basic_action" &&
        !runnerDrawActionHasCurrentPlanPurpose(candidate, domain)
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          "runner_option_development_draw_bound_reached",
        );
      }
    }
  }
  for (const candidate of candidates) {
    const coverageDrawDisposition = runnerCoverageDrawPhaseDisposition(
      candidate,
      domain.coverageGaps,
      coverageInstallDeferrals,
    );
    if (
      coverageDrawDisposition &&
      !runnerDrawActionHasCurrentNonCoveragePlanPurpose(candidate, domain) &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.rig_and_coverage",
        coverageDrawDisposition,
      );
      continue;
    }
    if (
      candidate.semanticActionType === "tag.remove" &&
      (domain.defense.activeTags <= 0 ||
        currentRunnerTagReduction(candidate, domain.defense.activeTags) ===
          0) &&
      !coverageOwnedActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.defense_and_recovery",
        domain.defense.activeTags <= 0
          ? "runner_tag_removal_has_no_active_tags"
          : "runner_tag_removal_variant_removes_no_tags",
      );
      continue;
    }
    if (
      candidate.semanticActionType === "draw.card" &&
      !runnerDrawActionHasCurrentPlanPurpose(candidate, domain) &&
      !dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        "runner_optional_draw_has_no_current_plan_purpose",
      );
    }
  }
  const programTrashInstallDispositions =
    runnerDevelopmentProgramTrashInstallDispositions({
      input,
      candidates,
      handDevelopment,
      independentlyOwnedActionIds: specializedEconomyActionIds,
      existingDispositions: dispositions,
      assessAction: runnerProgramInstallTrashAssessmentForAction,
    });
  const optionalProgramTrashInstallDispositionActionIds = new Set(
    programTrashInstallDispositions.map((entry) => entry.actionId),
  );
  for (const disposition of programTrashInstallDispositions) {
    addDisposition(disposition);
  }
  for (const disposition of runnerCreditBankActionDispositions(
    domain.creditBanks,
    [
      ...(domain.recurringEconomy ?? []),
      ...(domain.resourceLifecycle ?? []),
    ].flatMap((signal) => signal.actionIds),
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerHostedCreditReservationDispositions(
    input.legalActions,
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerResourceLifecycleActionDispositions(
    domain.resourceLifecycle ?? [],
  )) {
    addDisposition(disposition);
  }
  for (const disposition of runnerShellTradersActionDispositions(
    domain.shellTradersPipelines ?? [],
  )) {
    addDisposition(disposition);
  }
  const defenseSafetyDispositions = runnerDefenseSafetyDispositions({
    input,
    candidates,
    signals: domain.defense,
    runWindows: domain.runWindows,
    runTargets,
    terminalActionIds: new Set(
      (domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ),
    alreadyClassifiedActionIds: new Set(
      dispositions.map((entry) => entry.actionId),
    ),
  });
  for (const disposition of defenseSafetyDispositions) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    const restrictedCapacityDisposition =
      runnerRestrictedActionCapacityDisposition(
        candidate,
        candidates,
        handDevelopment,
        runTargets,
        domain.developments,
      );
    if (restrictedCapacityDisposition)
      addDisposition(restrictedCapacityDisposition);
    if (
      !domain.defense.forgoUnsafeRunCapacity &&
      candidate.semanticActionType === "run.start" &&
      candidate.runProjectionSummary?.serverId === "archives" &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId) &&
      archivesIsKnownWithoutAgenda(input) &&
      !domain.centralPressure.some(
        (signal) =>
          signal.reachable &&
          signal.runActionIds?.includes(candidate.actionId) === true &&
          (signal.runActionExclusions?.[candidate.actionId]?.length ?? 0) === 0,
      ) &&
      !domain.runWindows.some(
        (signal) =>
          signal.actionAssessments?.[candidate.actionId]?.admissible === true,
      )
    ) {
      add(
        candidate.actionId,
        "runner.pressure_central",
        "runner_archives_visible_state_has_no_agenda_payoff",
      );
    }
  }
  const coverageRejectedActionIds = new Set(
    domain.coverageGaps.flatMap((gap) => gap.rejectedSearchActionIds ?? []),
  );
  const developmentOwnedActionIds = new Set(
    domain.developments.flatMap((signal) => signal.actionIds),
  );
  const installedRecoveryOwnedActionIds = new Set(
    domain.developments
      .filter((signal) => signal.developmentId.startsWith("recovery:"))
      .flatMap((signal) => signal.actionIds),
  );
  const defenseHandBufferActionIds = new Set(
    domain.defense.handBufferActionIds ?? [],
  );
  for (const disposition of runnerDefenseSupportDispositions(
    domain.defense,
    candidates,
    optionalProgramTrashInstallDispositionActionIds,
  )) {
    addDisposition(disposition);
  }
  // A bound preparation may precede a reachable run. Keep its discovery
  // separate from the already-admitted campaign heads used by Coverage.
  const remotePreparationActionIds = new Set(
    domain.remoteContests.flatMap(
      (signal) => signal.preparationActionIds ?? [],
    ),
  );
  const admittedCampaignPreparationActionIds = new Set([
    ...domain.centralPressure.flatMap((signal) =>
      signal.reachable && signal.marginalValue > 0
        ? (signal.preparationActionIds ?? [])
        : [],
    ),
    ...domain.remoteContests.flatMap((signal) =>
      signal.reachable && signal.marginalValue > 0
        ? (signal.preparationActionIds ?? [])
        : [],
    ),
  ]);
  addRunnerCoverageRejectedSearchDispositions(
    domain,
    coverageOwnedActionIds,
    new Set([
      ...developmentOwnedActionIds,
      ...admittedCampaignPreparationActionIds,
      ...runnerDefenseCurrentHeadActionIds({
        input,
        actionCandidates: candidates,
        signals: domain.defense,
        actionDispositions: dispositions,
      }),
    ]),
    new Set(defenseSafetyDispositions.map((entry) => entry.actionId)),
    add,
  );
  const centralPreparationActionIds = new Set(
    domain.centralPressure.flatMap((signal) => [
      ...(signal.preparationActionIds ?? []),
      ...(signal.rejectedPreparationActionIds ?? []),
    ]),
  );
  for (const disposition of runnerDefenseDeferredHandBufferDispositions({
    actionCandidates: candidates,
    stateVersion: input.playerView.stateVersion,
    signals: domain.defense,
    independentlyOwnedActionIds: new Set([
      ...coverageOwnedActionIds,
      ...developmentOwnedActionIds,
      ...specializedEconomyActionIds,
      ...centralPreparationActionIds,
      ...remotePreparationActionIds,
      ...admissibleRunWindowActionIds,
      ...exposeInformationActionIds,
    ]),
    actionDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    if (
      (!runnerActionRequiresTargetedBypassPlan(candidate) &&
        !runnerActionRequiresTargetedIceTrashPlan(candidate)) ||
      centralPreparationActionIds.has(candidate.actionId) ||
      remotePreparationActionIds.has(candidate.actionId) ||
      dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      continue;
    }
    add(
      candidate.actionId,
      "runner.pressure_central",
      runnerActionRequiresTargetedIceTrashPlan(candidate)
        ? "runner_no_bound_targeted_ice_trash_route"
        : "runner_no_bound_targeted_bypass_route",
    );
  }
  const centralRuns = runnerDirectCentralRunDispositions({
    candidates,
    legalActions: input.legalActions,
    signals: domain.centralPressure,
    runTargets,
    admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  });
  for (const disposition of centralRuns.dispositions) {
    addDisposition(disposition);
  }
  for (const disposition of runnerRecurringEconomyActionDispositions(
    domain.recurringEconomy ?? [],
    candidates,
    new Set([
      ...coverageOwnedActionIds,
      ...dispositions.map((entry) => entry.actionId),
    ]),
  )) {
    addDisposition(disposition);
  }
  for (const candidate of candidates) {
    if (
      dispositions.some(
        (disposition) => disposition.actionId === candidate.actionId,
      )
    ) {
      continue;
    }
    const sourceDefinitionId = runnerCandidateSourceDefinitionId(
      input,
      candidate,
    );
    const boundCentralEvidence = runnerInactiveBoundCentralRunEvidence(
      candidate,
      centralRuns.activeRunActionIds,
      runTargets,
    );
    if (boundCentralEvidence) {
      add(candidate.actionId, "runner.pressure_central", boundCentralEvidence);
      continue;
    }
    if (runnerCandidateExecutesProgramSearch(input, candidate)) {
      if (
        coverageOwnedActionIds.has(candidate.actionId) ||
        developmentOwnedActionIds.has(candidate.actionId) ||
        coverageRejectedActionIds.has(candidate.actionId)
      ) {
        continue;
      }
      const searchAnswerAlreadyInHand = domain.coverageGaps.some(
        (gap) => gap.answerInHand,
      );
      if (searchAnswerAlreadyInHand) {
        add(
          candidate.actionId,
          "runner.rig_and_coverage",
          `runner_program_search_rejected_visible_answer_already_in_hand:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      if (
        runnerStackSearchResolvedThisTurn(input) &&
        input.playerView.own.gripOrHq.some(
          (card) => card.known && card.type === "program",
        )
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          `runner_program_search_rejected_current_turn_search_cadence:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      if (
        input.playerView.own.gripOrHq.length >= input.playerView.own.maxHandSize
      ) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          `runner_program_search_rejected_no_hand_capacity:${sourceDefinitionId ?? "unknown"}`,
        );
        continue;
      }
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        `runner_program_search_has_no_bound_useful_target:${sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    if (candidate.semanticActionType === "search.filtered_stack_to_grip") {
      if (!developmentOwnedActionIds.has(candidate.actionId)) {
        add(
          candidate.actionId,
          "runner.develop_board_and_hand",
          "runner_filtered_stack_search_has_no_bound_acquisition_route",
        );
      }
      continue;
    }
    if (
      runnerCandidateIsRemoteExposePreparation(input, candidate) &&
      !remotePreparationActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.contest_remote",
        `runner_expose_ability_has_no_bound_hidden_remote_target:${candidate.sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    const centralInformationServer =
      runnerCandidateIsCentralInformationAbility(candidate);
    if (
      centralInformationServer &&
      !centralPreparationActionIds.has(candidate.actionId) &&
      !centralRuns.activeRunActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        "runner.pressure_central",
        `runner_${centralInformationServer}_information_ability_has_no_bound_pre_run_step:${candidate.sourceDefinitionId ?? "unknown"}`,
      );
      continue;
    }
    const sameTurnAccessDefinitionId =
      runnerSameTurnAccessPreparationSourceDefinitionId(input, candidate);
    if (
      sameTurnAccessDefinitionId &&
      !centralPreparationActionIds.has(candidate.actionId) &&
      !remotePreparationActionIds.has(candidate.actionId) &&
      (runTargets.length > 0 ||
        domain.coverageGaps.length > 0 ||
        domain.defense.forgoUnsafeRunCapacity)
    ) {
      const strongestRejectedTarget = [...runTargets].sort(
        (left, right) => right.score - left.score,
      )[0];
      add(
        candidate.actionId,
        "runner.develop_board_and_hand",
        [
          "runner_same_turn_access_preparation_rejected_without_convertible_access",
          sameTurnAccessDefinitionId,
          strongestRejectedTarget
            ? `${strongestRejectedTarget.targetServerId}:${strongestRejectedTarget.pathPassability}:${strongestRejectedTarget.recommendation}`
            : (domain.coverageGaps[0]?.gapId ??
              "runner_safety_capacity_reserved"),
        ].join(":"),
      );
      continue;
    }
  }
  const unboundOneShotSearchActionIds = new Set(
    candidates
      .filter(
        (candidate) =>
          runnerCandidateIsOneShotSearch(candidate) &&
          !admittedCampaignPreparationActionIds.has(candidate.actionId) &&
          !coverageOwnedActionIds.has(candidate.actionId) &&
          !developmentOwnedActionIds.has(candidate.actionId) &&
          !dispositions.some((entry) => entry.actionId === candidate.actionId),
      )
      .map((candidate) => candidate.actionId),
  );
  const specializedPlanOwnedActionIds = new Set([
    ...admittedCampaignPreparationActionIds,
    ...runnerDefenseCurrentHeadActionIds({
      input,
      actionCandidates: candidates,
      signals: domain.defense,
      actionDispositions: dispositions,
    }),
    ...boundStrategicExchangeFundingActionIds,
    ...domain.creditBanks.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.rejectedActionIds ?? []),
    ]),
    ...(domain.installedAgendaScores ?? []).map((signal) => signal.actionId),
    ...(domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ...coverageRejectedActionIds,
    ...unboundOneShotSearchActionIds,
    ...optionalProgramTrashInstallDispositionActionIds,
    ...(domain.defense.defenseSupportInstallActionIds ?? []),
    ...(domain.defense.defenseSupportRejectedInstallActionIds ?? []),
    ...(domain.exposeInformation ?? []).flatMap((signal) => [
      ...(signal.actionIds ?? [signal.selectedActionId]),
      ...signal.rejectedActionIds,
    ]),
  ]);
  for (const action of input.legalActions) {
    if (
      action.type !== "install_card" ||
      centralPreparationActionIds.has(action.actionId) ||
      developmentOwnedActionIds.has(action.actionId) ||
      coverageOwnedActionIds.has(action.actionId) ||
      specializedPlanOwnedActionIds.has(action.actionId) ||
      dispositions.some((entry) => entry.actionId === action.actionId)
    ) {
      continue;
    }
    const candidate = candidates.find(
      (entry) => entry.actionId === action.actionId,
    );
    const sourceDefinitionId = candidate
      ? runnerCandidateSourceDefinitionId(input, candidate)
      : undefined;
    const serverId =
      (candidate ? runnerCentralPayoffServer(candidate) : undefined) ??
      (sourceDefinitionId
        ? runnerCentralPayoffServerForDefinition(sourceDefinitionId)
        : undefined);
    if (!serverId) {
      add(
        action.actionId,
        "runner.develop_board_and_hand",
        "runner_install_has_no_bound_development_or_specialized_plan",
      );
      continue;
    }
    const targetEvaluations = runTargets.filter(
      (target) =>
        target.targetServerId === serverId ||
        target.accessServerId === serverId,
    );
    const currentAccessRoute = targetEvaluations.some(
      (target) =>
        target.pathPassability === "reachable" &&
        target.score > 0 &&
        (target.recommendation === "run_now" ||
          target.recommendation === "run_if_free"),
    );
    const boundCoverageContinuation = domain.coverageGaps.some(
      (gap) =>
        (gap.targetServerId === undefined || gap.targetServerId === serverId) &&
        (gap.answerInHand || (gap.directSearchActionIds?.length ?? 0) > 0),
    );
    add(
      action.actionId,
      "runner.pressure_central",
      currentAccessRoute
        ? `runner_access_payoff_install_not_admitted_to_current_central_campaign:${serverId}`
        : boundCoverageContinuation
          ? `runner_access_payoff_install_waits_for_coverage_bound_central_campaign:${serverId}`
          : `runner_access_payoff_install_waits_for_bound_access_route:${serverId}`,
    );
  }
  for (const signal of domain.centralPressure) {
    for (const actionId of signal.rejectedPreparationActionIds ?? []) {
      if (
        !candidates.some((candidate) => candidate.actionId === actionId) ||
        specializedPlanOwnedActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      ) {
        continue;
      }
      add(
        actionId,
        "runner.pressure_central",
        `runner_access_payoff_campaign_copy_not_selected:${signal.serverId}`,
      );
    }
  }
  for (const evaluation of handDevelopment) {
    if (!evaluation.legalActionId) continue;
    // Run events are owned by the exact central/remote run route. Hand
    // development may describe their availability, but must not create a
    // second disposition authority for the same server-bound LegalAction.
    if (evaluation.developmentRole === "run_event") continue;
    const accessPayoffCandidate = candidates.find(
      (candidate) => candidate.actionId === evaluation.legalActionId,
    );
    if (
      dispositions.some((entry) => entry.actionId === evaluation.legalActionId)
    ) {
      continue;
    }
    if (
      accessPayoffCandidate !== undefined &&
      !centralPreparationActionIds.has(accessPayoffCandidate.actionId) &&
      runnerAccessPayoffDevelopmentLacksBoundAccessRoute(
        evaluation,
        accessPayoffCandidate,
        runTargets,
        domain.coverageGaps,
      )
    ) {
      const sourceCardInstanceId = runnerInstallSourceInstanceId(
        accessPayoffCandidate,
        input.legalActions.find(
          (action) => action.actionId === accessPayoffCandidate.actionId,
        ),
      );
      const actionIds = candidates
        .filter((candidate) => {
          if (
            sourceCardInstanceId === undefined ||
            candidate.actionType !== accessPayoffCandidate.actionType ||
            candidate.semanticActionType !==
              accessPayoffCandidate.semanticActionType
          ) {
            return false;
          }
          return (
            runnerInstallSourceInstanceId(
              candidate,
              input.legalActions.find(
                (action) => action.actionId === candidate.actionId,
              ),
            ) === sourceCardInstanceId
          );
        })
        .map((candidate) => candidate.actionId);
      if (!actionIds.includes(accessPayoffCandidate.actionId)) {
        actionIds.push(accessPayoffCandidate.actionId);
      }
      for (const actionId of actionIds) {
        if (
          centralPreparationActionIds.has(actionId) ||
          coverageOwnedActionIds.has(actionId) ||
          developmentOwnedActionIds.has(actionId) ||
          specializedPlanOwnedActionIds.has(actionId) ||
          dispositions.some((entry) => entry.actionId === actionId)
        ) {
          continue;
        }
        add(
          actionId,
          "runner.pressure_central",
          `runner_access_payoff_install_waits_for_bound_access_route:${runnerCentralPayoffServer(accessPayoffCandidate) ?? (evaluation.definitionId ? runnerCentralPayoffServerForDefinition(evaluation.definitionId) : undefined) ?? "unknown"}`,
        );
      }
      continue;
    }
    if (centralPreparationActionIds.has(evaluation.legalActionId)) continue;
    // A concrete investment admitted by Development supplies its own current
    // purpose. The generic hand role's lack of a need must not revoke it.
    // Capacity, reserve and other hard rejections retain their own guards.
    if (
      evaluation.deferReason === "no_current_need" &&
      developmentOwnedActionIds.has(evaluation.legalActionId)
    )
      continue;
    if (!runnerHandDevelopmentExplicitlyRejected(evaluation)) continue;
    if (coverageOwnedActionIds.has(evaluation.legalActionId)) {
      continue;
    }
    if (
      dispositions.some((entry) => entry.actionId === evaluation.legalActionId)
    ) {
      continue;
    }
    const evidenceCode = `runner_hand_development_rejected:${evaluation.deferReason}:${evaluation.cardInstanceId}`;
    const evaluatedCandidate = candidates.find(
      (candidate) => candidate.actionId === evaluation.legalActionId,
    );
    const actionIds = candidates
      .filter(
        (candidate) =>
          evaluatedCandidate !== undefined &&
          runnerHandDevelopmentRejectionForCandidate(input, candidate, [
            evaluation,
          ]) === evaluation &&
          candidate.actionType === evaluatedCandidate.actionType &&
          candidate.semanticActionType ===
            evaluatedCandidate.semanticActionType,
      )
      .map((candidate) => candidate.actionId);
    if (!actionIds.includes(evaluation.legalActionId)) {
      actionIds.push(evaluation.legalActionId);
    }
    for (const actionId of actionIds) {
      if (
        specializedPlanOwnedActionIds.has(actionId) ||
        coverageOwnedActionIds.has(actionId) ||
        defenseHandBufferActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      )
        continue;
      add(actionId, "runner.develop_board_and_hand", evidenceCode);
    }
  }
  for (const disposition of runnerDevelopmentHeapRecoveryDispositions({
    input,
    candidates,
    boundActionIds: new Set([
      ...developmentOwnedActionIds,
      ...defenseHandBufferActionIds,
      ...coverageOwnedActionIds,
      ...delegatedFundingActionIds,
    ]),
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const disposition of runnerDevelopmentDerezRepairDispositions({
    input,
    candidates,
    boundActionIds: developmentOwnedActionIds,
    existingDispositions: dispositions,
  }))
    addDisposition(disposition);
  for (const disposition of runnerCentralMultiaccessRepairDispositions({
    input,
    candidates,
    boundActionIds: developmentOwnedActionIds,
    existingDispositions: dispositions,
  }))
    addDisposition(disposition);
  for (const candidate of candidates) {
    const structuredTopHeapRecovery =
      (candidate.actionType === "activated_card_ability" ||
        candidate.actionType === "trigger_ability") &&
      runnerEffectsProvideTopTrashRecovery(candidate.functionalEffects);
    const hostedProgramRecovery =
      candidate.actionType === "activated_card_ability" &&
      runnerRecoveryActionContract(input, candidate)?.hostedTarget !==
        undefined;
    if (
      (structuredTopHeapRecovery || hostedProgramRecovery) &&
      !dispositions.some((entry) => entry.actionId === candidate.actionId) &&
      !defenseHandBufferActionIds.has(candidate.actionId) &&
      !coverageOwnedActionIds.has(candidate.actionId) &&
      !delegatedFundingActionIds.has(candidate.actionId) &&
      !installedRecoveryOwnedActionIds.has(candidate.actionId)
    ) {
      add(
        candidate.actionId,
        hostedProgramRecovery
          ? "runner.develop_board_and_hand"
          : "runner.defense_and_recovery",
        hostedProgramRecovery
          ? "runner_hosted_program_recovery_has_no_retained_hand_value"
          : "runner_top_heap_recovery_has_no_active_hand_or_coverage_need",
      );
    }
  }
  for (const action of input.legalActions) {
    const runLockRelease =
      action.type === "trigger_ability" &&
      (action.payload?.abilityId === "pay_to_remove_run_lock" ||
        action.payload?.v1920RunnerRunLockAbility === "pay_to_remove_run_lock");
    if (!runLockRelease) continue;
    const boundRoute = runnerRunLockReleaseBoundRouteDisposition(
      domain,
      action.actionId,
    );
    if (boundRoute.executable) continue;
    add(action.actionId, boundRoute.ownerModuleId, boundRoute.evidenceCode);
  }
  for (const actionId of unboundOneShotSearchActionIds) {
    add(
      actionId,
      "runner.develop_board_and_hand",
      "runner_one_shot_search_has_no_bound_target_plan",
    );
  }
  for (const signal of domain.centralPressure) {
    if (signal.reachable && signal.marginalValue > 0) continue;
    for (const actionId of Object.keys(signal.runActionExclusions ?? {})) {
      if (!candidates.some((candidate) => candidate.actionId === actionId)) {
        continue;
      }
      if (
        domain.defense.forgoUnsafeRunCapacity ||
        admissibleRunWindowActionIds.has(actionId) ||
        dispositions.some((entry) => entry.actionId === actionId)
      ) {
        continue;
      }
      add(actionId, "runner.pressure_central", signal.evidenceCode);
    }
  }
  for (const disposition of runnerRemoteRunDispositions({
    input,
    candidates,
    runTargets,
    signals: domain.remoteContests,
    forgoUnsafeRunCapacity: domain.defense.forgoUnsafeRunCapacity,
    independentlyOwnedActionIds: admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  for (const disposition of runnerCentralRunDispositions({
    input,
    candidates,
    runTargets,
    signals: domain.centralPressure,
    forgoUnsafeRunCapacity: domain.defense.forgoUnsafeRunCapacity,
    independentlyOwnedActionIds: admissibleRunWindowActionIds,
    existingDispositions: dispositions,
  })) {
    addDisposition(disposition);
  }
  addRunnerRunWindowDispositions({ domain, input, candidates, add });
  const optionalBonusRunDeclineActionIds = new Set(
    input.legalActions
      .filter(
        (action) =>
          action.type === "trigger_ability" &&
          action.payload?.runnerAbility === "decline_optional_bonus_run",
      )
      .map((action) => action.actionId),
  );
  const runWindowActionIds = new Set(
    domain.runWindows.flatMap((window) =>
      Object.keys(window.actionAssessments ?? {}),
    ),
  );
  const exactProductiveActionIds = new Set([
    ...domain.fundingNeeds.flatMap((need) =>
      "routeActionIds" in need ? need.routeActionIds : need.actionIds,
    ),
    ...coverageOwnedActionIds,
    ...(domain.defense.handBufferActionIds ?? []),
    ...(domain.defense.reactionReserveNeed?.actionIds ?? []),
    ...(domain.defense.persistentHazardCounterFundingNeed?.actionIds ?? []),
    ...(domain.defense.discardChoiceBinding
      ? [domain.defense.discardChoiceBinding.actionId]
      : []),
    ...(domain.defense.onPlayTagRemovalBinding
      ? [domain.defense.onPlayTagRemovalBinding.actionId]
      : []),
    ...(domain.defense.programTrashBackupBinding
      ? [domain.defense.programTrashBackupBinding.actionId]
      : []),
    ...(domain.defense.damageReplacementBinding
      ? [domain.defense.damageReplacementBinding.actionId]
      : []),
    ...(domain.defense.maintenancePreventionChoice
      ? [domain.defense.maintenancePreventionChoice.actionId]
      : []),
    ...domain.creditBanks.flatMap((signal) => signal.actionIds),
    ...(domain.recurringEconomy ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.installedCardLiquidationChoices ?? []).map(
      (signal) => signal.actionId,
    ),
    ...(domain.installedAgendaScores ?? []).map((signal) => signal.actionId),
    ...(domain.terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
    ...(domain.resourceLifecycle ?? []).flatMap((signal) => signal.actionIds),
    ...(domain.shellTradersPipelines ?? []).flatMap(
      (signal) => signal.actionIds,
    ),
    ...domain.centralPressure.flatMap((signal) => [
      ...(signal.runActionIds ?? []),
      ...(signal.preparationActionIds ?? []),
    ]),
    ...domain.remoteContests.flatMap((signal) => [
      ...(signal.preparationActionIds ?? []),
      ...Object.entries(signal.runActionAssessments).flatMap(
        ([actionId, assessment]) =>
          assessment.verdict === "executable" ? [actionId] : [],
      ),
    ]),
    ...domain.developments.flatMap((signal) => [
      ...signal.actionIds,
      ...(signal.fundingRouteActionIds ?? []),
    ]),
    ...exposeInformationActionIds,
    ...admissibleRunWindowActionIds,
  ]);
  for (const candidate of candidates) {
    const action = input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (
      exactProductiveActionIds.has(candidate.actionId) ||
      dispositions.some((entry) => entry.actionId === candidate.actionId) ||
      candidate.sourceKind !== "card" ||
      candidate.sourceCardInstanceId === undefined ||
      action?.side !== "runner" ||
      (action.type !== "activated_card_ability" &&
        action.type !== "trigger_ability") ||
      action.source !== candidate.sourceCardInstanceId ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.payload?.cardId !== candidate.sourceCardInstanceId ||
      action.payload?.cardImplementationCapabilityBindingKind !==
        "card_spec_capability_key" ||
      typeof action.payload?.cardImplementationAbilityKey !== "string" ||
      action.payload.cardImplementationAbilityKey !== "trash_source_action" ||
      action.payload?.cardImplementationTrashesSource !== true
    ) {
      continue;
    }
    addUnknown(
      candidate.actionId,
      "runner.resource_lifecycle",
      `runner_resource_self_trash_assessment_unknown:${action.payload.cardImplementationAbilityKey}`,
    );
  }
  return dispositions.filter(
    (entry) =>
      !optionalBonusRunDeclineActionIds.has(entry.actionId) &&
      (!runWindowActionIds.has(entry.actionId) ||
        entry.ownerModuleId === "runner.convert_run_window"),
  );
}

function runnerBoundStrategicExchangeFundingActionIds(
  domain: RunnerPlanDomain,
): Set<string> {
  return new Set(
    domain.fundingNeeds.flatMap((need) =>
      need.kind === "parent_plan_support" &&
      need.gap > 0 &&
      runnerFundingNeedHasMaterialParent(domain, need) &&
      (need.driver.kind === "run" || need.driver.kind === "contest")
        ? need.routeActionIds
        : [],
    ),
  );
}

type RunnerFundingOwnershipDomain = Pick<
  RunnerPlanDomain,
  | "fundingNeeds"
  | "coverageGaps"
  | "defense"
  | "resourceLifecycle"
  | "centralPressure"
  | "remoteContests"
  | "developments"
>;

export function runnerDelegatedFundingActionIds(
  input: AiDecisionInput,
  domain: RunnerFundingOwnershipDomain,
  candidates: readonly ActionSemanticCandidate[],
  stateVersion: number,
): Set<string> {
  const actionIds = new Set<string>();
  for (const need of domain.fundingNeeds) {
    if (
      need.gap <= 0 ||
      (need.kind === "parent_plan_support" &&
        !runnerFundingNeedHasMaterialParent(domain, need))
    ) {
      continue;
    }
    for (const actionId of need.kind === "develop_liquidity"
      ? need.actionIds
      : need.routeActionIds) {
      actionIds.add(actionId);
    }
  }
  for (const gap of domain.coverageGaps) {
    if (!gap.answerInHand || (gap.fundingGap ?? 0) <= 0) continue;
    const preparationAvailable = (gap.preparationActionIds ?? []).some(
      (actionId) =>
        candidates.some((candidate) => candidate.actionId === actionId),
    );
    const installAvailable = candidates.some((candidate) => {
      if (candidate.semanticActionType !== "install.card") return false;
      if (
        gap.installActionIds !== undefined &&
        !gap.installActionIds.includes(candidate.actionId)
      ) {
        return false;
      }
      const sourceDefinitionId = runnerCandidateSourceDefinitionId(
        input,
        candidate,
      );
      return (
        sourceDefinitionId !== undefined &&
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(sourceDefinitionId),
          gap.requiredRole,
        )
      );
    });
    const sameTurnConversionNeedsFunding =
      gap.sameTurnRunConversion !== undefined;
    if (
      !sameTurnConversionNeedsFunding &&
      (preparationAvailable || installAvailable)
    ) {
      continue;
    }
    for (const actionId of gap.fundingActionIds) actionIds.add(actionId);
  }
  if (
    runnerDefenseTagClearFundingIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.tagClearFundingNeed?.actionIds ??
      []) {
      actionIds.add(actionId);
    }
  }
  if (
    runnerDefenseReactionReserveIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.reactionReserveNeed?.actionIds ??
      []) {
      actionIds.add(actionId);
    }
  }
  if (
    runnerDefensePersistentCounterFundingIsCurrentPhase({
      actionCandidates: candidates,
      stateVersion,
      signals: domain.defense,
    })
  ) {
    for (const actionId of domain.defense.persistentHazardCounterFundingNeed
      ?.actionIds ?? [])
      actionIds.add(actionId);
  }
  return actionIds;
}

function runnerFundingNeedHasMaterialParent(
  domain: Pick<
    RunnerPlanDomain,
    "resourceLifecycle" | "centralPressure" | "remoteContests" | "developments"
  >,
  need: Extract<RunnerFundingNeedSignal, { kind: "parent_plan_support" }>,
): boolean {
  if (need.driver.kind === "development") {
    return domain.developments.some(
      (signal) =>
        signal.developmentId === need.driver.targetId &&
        signal.supportNeedId === need.needId &&
        signal.value > 0,
    );
  }
  if (need.driver.kind === "resource_lifecycle") {
    return (domain.resourceLifecycle ?? []).some(
      (signal) =>
        signal.sourceCardInstanceId === need.driver.targetId &&
        signal.supportNeedId === need.needId &&
        (signal.marginalValue ?? 0) > 0,
    );
  }
  return runnerRunFundingParentHasCurrentNeed(domain, need);
}

function runnerDrawActionHasCurrentPlanPurpose(
  candidate: ActionSemanticCandidate,
  domain: RunnerPlanDomain,
): boolean {
  if (candidate.semanticActionType !== "draw.card") return false;
  return (
    runnerDrawActionHasCurrentCoveragePurpose(candidate, domain) ||
    runnerDrawActionHasCurrentNonCoveragePlanPurpose(candidate, domain)
  );
}

function runnerDrawActionHasCurrentNonCoveragePlanPurpose(
  candidate: ActionSemanticCandidate,
  domain: RunnerPlanDomain,
): boolean {
  if (candidate.semanticActionType !== "draw.card") return false;
  return (
    (domain.defense.handSize < domain.defense.minimumHandBuffer &&
      domain.defense.handBufferActionIds?.includes(candidate.actionId) ===
        true) ||
    domain.developments.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    ) ||
    (domain.recurringEconomy ?? []).some(
      (signal) =>
        signal.phase === "hold" &&
        signal.actionIds.includes(candidate.actionId),
    ) ||
    domain.centralPressure.some((signal) =>
      signal.preparationActionIds?.includes(candidate.actionId),
    ) ||
    domain.remoteContests.some((signal) =>
      signal.preparationActionIds?.includes(candidate.actionId),
    )
  );
}

type RunnerDecisionFacts = {
  handDevelopment: RunnerHandDevelopmentEvaluation[];
  economyKey: string;
  economy: RunnerEconomyPosture;
  runTargets: RunnerRunTargetEvaluation[];
};

type RunnerCoverageContext = {
  input: AiDecisionInput;
  actionCandidates: readonly ActionSemanticCandidate[];
  deckCapabilities: DeckCapabilityProfile;
  strategicIntent: RunnerStrategicIntentProfile;
  previous: ResidentPlanPortfolio | undefined;
  assessProgramInstallTarget: RunnerDevelopmentInstallServices["assessCard"];
};

type RunnerDomainContext = RunnerCoverageContext & {
  evaluateInstallOption: Parameters<typeof optionalGripInstallDevelopments>[2];
  restrictedProgramInstallSequenceDevelopments: RunnerPlanDomain["developments"];
  activeRunRoot: ActiveRunnerRunRoot | undefined;
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined;
  exposeInformation: readonly RunnerExposeInformationSignal[];
  discardChoiceBinding: RunnerDiscardChoiceBinding | undefined;
  discardKeepScore: DiscardKeepScorer | undefined;
};

function discoverRunnerCoverageForFrame(
  context: RunnerCoverageContext,
  runFacts?: Pick<RunnerDecisionFacts, "runTargets" | "economy">,
): RunnerCoverageGapSignal[] {
  const {
    input,
    actionCandidates: candidates,
    deckCapabilities,
    strategicIntent,
    previous,
    assessProgramInstallTarget,
  } = context;
  const installedRoles = new Set(
    (input.playerView.own.rig ?? [])
      .filter((card) => card.maintenance !== true)
      .flatMap((card) => rolesForDeckDoctrineCard(card.definitionId)),
  );
  const discoveredCoverageGaps = uniqueCoverageGaps(
    input,
    candidates,
    runFacts,
    installedRoles,
    deckCapabilities,
    strategicIntent,
    runnerKnownNeedDrawFacts(input),
    {
      assessProgramInstallTarget,
      runnerRemoteHasCurrentContestMaterial,
      runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash,
      runnerRunTargetCanConvertNow,
      runnerRunFundingSupport,
      runnerCentralPressureHasMaterialMarginalValue,
      runnerCentralPressureCadence,
      runnerExactFundingRouteContract,
    },
  );
  const paymentCoverage = runnerRemoteCoveragePaymentNeed(
    input,
    previous,
  )?.coverageGap;
  return paymentCoverage
    ? [
        ...discoveredCoverageGaps.filter(
          (gap) => gap.gapId !== paymentCoverage.gapId,
        ),
        paymentCoverage,
      ]
    : discoveredCoverageGaps;
}

function prepareRunnerDomain(
  context: RunnerDomainContext,
  facts: RunnerDecisionFacts,
  rigDemandProjection?: RunnerRigDemandProjection,
  discoveredCoverageGaps?: RunnerCoverageGapSignal[],
) {
  const {
    input,
    actionCandidates: candidates,
    deckCapabilities,
    strategicIntent,
    activeRunRoot,
    runRiskReassessment,
    exposeInformation,
    previous,
    discardChoiceBinding,
    restrictedProgramInstallSequenceDevelopments,
    discardKeepScore,
    assessProgramInstallTarget,
  } = context;
  const { economy, handDevelopment, runTargets } = facts;
  const currentCredits = input.playerView.own.credits;
  const remainingClicks = input.playerView.own.clicks;
  const projectedCoverageGaps =
    discoveredCoverageGaps ?? discoverRunnerCoverageForFrame(context, facts);
  const rigCoverageGaps = rigDemandProjection
    ? bindRunnerRigDemandProjectionToCoverageGaps({
        input,
        coverageGaps: projectedCoverageGaps,
        projection: rigDemandProjection,
      })
    : projectedCoverageGaps;
  const coverageGaps = bindRunnerSparePartMemoryCoverage(
    input,
    rigCoverageGaps,
    handDevelopment,
    discardKeepScore,
    assessProgramInstallTarget,
  );

  let runOwners: ReturnType<typeof buildRunOwners> | undefined;
  function buildRunOwners() {
    const economyReserve = runnerEconomyReserveFacts(input, economy);
    const defenseHandBuffer = runnerDefenseHandBufferFacts(
      input,
      runTargets,
      (target) =>
        runnerRunTargetCanConvertNow(input, economy, target, candidates),
    );
    const { handSize, damageThreat, minimumHandBuffer } = defenseHandBuffer;
    const defenseSupport = runnerDefenseSupportSignals(
      input,
      candidates,
      handDevelopment,
    );
    const { defenseSupportAllInstallActionIds } = defenseSupport;
    const {
      turnLiquidityFundingNeeds,
      portfolioReserveFundingNeeds,
      forgoTerminalDeckPressureCapacity,
    } = buildRunnerEconomySignals({
      input,
      candidates,
      economy,
      handDevelopment,
      previous,
      currentTurnKey: turnKey(input),
      reserve: economyReserve,
      minimumHandBuffer,
      findFundingRoute: (request) =>
        runnerExactFundingRouteContract(input, candidates, request),
    });
    const terminalContestThreat = runnerTerminalContestThreat(input);
    const exactCoverageRecoveryActionIds = new Set(
      coverageGaps.flatMap((gap) => [
        ...gap.directSearchActionIds,
        ...(gap.heapRecoveryPreparation
          ? [gap.heapRecoveryPreparation.actionId]
          : []),
      ]),
    );
    const accessPayoffCampaignSignals = runnerCentralPressureDevelopmentSignals(
      input,
      candidates,
      handDevelopment,
      runTargets,
      coverageGaps,
      strategicIntent,
      economy,
      minimumHandBuffer,
    );
    const runLockReleaseRoutes = runnerRunLockReleaseRoutes(
      input,
      candidates,
      previous,
    );
    const recurringEconomy = runnerRecurringEconomySignals(
      input,
      candidates,
      runTargets,
      economy,
      handDevelopment,
      strategicIntent,
      (target) => runnerRunHasExactUrgency(input, target),
      runLockReleaseRoutes,
    );
    const recurringEconomyRunDeferralEvidenceCode =
      runnerRecurringEconomyRunDeferral(recurringEconomy);
    const {
      defense: baseDefense,
      forgoUnsafeRunCapacity,
      runOnlyActionCapacity,
      confirmedDamageTaxedDrawActionIdSet,
    } = buildRunnerDefenseSignals({
      input,
      candidates,
      runTargets,
      strategicIntent,
      handBuffer: defenseHandBuffer,
      support: defenseSupport,
      exactCoverageRecoveryActionIds,
      forgoTerminalDeckPressureCapacity,
      discardChoiceBinding,
      services: {
        findFundingRoute: (request) =>
          runnerExactFundingRouteContract(input, candidates, request),
        runCanConvertNow: (target) =>
          runnerRunTargetCanConvertNow(input, economy, target, candidates),
      },
    });
    const recentSafetyAbort =
      runnerRecentFutureEncounterDamageSafetyAbort(input);
    // A preparation head and Defense must share the same current Grip
    // constraint. Keep exact urgent run offers eligible for their own owner.
    const targetedPreparationCandidates = candidates.filter(
      (candidate) =>
        !runnerNextCorpTurnGripBlocksAction(input, candidate, baseDefense) ||
        runTargets.some(
          (target) =>
            target.actionId === candidate.actionId &&
            runnerRunHasExactUrgency(input, target),
        ),
    );
    const { accessPayoffFundingNeeds, effectiveAccessPayoffCampaignSignals } =
      buildRunnerCentralPressureFunding({
        input,
        candidates,
        accessPayoffCampaignSignals,
        currentCredits,
        remainingClicks,
      });
    const constrainedRunCandidates =
      runOnlyActionCapacity && !forgoUnsafeRunCapacity
        ? bestRunTargetsByServer(input, economy, runTargets, candidates)
            .filter(
              (evaluation) =>
                evaluation.pathPassability === "reachable" &&
                evaluation.knownAccessState !== "known_no_current_payoff" &&
                !(
                  evaluation.targetServerId === "archives" &&
                  evaluation.hqInspection === undefined &&
                  archivesIsKnownWithoutAgenda(input)
                ) &&
                (evaluation.recommendation === "run_now" ||
                  evaluation.recommendation === "run_if_free") &&
                evaluation.score > 0,
            )
            .sort(
              (left, right) =>
                right.score - left.score ||
                left.targetServerId.localeCompare(right.targetServerId) ||
                left.actionId.localeCompare(right.actionId),
            )
            .slice(0, 1)
            .flatMap((evaluation) => {
              const candidate = candidates.find(
                (entry) => entry.actionId === evaluation.actionId,
              );
              return candidate
                ? [
                    {
                      candidate,
                      serverId: evaluation.targetServerId,
                      marginalValue: evaluation.score,
                      evidenceCode:
                        evaluation.evidence[0] ??
                        "best_restricted_run_capacity_target",
                    },
                  ]
                : [];
            })
        : [];
    function centralAndDefense(currentGaps: RunnerPlanDomain["coverageGaps"]) {
      const baseCentralPressure = buildRunnerCentralPressureSignals({
        input,
        candidates,
        targetedPreparationCandidates,
        strategicIntent,
        economy,
        runTargets,
        handDevelopment,
        previous,
        runLockReleaseRoutes,
        coverageGaps: currentGaps,
        damageThreat,
        recentSafetyAbort,
        handSize,
        minimumHandBuffer,
        forgoUnsafeRunCapacity,
        constrainedRunCandidates,
        effectiveAccessPayoffCampaignSignals,
        activeRunRoot,
        recurringEconomyRunDeferralEvidenceCode,
      });
      return bindRunnerCentralSelfTagProtection({
        input,
        candidates,
        runTargets,
        centralPressure: baseCentralPressure,
        defense: baseDefense,
      });
    }
    const { centralPressure, defense } = centralAndDefense(coverageGaps);
    const remoteContests = buildRunnerRemoteContestSignals({
      input,
      previous,
      candidates,
      targetedPreparationCandidates,
      runTargets,
      runLockReleaseRoutes,
      economy,
      coverageGaps,
      terminalContestThreat,
      recentSafetyAbort,
      damageThreat,
      forgoUnsafeRunCapacity,
      constrainedRunCandidates,
      handDevelopment,
      recurringEconomyRunDeferralEvidenceCode,
      activeRunRoot,
    });
    return {
      centralPressure,
      remoteContests,
      defense,
      centralAndDefense,
      minimumHandBuffer,
      defenseSupportAllInstallActionIds,
      effectiveAccessPayoffCampaignSignals,
      accessPayoffFundingNeeds,
      recurringEconomy,
      runLockReleaseRoutes,
      forgoUnsafeRunCapacity,
      recentSafetyAbort,
      confirmedDamageTaxedDrawActionIdSet,
      turnLiquidityFundingNeeds,
      portfolioReserveFundingNeeds,
    };
  }

  return {
    rawCoverageGaps: projectedCoverageGaps,
    coverageGapsForRigDemand() {
      // A gap can supply a parent binding only after the requesting owner
      // admits that same need in this frame.
      const gaps = coverageGaps.some((gap) => gap.requesterPlanInstanceId)
        ? reconcileRunnerCoverageRequesterBindings({
            coverageGaps,
            ...(runOwners ??= buildRunOwners()),
          })
        : coverageGaps;
      return bindRunnerCoverageSearchProgramTrashSacrifices(
        input,
        { coverageGaps: gaps },
        assessProgramInstallTarget,
      ).coverageGaps;
    },
    finish(
      runWindowActionAssessments: NonNullable<
        RunnerPlanDomain["runWindows"][number]["actionAssessments"]
      >,
    ): RunnerPlanDomain {
      const {
        centralPressure: initialCentralPressure,
        remoteContests,
        defense: initialDefense,
        centralAndDefense,
        minimumHandBuffer,
        defenseSupportAllInstallActionIds,
        effectiveAccessPayoffCampaignSignals,
        accessPayoffFundingNeeds,
        recurringEconomy,
        runLockReleaseRoutes,
        forgoUnsafeRunCapacity,
        recentSafetyAbort,
        confirmedDamageTaxedDrawActionIdSet,
        turnLiquidityFundingNeeds,
        portfolioReserveFundingNeeds,
      } = (runOwners ??= buildRunOwners());
      const handRotationAssessment = assessRunnerHandRotation(
        input,
        handDevelopment,
      );
      const installedCardLiquidationChoice =
        runnerInstalledCardLiquidationChoiceSignal(input, candidates);
      const liquiditySaturationOptionDevelopment =
        runnerLiquiditySaturationOptionDevelopment(
          input,
          Math.max(10, economy.desiredCreditReserve + 3),
        );
      const shellTradersPipelines = buildRunnerShellTradersPipelineSignals({
        input,
        candidates,
        coverageGaps,
        handDevelopment,
        strategicIntent,
        deckCapabilities,
      });
      const resourceLifecycle = runnerResourceLifecycleSignals(
        input,
        candidates,
        (request) =>
          runnerExactFundingRouteContract(input, candidates, request),
      );
      const installedAgendaScores = runnerInstalledAgendaScoreSignals(
        input,
        candidates,
      );
      const immediateAgendaPointTerminalWins =
        runnerImmediateAgendaPointTerminalWinSignals(input, candidates);
      const immediateAgendaPointDevelopments =
        runnerImmediateAgendaPointDevelopmentSignals(
          input,
          candidates,
          immediateAgendaPointTerminalWins,
        );
      const prospectiveCreditBanks = runnerCreditBankSignals(
        input,
        candidates,
        deckCapabilities,
        economy,
        runTargets,
        handDevelopment,
        initialDefense.minimumHandBuffer,
        {
          hasExactRunUrgency: (target) =>
            runnerRunHasExactUrgency(input, target),
          turnLiquidityFundingNeeds: [
            ...portfolioReserveFundingNeeds,
            ...turnLiquidityFundingNeeds,
          ],
          requiredPostRunReserve: (target) =>
            runnerRunRequiredPostRunReserve(input, candidates, economy, target),
          terminalVisibleHazardFundingGap: (target) =>
            runnerTerminalRemoteContestVisibleHazardFundingGap(input, target),
          isDirectlyMandatoryRun: (target) =>
            runnerTerminalRemoteContestIsDirectlyMandatory(input, target),
          terminalKnownPathFundingGap: (target) =>
            runnerTerminalRemoteLastChanceKnownPathFundingGap(input, target),
          quoteRunAfterCashout: (target, actionId) => {
            const fundingCandidate = candidates.find(
              (candidate) => candidate.actionId === actionId,
            );
            return fundingCandidate
              ? quoteRunnerRunAfterGuaranteedFunding({
                  input,
                  deckCapabilities,
                  fundingCandidate,
                  runActionId: target.actionId,
                  targetServerId: target.targetServerId,
                })
              : undefined;
          },
          quoteRunAfterCashoutRoute: (target, actionIds) => {
            const fundingCandidates = actionIds.map((actionId) =>
              candidates.find((candidate) => candidate.actionId === actionId),
            );
            if (fundingCandidates.some((candidate) => candidate === undefined))
              return undefined;
            return quoteRunnerRunAfterGuaranteedBankCashouts({
              input,
              deckCapabilities,
              fundingCandidates: fundingCandidates as ActionSemanticCandidate[],
              runActionId: target.actionId,
              targetServerId: target.targetServerId,
            });
          },
          developmentFundingRoute: (target) =>
            runnerSameTurnDevelopmentFundingRoute(input, candidates, target),
          runFundingAfterCashout: (target, actionId) =>
            runnerBankRunFundingContinuation(
              input,
              candidates,
              deckCapabilities,
              target,
              actionId,
            ),
        },
      );
      const runFundingNeeds = bestRunTargetsByServer(
        input,
        economy,
        runTargets,
        candidates,
      ).flatMap((evaluation) => {
        const safetyBlocked =
          recentSafetyAbort?.serverId === evaluation.targetServerId ||
          forgoUnsafeRunCapacity ||
          (evaluation.targetKind === "remote" &&
            runnerRemoteHasKnownIceScheduledForRunnerTurnEndTrash(
              input,
              evaluation.targetServerId,
            ));
        const support = safetyBlocked
          ? undefined
          : runnerRunFundingSupport(
              input,
              economy,
              evaluation,
              runTargets,
              candidates,
            );
        const bankFunding = support
          ? prospectiveCreditBanks.find(
              (bank) =>
                bank.runFunding?.parentPlanInstanceId ===
                  support.parentPlanInstanceId &&
                bank.runFunding.needId === support.needId,
            )?.runFunding
          : undefined;
        return support
          ? [
              {
                kind: "parent_plan_support" as const,
                needId: support.needId,
                driver: support.driver,
                targetCredits: support.targetCredits,
                currentCreditsAtRevalidation: currentCredits,
                gap: support.gap,
                priorityClass: support.priorityClass,
                parentPlanInstanceId: support.parentPlanInstanceId,
                revalidation: {
                  stateVersion: input.playerView.stateVersion,
                  status: "material_parent_open" as const,
                },
                routeActionIds: support.routeActionIds,
                routeAssessment: support.routeAssessment,
                evidenceCode: support.evidenceCode,
                ...(bankFunding
                  ? {
                      providerModuleId: "runner.credit_bank" as const,
                      gap: bankFunding.gap,
                      targetCredits: currentCredits + bankFunding.gap,
                      routeActionIds: [
                        bankFunding.routeAssessment.firstStepActionId!,
                      ],
                      routeAssessment: bankFunding.routeAssessment,
                    }
                  : {}),
              },
            ]
          : [];
      });
      const runLockFundingNeeds: RunnerCorePlanDomain["fundingNeeds"] =
        runLockReleaseRoutes.flatMap((route) =>
          route.supportNeedId && route.fundingGap > 0
            ? [
                {
                  kind: "parent_plan_support" as const,
                  needId: route.supportNeedId,
                  driver: {
                    kind: isRemoteServerId(route.serverId)
                      ? ("contest" as const)
                      : ("run" as const),
                    targetId: route.serverId,
                    reasonCode: "release_run_lock_for_bound_run_plan",
                  },
                  targetCredits: route.targetCredits,
                  currentCreditsAtRevalidation: currentCredits,
                  gap: route.fundingGap,
                  priorityClass: route.terminal
                    ? ("P2" as const)
                    : ("P4" as const),
                  parentPlanInstanceId: route.parentPlanInstanceId,
                  revalidation: {
                    stateVersion: input.playerView.stateVersion,
                    status: "material_parent_open" as const,
                  },
                  ...runnerExactFundingRouteContract(input, candidates, {
                    demandId: route.supportNeedId,
                    sourcePlanId: route.parentPlanInstanceId,
                    purpose: "foreground_plan",
                    priority: route.terminal
                      ? "acute_hard_plan_blocker"
                      : "current_foreground_plan",
                    hardness: "hard",
                    deadline: "end_of_current_turn",
                    targetCredits: route.targetCredits,
                    remainingClicks: Math.max(
                      0,
                      input.playerView.own.clicks - 1,
                    ),
                    allowStrategicExchange: true,
                    evidence: [
                      route.projectionEvidenceCode,
                      "run_lock_release_conversion_click_reserved:1",
                    ],
                  }),
                  evidenceCode: route.projectionEvidenceCode,
                },
              ]
            : [],
        );
      const resourceLifecycleFundingNeeds = runnerResourceLifecycleFundingNeeds(
        resourceLifecycle,
        currentCredits,
        input.playerView.stateVersion,
      );
      const protectedCreditBanks = bindRunnerCreditBankDefenseFunding(
        input,
        candidates,
        initialDefense,
        reconcileRunnerCreditBankRunFunding(
          prospectiveCreditBanks,
          input.playerView.stateVersion,
          { centralPressure: initialCentralPressure, remoteContests },
        ),
      );
      const coverageBankSupport = bindRunnerCreditBankCoverageFunding(
        input,
        candidates,
        coverageGaps,
        protectedCreditBanks,
        handDevelopment,
      );
      const { coverageGaps: fundedCoverageGaps } = coverageBankSupport;
      // Only a bound bank executor can displace the last-chance Central route.
      const urgentBankSupport = fundedCoverageGaps.some(
        (gap) =>
          gap.bankFunding !== undefined &&
          gap.bankFunding.actionId ===
            gap.sameTurnRunConversion?.bankCashOutActionId,
      );
      const { centralPressure, defense } = urgentBankSupport
        ? centralAndDefense(fundedCoverageGaps)
        : { centralPressure: initialCentralPressure, defense: initialDefense };
      const runFundingParents = { centralPressure, remoteContests };
      const creditBanks = urgentBankSupport
        ? reconcileRunnerCreditBankRunFunding(
            coverageBankSupport.creditBanks,
            input.playerView.stateVersion,
            runFundingParents,
          )
        : coverageBankSupport.creditBanks;
      const preDevelopmentFundingNeeds = uniqueBy(
        [
          ...runFundingNeeds.filter((need) =>
            runnerRunFundingParentHasCurrentNeed(runFundingParents, need),
          ),
          ...runLockFundingNeeds.filter(
            (need) =>
              need.kind === "parent_plan_support" &&
              runnerRunFundingParentHasCurrentNeed(runFundingParents, need),
          ),
          ...resourceLifecycleFundingNeeds,
          ...accessPayoffFundingNeeds,
          ...portfolioReserveFundingNeeds,
          ...turnLiquidityFundingNeeds,
        ],
        (need) => need.needId,
      );
      const delegatedFundingActionIds = runnerDelegatedFundingActionIds(
        input,
        {
          fundingNeeds: preDevelopmentFundingNeeds,
          coverageGaps: fundedCoverageGaps,
          defense,
          resourceLifecycle,
          centralPressure,
          remoteContests,
          developments: [],
        },
        candidates,
        input.playerView.stateVersion,
      );
      const rejectedCreditBankActionIds = new Set(
        creditBanks.flatMap((signal) => signal.rejectedActionIds ?? []),
      );
      const coverageOwnedActionIds = runnerCoverageOwnedActionIds(
        input,
        candidates,
        fundedCoverageGaps,
      );
      const coverageSearchActionIds = new Set(
        fundedCoverageGaps.flatMap((gap) => [
          ...(gap.directSearchActionIds ?? []),
          ...(gap.preparationActionIds ?? []),
          ...(gap.searchEngineSetupActionIds ?? []),
          ...(gap.drawForAnswerActionIds ?? []),
          ...(gap.installActionIds ?? []),
          ...(gap.directSearchChoiceBindings ?? []).map(
            (binding) => binding.actionId,
          ),
        ]),
      );
      const { cardDevelopments, developmentFundingNeeds } =
        buildRunnerCardDevelopmentSignals({
          handDevelopment,
          effectiveAccessPayoffCampaignSignals,
          recurringEconomy,
          candidates,
          confirmedDamageTaxedDrawActionIdSet,
          input,
          coverageOwnedActionIds,
          coverageGaps: fundedCoverageGaps,
          centralPressure,
          runTargets,
          creditBanks,
          resourceLifecycle,
          installedAgendaScores,
          immediateAgendaPointTerminalWins,
          immediateAgendaPointDevelopments,
          shellTradersPipelines,
          defenseSupportAllInstallActionIds,
          exposeInformation,
          delegatedFundingActionIds,
          economy,
          minimumHandBuffer,
          assessProgramInstallTarget,
          discardKeepScore,
          remainingClicks,
          rejectedCreditBankActionIds,
          coverageSearchActionIds,
        });
      const fundingNeeds = uniqueBy(
        [...preDevelopmentFundingNeeds, ...developmentFundingNeeds],
        (need) => need.needId,
      );
      const developments = [
        ...runnerUniqueCleanupDevelopments(input, candidates),
        ...normalMaintenanceDrawDevelopments(input, candidates),
        ...stackInspectionDevelopments(input, candidates, discardKeepScore),
        ...runnerHardwareSearchDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          minimumHandBuffer,
        ),
        ...handDiscardDevelopments(input, candidates, discardKeepScore),
        ...optionalGripInstallDevelopments(
          input,
          candidates,
          context.evaluateInstallOption,
          assessProgramInstallTarget,
        ),
        ...runnerEventInstallChoiceDevelopmentSignals(
          input,
          candidates,
          previous,
        ),
        ...immediateAgendaPointDevelopments,
        ...cardDevelopments,
        ...restrictedProgramInstallSequenceDevelopments,
        ...runnerProgramSearchStrategyDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          fundedCoverageGaps,
          handDevelopment,
          minimumHandBuffer,
          previous,
        ),
        ...runnerGenericDrawDevelopmentSignals(
          input,
          candidates,
          strategicIntent,
          fundedCoverageGaps,
          handRotationAssessment,
          liquiditySaturationOptionDevelopment,
          economy,
        ),
      ];
      const { runWindows } = buildRunnerRunWindowSignals({
        previous,
        candidates,
        input,
        economy,
        activeRunRoot,
        runRiskReassessment,
        runWindowActionAssessments,
        runTargets,
      });
      const coverageGapsWithResidentRequesters =
        reconcileRunnerCoverageRequesterBindings({
          coverageGaps: fundedCoverageGaps,
          centralPressure,
          remoteContests,
        });
      return {
        fundingNeeds,
        maintenanceIncomeRepairs: runnerMaintenanceIncomeRepairSignals(
          input,
          candidates,
        ),
        coverageGaps: coverageGapsWithResidentRequesters,
        creditBanks,
        recurringEconomy,
        installedCardLiquidationChoices: installedCardLiquidationChoice
          ? [installedCardLiquidationChoice]
          : [],
        resourceLifecycle,
        installedAgendaScores,
        shellTradersPipelines,
        defense,
        terminalWins: runnerTerminalWinSignals(
          input,
          candidates,
          immediateAgendaPointTerminalWins,
        ),
        centralPressure,
        remoteContests,
        developments,
        exposeInformation: exposeInformation.map((signal) =>
          structuredClone(signal),
        ),
        runWindows,
        runTargetEvaluations: runTargets.map((evaluation) =>
          structuredClone(evaluation),
        ),
      };
    },
  };
}

function corpContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  discardKeepScore: DiscardKeepScorer | undefined,
): PlanSchedulerContext {
  const sourceBoundCandidates = bindCurrentCorpHandArchiveSemantics(
    input,
    candidates.map((candidate) => {
      if (candidate.sourceDefinitionId || !candidate.sourceCardInstanceId) {
        return candidate;
      }
      const visibleSource = visibleOwnCardByInstanceId(
        input,
        candidate.sourceCardInstanceId,
      );
      return visibleSource?.definitionId
        ? { ...candidate, sourceDefinitionId: visibleSource.definitionId }
        : candidate;
    }),
  );
  const rawDomain = buildCorpDomain(input, sourceBoundCandidates, previous);
  const discoveredDomain = {
    ...rawDomain,
    handManagement: [
      ...corpHandArchivePreparationSignals(
        input,
        sourceBoundCandidates,
        rawDomain.scoreProjects,
        rawDomain.centralDefenseAllocation,
      ),
      ...corpHandArchiveFunctionSignals(
        input,
        sourceBoundCandidates,
        rawDomain.ambushes,
      ),
      ...hqUpgradeActivationSignals(input, sourceBoundCandidates),
      ...upgradeExchangeSearchSignals(input, sourceBoundCandidates),
      ...rawDomain.handManagement,
    ],
  };
  const inventoryFor = prepareCorpHandInventoryFacts(
    input,
    sourceBoundCandidates,
  );
  const preArbitrationHandFacts = inventoryFor(
    corpHandDomainRouteClaims(discoveredDomain),
    [],
  );
  const forcedHandChoiceSignal =
    upgradeExchangeChoiceSignal(
      input,
      sourceBoundCandidates,
      rawDomain.scoreProjects,
      rawDomain.centralDefenseAllocation,
    ) ??
    corpUniqueCleanupSignal(input, sourceBoundCandidates) ??
    corpHqRetainPaymentSignal(input, sourceBoundCandidates, discardKeepScore) ??
    hqUpgradeChoiceSignal(
      input,
      sourceBoundCandidates,
      rawDomain.scoreProjects,
      rawDomain.centralDefenseAllocation,
    ) ??
    corpPrintedDrawChoiceSignal(input, sourceBoundCandidates) ??
    corpScoreBuildChoiceSignal(input, sourceBoundCandidates) ??
    corpHandArchiveChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
      preArbitrationHandFacts,
    ) ??
    corpRdReorderChoiceSignal(input, sourceBoundCandidates, discardKeepScore) ??
    corpOptionalStartDrawSignal(input, sourceBoundCandidates) ??
    corpStrategicPlanningGroupDrawChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
    ) ??
    corpCorporateShuffleHqChoiceSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
    ) ??
    corpDiscardWindowSignal(
      input,
      sourceBoundCandidates,
      discardKeepScore,
      discoveredDomain,
      preArbitrationHandFacts,
    );
  const baseDomain: CorpPlanDomain = forcedHandChoiceSignal
    ? {
        ...discoveredDomain,
        handManagement: [
          forcedHandChoiceSignal,
          ...discoveredDomain.handManagement,
        ],
      }
    : discoveredDomain;
  const drawAdmittedDomain = arbitrateCorpHandConversionBeforeDraw(
    input,
    sourceBoundCandidates,
    baseDomain,
    preArbitrationHandFacts,
  );
  const arbitratedDomain = withCorpHostedBankRestTurnDevelopment(
    input,
    sourceBoundCandidates,
    drawAdmittedDomain,
    baseDomain.defenseNeeds,
  );
  const actionDispositions = collectCorpActionDispositions(
    input,
    sourceBoundCandidates,
    arbitratedDomain,
    CORP_ACTION_DISPOSITION_CONTRIBUTOR_FACTS,
  );
  const handInventoryFacts = inventoryFor(
    corpHandDomainRouteClaims(arbitratedDomain),
    actionDispositions,
  );
  const domain: CorpPlanDomain = { ...arbitratedDomain, handInventoryFacts };
  return {
    input,
    actionCandidates: sourceBoundCandidates,
    actionDispositions,
    transientSignals: corpTransientPlanSignals(input, domain),
    turnKey: turnKey(input),
    domain,
  };
}

function corpTransientPlanSignals(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
): TransientPlanSignal[] {
  return domain.scoreProjects.map((project) => ({
    schemaVersion: TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
    signalId:
      project.phase === "select_agenda"
        ? `corp-score-material:${project.projectId}`
        : `corp-score:${project.projectId}`,
    side: "corp",
    observedAtStateVersion: input.playerView.stateVersion,
    planModuleId: "corp.score_agenda",
    planDedupeKey: project.projectId,
    kind: "goal",
    scope:
      project.phase === "select_agenda" ||
      project.terminalScore ||
      project.sameTurnCloseout ||
      project.deadlinePressure
        ? "tactical"
        : "strategic",
    evidenceCode: project.evidenceCode,
    guarantee: project.terminalScore
      ? "visible_state_forced"
      : "robust_but_reactive",
    target: corpScorePlanTarget(project),
  }));
}

function corpExactExecutableNonEconomyPlanOwnsAction(
  domain: CorpPlanDomain,
  candidate: ActionSemanticCandidate,
): boolean {
  return (
    domain.virusPressure.some(
      (signal) =>
        signal.purgeUseful &&
        signal.stateVersion === candidate.stateVersion &&
        signal.actionId === candidate.actionId,
    ) ||
    domain.defenseNeeds.some((signal) =>
      corpDefenseSignalOwnsAction(signal, candidate.actionId),
    ) ||
    domain.scoreProjects.some(
      (signal) =>
        signal.feasible &&
        signal.actionIds?.includes(candidate.actionId) === true,
    ) ||
    domain.handManagement.some(
      (signal) =>
        signal.routeAllowed !== false &&
        corpHandSignalMatchesCandidate(signal, candidate),
    ) ||
    domain.ambushes.some((signal) =>
      signal.actionIds.includes(candidate.actionId),
    ) ||
    domain.punishCampaigns.some(
      (signal) =>
        signal.feasible && corpPunishCampaignOwnsCandidate(signal, candidate),
    )
  );
}

function buildCorpDomain(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
): CorpPlanDomain {
  const {
    centralDefenseAllocation,
    residentDrawAttempt,
    eventDrawAttempted,
    currentTurnKey,
    defenseDrawAttemptConsumed,
    consumedDefenseDrawSignals,
    agendaPurgeDefenseChoice,
    centralDefenseHqHoldCadence,
    centralDefenseHqHoldSelection,
  } = prepareCorpDefenseDiscovery({ input, previous, candidates });
  const scorelineFeasibility = corpScorelineFeasibilityForDecisionInput(input);
  const {
    directScoreProjects,
    nextTurnScoreContinuationProjects,
    recentlyCompromisedRemoteIds,
    residentScoreDefenseBinding,
    residentScoreAgendaInstanceId,
    residentProjectIdentities,
  } = discoverCorpDirectScoreProjects({
    input,
    candidates,
    previous,
    scorelineFeasibility,
    centralDefenseAllocation,
  });
  const proposedAmbushes = buildCorpAmbushPlanSignals({
    reservedScoreCredits: Math.max(
      0,
      ...directScoreProjects.map(
        (project) =>
          project.continuationReserve?.requiredCreditsBeforeNextCorpTurn ?? 0,
      ),
    ),
    reservedScoreServerIds: new Set(
      directScoreProjects.flatMap((project) =>
        project.serverId &&
        project.serverId !== "new_remote" &&
        corpScoreProjectReservesSlotAfterCampaign(input, project)
          ? [project.serverId]
          : [],
      ),
    ),
    input,
    candidates,
    previous,
  });
  const {
    requiredScoreCreditFloor,
    scoreProjects: initialScoreProjects,
    deferredLastClickScoreProject: initialDeferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    ownAgendas,
  } = reconcileCorpScoreProjects({
    input,
    candidates,
    proposedAmbushes,
    directScoreProjects,
    nextTurnScoreContinuationProjects,
    recentlyCompromisedRemoteIds,
    residentScoreDefenseBinding,
    residentScoreAgendaInstanceId,
    residentProjectIdentities,
    centralDefenseAllocation,
    previous,
  });
  const redirectChoiceSignal =
    input.playerView.pendingChoice?.source.startsWith(
      "corp.start_of_run_redirect:",
    )
      ? corpStartRunRedirectDefenseChoiceSignal
      : corpClassicDeflectorDefenseChoiceSignal;
  const runRedirectDefenseChoice = redirectChoiceSignal(
    input,
    candidates,
    centralDefenseAllocation,
    requiredScoreCreditFloor,
  );
  const scoreOwnedAgendaInstallInstanceIds = new Set(
    initialScoreProjects.flatMap((project) =>
      project.feasible &&
      project.phase === "install_agenda" &&
      project.agendaInstanceId
        ? [project.agendaInstanceId]
        : [],
    ),
  );
  const ambushes: CorpPlanDomain["ambushes"] = proposedAmbushes.filter(
    (signal) =>
      !scoreOwnedAgendaInstallInstanceIds.has(signal.sourceInstanceId),
  );
  const {
    scoreProjects,
    terminalRezReserveSignals,
    exactScoreProtectionInstallActionIds,
    selectedScoreProtectionSignals,
    scorePlanPrecedesRedundantCapacityDefense,
    scoreProtectionProjects,
    exactExecutableScoreProjectAvailable,
    defenseDrawSignals,
  } = buildCorpDefenseProtectionSignals({
    scoreProjects: initialScoreProjects,
    input,
    residentScoreAgendaInstanceId,
    candidates,
    centralDefenseAllocation,
    previous,
    residentDrawAttempt,
    eventDrawAttempted,
    currentTurnKey,
    defenseDrawAttemptConsumed,
  });
  const deferredLastClickScoreProject = scoreProjects.find(
    (project) =>
      project.projectId === initialDeferredLastClickScoreProject?.projectId,
  );
  const remoteProjects = buildCorpScoringRemoteDiscovery({
    input,
    previous,
    scoreProjects,
    ambushes,
    availableRemoteRezCredits: corpAvailableRemoteRezCredits(input),
  });
  let { defenseNeeds } = buildCorpDefenseNeeds({
    input,
    terminalRezReserveSignals,
    candidates,
    scoreProjects,
    centralDefenseAllocation,
    exactScoreProtectionInstallActionIds,
    remoteProjects,
    deferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    selectedScoreProtectionSignals,
    scorePlanPrecedesRedundantCapacityDefense,
    scoreProtectionProjects,
    exactExecutableScoreProjectAvailable,
    ambushes,
    defenseDrawSignals,
    consumedDefenseDrawSignals,
    agendaPurgeDefenseChoice,
    runRedirectDefenseChoice,
  });
  const { immediateFundingActionIds, terminalFundingActionIds } =
    corpEconomyFundingActionIds(input, candidates);
  const punishCampaigns = uniqueBy(
    punishSignals(
      input,
      candidates,
      scorelineFeasibility,
      previous,
      scoreProjects,
    ),
    (signal) => signal.campaignId,
  );
  const economyNeeds = buildCorpEconomySignals({
    input,
    candidates,
    scoreProjects,
    defenseNeeds,
    centralDefenseAllocation,
    remoteProjects,
    ambushes,
    punishCampaigns,
    immediateFundingActionIds,
    terminalFundingActionIds,
    previous,
    currentTurnKey,
    deferredLastClickScoreProject,
  });
  const virusPressure = buildCorpVirusPressureSignals(input);
  // Recipient support must be an existing current route from the complete
  // ordinary domains, never another Maintenance head witnessing itself.
  const receiverSupports = maintenanceReceiverSupports(input, {
    defenseNeeds,
    economyNeeds,
  });
  defenseNeeds = [
    ...defenseNeeds,
    ...candidates.flatMap((candidate) => {
      const signal = maintenancePreparationSignal(
        input,
        candidate,
        scoreProjects,
        centralDefenseAllocation,
        receiverSupports,
      );
      return signal ? [signal] : [];
    }),
  ];
  const defenseManagedActionIds = new Set([
    ...corpDefenseActionDispositions(
      {
        input,
        actionCandidates: candidates,
        turnKey: currentTurnKey,
        domain: {
          scoreProjects,
          defenseNeeds,
          economyNeeds,
          centralDefenseAllocation,
        },
      },
      defenseNeeds,
      centralDefenseAllocation,
    ).map((disposition) => disposition.actionId),
    ...defenseNeeds.flatMap((signal) =>
      signal.kind === "generic" && signal.phase === "activate_run_defense"
        ? (signal.actionIds ?? [])
        : [],
    ),
  ]);
  const scoreSetupBinding = corpScoreAccelerationSetupBinding(
    input,
    candidates,
    scoreProjects,
  );
  if (scoreSetupBinding) {
    scoreSetupBinding.parent.setupNeed = scoreSetupBinding.setupNeed;
  }
  const handManagement = buildCorpHandManagementSignals(
    input,
    candidates,
    ownAgendas,
    economyNeeds,
    defenseManagedActionIds,
    scoreSetupBinding,
    scoreProjects,
    previous,
    (candidate) =>
      corpDefensiveUpgradePlacement(input, candidate, scoreProjects) !==
      undefined,
  );
  const advanceRewards = {
    score: scoreNormalAdvanceChoiceSignals(
      input,
      candidates,
      scoreProjects,
      previous,
    ),
    ambush: ambushNormalAdvanceChoiceSignals(
      input,
      candidates,
      scoreProjects,
      previous,
    ),
    economy: economyNormalAdvanceChoiceSignals(
      input,
      candidates,
      scoreProjects,
      previous,
    ),
  };
  const paidAdvancement = scorePaidAdvancementChoiceSignals(
    input,
    candidates,
    previous,
  );
  return {
    scoreProjects: [
      ...paidAdvancement,
      ...scoreProjects.filter(
        (project) =>
          ![...paidAdvancement, ...advanceRewards.score].some(
            (reward) => reward.projectId === project.projectId,
          ),
      ),
      ...advanceRewards.score,
    ],
    remoteProjects,
    defenseNeeds,
    centralDefenseAllocation,
    centralDefenseHqHoldCadence,
    ...(centralDefenseHqHoldSelection ? { centralDefenseHqHoldSelection } : {}),
    economyNeeds: [
      ...economyNeeds.filter(
        (need) =>
          !advanceRewards.economy.some(
            (reward) => reward.needId === need.needId,
          ),
      ),
      ...advanceRewards.economy,
    ],
    virusPressure,
    punishCampaigns,
    ambushes: [
      ...ambushes.filter(
        (ambush) =>
          !advanceRewards.ambush.some(
            (reward) => reward.ambushId === ambush.ambushId,
          ),
      ),
      ...advanceRewards.ambush,
    ],
    handManagement: [
      ...handManagement,
      ...corpPunishHandDrawSignals(input, punishCampaigns),
    ],
  };
}

function recentServerAccessCount(
  input: AiDecisionInput,
  serverId: string,
): number {
  const normalizedServer = serverId === "rd" ? "r&d" : serverId;
  return input.eventTail.slice(-30).filter((event) => {
    if (event.type !== "access_card") return false;
    const payload = event.publicPayload as Record<string, unknown>;
    const eventServer = String(
      payload.serverId ??
        payload.serverLabel ??
        (payload.targets as Record<string, unknown> | undefined)?.serverLabel ??
        "",
    ).toLowerCase();
    return (
      eventServer === serverId.toLowerCase() || eventServer === normalizedServer
    );
  }).length;
}

function resolveEngineWindow(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  if (automaticRunIncomeFacts(context.input)) return undefined;
  if (isCorpHqRetainPaymentChoice(context.input)) return undefined;
  if (
    isRunnerInstalledExposureChoice(context.input) &&
    previous?.instances.some(
      (instance) =>
        instance.instanceId === previous.executorInstanceId &&
        instance.moduleId === "runner.expose_information",
    )
  )
    return undefined;
  if (context.input.playerView.pendingChoice?.source === "rules.unique_cleanup")
    return undefined;
  if (isPaidLocalAdvancementChoice(context.input)) return undefined;
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "pre_access.top_rd_reorder_prefix:",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source.startsWith(
      "corp_hand_archive.",
    )
  )
    return undefined;
  if (
    context.input.playerView.pendingChoice?.source ===
    NORMAL_ADVANCE_CHOICE_SOURCE
  )
    return undefined;
  if (
    context.input.playerView.pendingChoice?.source ===
    "corp_start.hosted_credit_withdrawal"
  )
    return undefined;
  if (context.input.playerView.pendingChoice?.source === upgradeExchangeSource)
    return undefined;
  if (context.input.playerView.pendingChoice?.source === hqUpgradeSource)
    return undefined;
  if (
    isMaintenancePreventionChoice(context.input) ||
    isRunnerRunStartExposureChoice(context.input) ||
    isRunnerRunSpendDeclaration(context.input)
  )
    return undefined;

  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      scoreBuildPrefix,
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "printed_subroutine.optional_draw:",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source.startsWith(
      "card_implementation.score_install_hq_ice_on_distinct_forts:",
    )
  )
    return undefined;
  if (
    ["printed_subroutine.mode", "printed_subroutine.payment"].includes(
      context.input.playerView.pendingChoice?.source ?? "",
    )
  )
    return undefined;
  if (
    isRunnerDamageReplacementWindow(context.input) ||
    isRunnerProgramTrashBackupWindow(context.input)
  )
    return undefined;
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "v1922.corp_rd_arrange_top5:",
    )
  )
    return undefined;
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source ===
      "card_implementation.runner_installed_multi_trash" &&
    context.input.playerView.timingPoint === "access.resolve_card"
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source.startsWith(
      "p3_35.access_payment:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_option" &&
    context.input.playerView.pendingChoice.source.startsWith("corp_start.rez:")
  ) {
    return undefined;
  }
  if (
    context.input.side === "runner" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    context.input.playerView.pendingChoice.source === "discard_phase"
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    context.input.playerView.pendingChoice.source.startsWith(
      "proteus.return_runner_programs:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    context.input.playerView.pendingChoice.source === "discard_phase"
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    context.input.playerView.pendingChoice.source.startsWith(
      "classic.corporate_shuffle_hq_to_rd:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.kind === "select_cards" &&
    context.input.playerView.pendingChoice.source.startsWith(
      "card_implementation.strategic_planning_group_draw:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "card_implementation.agenda_purge_install_targets:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "card_implementation.classic_deflector:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "corp.start_of_run_redirect:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "card_implementation.corp_choice_rez_or_trash_ice_decision:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "card_implementation.trash_installed_program:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "subroutine.installed_breaker_strength_counter:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "trace_success.hardware_wrecker:",
    ) ||
    context.input.playerView.pendingChoice?.source ===
      "corp.archives_root_install_rez" ||
    context.input.playerView.pendingChoice?.source === "corp.ice_rez_payment" ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "trace_start_boost:",
    ) ||
    context.input.playerView.pendingChoice?.source === "corp.rez_ice_subtype" ||
    context.input.playerView.pendingChoice?.source ===
      "ice_encounter.optional_counter_subroutine" ||
    context.input.playerView.pendingChoice?.source ===
      "ice_encounter.optional_strength_counter" ||
    context.input.playerView.pendingChoice?.source ===
      handDiscardChoiceSource ||
    isStackInspectionChoice(
      context.input.playerView.pendingChoice?.source ?? "",
    ) ||
    isCorpIceReserveChoice(context.input) ||
    context.input.playerView.pendingChoice?.source ===
      "successful_run.corp_root_to_hq" ||
    context.input.playerView.pendingChoice?.source ===
      "successful_run.corp_stored_access_limit" ||
    context.input.playerView.pendingChoice?.source ===
      "maintenance.normal_completion_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "installation.first_reinstallation_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "card_effect.optional_trace" ||
    context.input.playerView.pendingChoice?.source ===
      "corp.start_turn_tag_roll" ||
    context.input.playerView.pendingChoice?.source ===
      "damage.first_suffered_draw" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.draw_then_optional_grip_install" ||
    context.input.playerView.pendingChoice?.source ===
      "runner_start.reserve_trade" ||
    context.input.playerView.pendingChoice?.source ===
      "runner.on_play_remove_tags"
  ) {
    return undefined;
  }
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "runner.installed_resource_trash_for_credits:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.playerView.pendingChoice?.source.startsWith(
      "runner.delayed_install_destination:",
    ) ||
    context.input.playerView.pendingChoice?.source.startsWith(
      "runner_start.delayed_install:",
    )
  ) {
    return undefined;
  }
  if (
    context.input.side === "corp" &&
    context.input.playerView.pendingChoice?.source.startsWith(
      "scored_agenda.start_draw_choice:",
    )
  )
    return undefined;
  const actionIds = new Set(
    context.input.legalActions.map((action) => action.actionId),
  );
  if (actionIds.size !== 1) return undefined;
  const [singleActionId] = actionIds;
  const onlyLegalAction = context.input.legalActions.find(
    (action) => action.actionId === singleActionId,
  );
  const onlyActionId = onlyLegalAction?.actionId;
  if (!onlyActionId) return undefined;
  const candidate = context.actionCandidates.find(
    (current) =>
      current.actionId === onlyActionId &&
      engineWindowSemanticIsAutomatic(current.semanticActionType),
  );
  const semantic = candidate?.semanticActionType;
  if (!semantic) return undefined;
  return {
    actionId: onlyActionId,
    reasonCode: "engine_window_single_legal_resolution",
    origin: {
      rootPlanInstanceId: context.input.playerView.run
        ? `run:${context.input.playerView.run.runId ?? "active"}`
        : "rules",
      leafPlanInstanceId: "rules.window_resolution",
      side: context.input.side,
      windowKind: windowKindForSemantic(semantic),
      windowId: `${context.input.playerView.timingPoint}:${context.input.playerView.stateVersion}`,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
    },
  };
}

function engineWindowSemanticIsAutomatic(semantic: string): boolean {
  return (
    semantic === "choice.resolve" ||
    semantic === "draw.mandatory" ||
    semantic === "run.continue" ||
    semantic === "corp_window.decline_rez" ||
    semantic === "turn_flow.forgo_action"
  );
}

function attachActiveRunContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): ActionSemanticCandidate[] {
  const serverId = input.playerView.run?.attackedServerId;
  if (!serverId) return [...candidates];
  return candidates.map((rawCandidate) => {
    const candidate = projectRunnerEncounterCashCost(input, rawCandidate);
    if (
      candidate.runProjectionSummary ||
      !isRunnerRunWindowCandidate(input, candidate)
    ) {
      return candidate;
    }
    return {
      ...candidate,
      runProjectionSummary: {
        serverId,
        serverKind:
          serverId === "hq" || serverId === "rd" || serverId === "archives"
            ? serverId
            : "remote",
        source: "target_context",
        evidence: ["active_run_server_from_player_view"],
      },
      evidence: [...candidate.evidence, "active_run_server_from_player_view"],
    };
  });
}

function decisionFromScheduler(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  context: PlanSchedulerContext,
  result: PlanSchedulerResult,
  registry: SidePlanRegistry,
  dependencies: PlanFirstLiveDependencies,
  options: AiDecisionRuntimeOptions,
  turnPlanningDebug?: AiTurnPlanningDebug,
  runnerAccessVariation?: RunnerCentralAccessVariation,
  bluffVariation?: ReturnType<typeof scoreBluffVariation>,
): AiDecision {
  const randomizedIceInstallNearTie =
    result.lane === "plan"
      ? result.engineRandomizedIceInstallNearTie
      : undefined;
  const actionId =
    result.lane === "plan" ? result.route.head.actionId : result.actionId;
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === actionId,
  );
  if (!action) throw new Error("plan_first_selected_action_not_legal");
  const pendingChoice = input.playerView.pendingChoice;
  const boundTraceChoices =
    result.lane === "engine_window"
      ? (boundRulesRunnerTraceStartChoices(input, action, result.origin) ??
        boundCorpSubroutineModeTraceChoices(
          input,
          action,
          result.origin,
          result.portfolio,
        ) ??
        boundCorpPunishTraceChoices(
          input,
          action,
          result.origin,
          result.portfolio,
        ))
      : undefined;
  const traceBidAssessment =
    pendingChoice && !boundTraceChoices
      ? assessTraceBidCandidates(
          input,
          pendingChoice,
          latestTraceContext(input),
        )
      : undefined;
  const randomizedBidAssessment =
    (pendingChoice
      ? assessSecretGuessCandidates(input, pendingChoice)
      : undefined) ?? traceBidAssessment;
  const selectedChoices = randomizedIceInstallNearTie
    ? undefined
    : (boundTraceChoices ??
      (randomizedBidAssessment
        ? randomizedBidAssessment.candidates.length === 1
          ? {
              choiceId: pendingChoice!.choiceId,
              selectedOptionIds: [randomizedBidAssessment.selectedOptionId],
            }
          : undefined
        : dependencies.selectedChoicesForDecision(
            input,
            action,
            result.portfolio,
          )));
  const planId =
    result.lane === "plan"
      ? result.selectedAssessment.instanceId
      : result.origin.leafPlanInstanceId;
  const planKind =
    result.lane === "plan"
      ? result.portfolio.instances.find(
          (instance) => instance.instanceId === planId,
        )?.moduleId
      : (result.portfolio?.instances.find(
          (instance) => instance.instanceId === planId,
        )?.moduleId ?? "engine_window");
  const selectedPlanActionAssessment =
    result.lane === "plan"
      ? (
          result.portfolio.instances.find(
            (instance) => instance.instanceId === planId,
          )?.moduleState as
            | {
                signal?: {
                  actionAssessments?: Record<
                    string,
                    {
                      admissible: boolean;
                      value?: number;
                      evidenceCodes: string[];
                    }
                  >;
                };
              }
            | undefined
        )?.signal?.actionAssessments?.[actionId]
      : undefined;
  const planEvidence =
    result.lane === "plan"
      ? [
          `plan_module:${planKind ?? "unknown"}`,
          `plan_step_id:${result.route.step.stepId}`,
          `plan_step_capability:${result.route.step.capability.capabilityId}`,
          `plan_priority_class:${result.selectedAssessment.priorityValidation.effectiveClass}`,
          `plan_priority_reason:${result.selectedAssessment.priorityClaim.reasonCode}`,
          ...result.selectedAssessment.priorityValidation.reasonCodes.map(
            (code) => `plan_priority_validation:${code}`,
          ),
          ...(result.selectedAssessment.priorityValidation
            .delegatedFromPlanInstanceId
            ? [
                `plan_priority_delegated_from:${result.selectedAssessment.priorityValidation.delegatedFromPlanInstanceId}`,
              ]
            : []),
          ...(result.selectedAssessment.priorityValidation.needId
            ? [
                `plan_priority_need:${result.selectedAssessment.priorityValidation.needId}`,
              ]
            : []),
          `plan_within_class_value:${result.selectedAssessment.withinClassValue}`,
          ...result.selectedAssessment.evidenceCodes.map(
            (code) => `plan_assessment_evidence:${code}`,
          ),
          ...(selectedPlanActionAssessment
            ? [
                `plan_action_assessment_admissible:${selectedPlanActionAssessment.admissible}`,
                ...(selectedPlanActionAssessment.value !== undefined
                  ? [
                      `plan_action_assessment_value:${selectedPlanActionAssessment.value}`,
                    ]
                  : []),
                ...selectedPlanActionAssessment.evidenceCodes.map(
                  (code) => `plan_action_assessment_evidence:${code}`,
                ),
              ]
            : []),
        ]
      : [];
  const previewEvidence =
    options.persistTacticalPlanMemory === false
      ? ["resident_plan_portfolio_preview_only:true"]
      : [];
  const blockedPortfolioEvidence =
    result.lane === "plan"
      ? result.portfolio.instances
          .filter((instance) => instance.viability === "blocked")
          .flatMap((instance) => [
            `plan_portfolio_blocked:${instance.instanceId}`,
            ...instance.evidenceRefs.map(
              (reference) =>
                `plan_portfolio_blocked_evidence:${instance.instanceId}:${reference.code}`,
            ),
            ...instance.blockers.map(
              (blocker) =>
                `plan_portfolio_blocker:${instance.instanceId}:${blocker.code}`,
            ),
          ])
      : [];
  const evidence = [
    "plan_first_runtime:true",
    `plan_first_lane:${result.lane}`,
    `plan_first_root:${
      result.lane === "plan"
        ? (result.portfolio.rootForegroundInstanceId ?? planId)
        : result.origin.rootPlanInstanceId
    }`,
    `plan_first_executor:${planId}`,
    ...planEvidence,
    ...previewEvidence,
    ...blockedPortfolioEvidence,
    ...result.diagnostics.map(
      (event) =>
        `plan_scheduler:${event.stage}:${event.code}:${event.instanceId ?? "none"}`,
    ),
  ];
  const debugActionWindow = input.legalActions.slice(0, 32);
  if (!debugActionWindow.some((candidate) => candidate.actionId === actionId)) {
    debugActionWindow[debugActionWindow.length - 1] = action;
  }
  const actionAlternatives = debugActionWindow.map((alternative, index) => {
    const randomizedCandidate =
      (
        runnerAccessVariation?.candidates ??
        randomizedIceInstallNearTie?.candidates
      )?.some((candidate) => candidate.actionId === alternative.actionId) ??
      false;
    const selected =
      runnerAccessVariation === undefined &&
      randomizedIceInstallNearTie === undefined &&
      alternative.actionId === actionId;
    const encounterExclusion =
      input.side === "runner" &&
      (alternative.type === "pump_breaker" ||
        alternative.type === "break_subroutine")
        ? dependencies.runnerEncounterActionExclusion(
            input,
            alternative,
            runnerRunWindowEncounterRequiredHandFloor(
              activeRunRootPlan(result.portfolio, input),
            ),
          )
        : undefined;
    const rejectionEvidence = encounterExclusion
      ? [
          `encounter_action_excluded:${encounterExclusion.key}`,
          ...encounterExclusion.reason
            .split("|")
            .map((entry) => entry.trim())
            .filter(Boolean),
        ]
      : [];
    const semanticCandidate = candidates.find(
      (candidate) => candidate.actionId === alternative.actionId,
    );
    const actionDisposition = context.actionDispositions?.find(
      (disposition) => disposition.actionId === alternative.actionId,
    );
    const planActionAssessment =
      result.lane === "plan"
        ? (
            result.portfolio.instances.find(
              (instance) => instance.instanceId === planId,
            )?.moduleState as
              | {
                  signal?: {
                    actionAssessments?: Record<
                      string,
                      {
                        admissible: boolean;
                        value?: number;
                        evidenceCodes: string[];
                      }
                    >;
                  };
                }
              | undefined
          )?.signal?.actionAssessments?.[alternative.actionId]
        : undefined;
    const planActionAssessmentEvidence = planActionAssessment
      ? [
          `plan_action_assessment_admissible:${planActionAssessment.admissible}`,
          ...(planActionAssessment.value !== undefined
            ? [`plan_action_assessment_value:${planActionAssessment.value}`]
            : []),
          ...planActionAssessment.evidenceCodes.map(
            (code) => `plan_action_assessment_evidence:${code}`,
          ),
        ]
      : [];
    const candidateTargets = semanticCandidate
      ? candidateTargetIds(semanticCandidate)
      : [];
    const sourceDefinitionTargetId =
      semanticCandidate?.sourceDefinitionId !== undefined
        ? String(semanticCandidate.sourceDefinitionId)
        : undefined;
    const relatedResidentPlans = (result.portfolio?.instances ?? []).filter(
      (instance) =>
        instance.instanceId !== planId &&
        instance.target !== undefined &&
        ((instance.target.kind === "server" &&
          candidateTargets.includes(instance.target.id)) ||
          (instance.target.kind === "bank" &&
            (sourceDefinitionTargetId === instance.target.id ||
              semanticCandidate?.sourceCardId === instance.target.id)) ||
          (instance.target.kind === "card" &&
            sourceDefinitionTargetId === instance.target.id)),
    );
    const residentPlanEvidence = relatedResidentPlans.flatMap((instance) => [
      `candidate_plan:${instance.instanceId}:${instance.viability}`,
      ...instance.evidenceRefs.map(
        (reference) => `candidate_plan_evidence:${reference.code}`,
      ),
      ...instance.blockers.map(
        (blocker) => `candidate_plan_blocker:${blocker.code}`,
      ),
    ]);
    const planRouteEvidence = (result.portfolio?.instances ?? []).flatMap(
      (instance) => {
        const moduleState = instance.moduleState as
          | {
              kind?: unknown;
              signal?: {
                runActionEvidence?: Record<string, string[]>;
                runActionExclusions?: Record<string, string[]>;
                runActionAssessments?: Record<
                  string,
                  {
                    evidenceCodes?: string[];
                  }
                >;
              };
            }
          | undefined;
        if (moduleState?.kind === "central_pressure") {
          return [
            ...(moduleState.signal?.runActionEvidence?.[alternative.actionId] ??
              []),
            ...(!selected
              ? (moduleState.signal?.runActionExclusions?.[
                  alternative.actionId
                ] ?? [])
              : []),
          ];
        }
        if (moduleState?.kind === "remote_contest") {
          return (
            moduleState.signal?.runActionAssessments?.[alternative.actionId]
              ?.evidenceCodes ?? []
          );
        }
        return [];
      },
    );
    const planRouteDiagnostic = (result.portfolio?.instances ?? [])
      .flatMap((instance) => {
        const moduleState = instance.moduleState as
          | {
              kind?: unknown;
              signal?: {
                runActionRouteDiagnostics?: Record<
                  string,
                  {
                    rawRouteScore: number;
                    opportunityCost: number;
                    effectiveRouteScore: number;
                  }
                >;
                runActionAssessments?: Record<
                  string,
                  {
                    routeDiagnostic?: {
                      rawRouteScore: number;
                      opportunityCost: number;
                      effectiveRouteScore: number;
                    };
                  }
                >;
              };
            }
          | undefined;
        const diagnostic =
          moduleState?.kind === "central_pressure"
            ? moduleState.signal?.runActionRouteDiagnostics?.[
                alternative.actionId
              ]
            : moduleState?.kind === "remote_contest"
              ? moduleState.signal?.runActionAssessments?.[alternative.actionId]
                  ?.routeDiagnostic
              : undefined;
        return diagnostic ? [diagnostic] : [];
      })
      .sort(
        (left, right) =>
          right.effectiveRouteScore - left.effectiveRouteScore ||
          right.rawRouteScore - left.rawRouteScore,
      )[0];
    return {
      rank: index + 1,
      actionId: alternative.actionId,
      actionType: alternative.type,
      label: alternative.label,
      source: String(alternative.source),
      selected,
      ...(planRouteDiagnostic
        ? {
            score: planRouteDiagnostic.effectiveRouteScore,
            scoreBreakdown: [
              {
                key: "run_route_raw_score",
                label: "Run route before card opportunity cost",
                value: planRouteDiagnostic.rawRouteScore,
              },
              {
                key: "consumable_run_opportunity_cost",
                label: "Consumable run-card opportunity cost",
                value: -planRouteDiagnostic.opportunityCost,
              },
            ],
          }
        : {}),
      ...(encounterExclusion ||
      actionDisposition ||
      planActionAssessment?.admissible === false
        ? { excluded: true }
        : {}),
      ...(selected
        ? {
            whyChosen: [
              `selected_by_plan:${planId}`,
              ...(result.lane === "plan"
                ? [
                    `selected_for_step:${result.route.step.capability.capabilityId}`,
                  ]
                : []),
              ...planRouteEvidence,
              ...planActionAssessmentEvidence,
            ],
          }
        : randomizedCandidate
          ? {
              whyNot: [
                `pending_engine_randomized_selection:${planId}`,
                ...planActionAssessmentEvidence,
              ],
            }
          : {
              whyNot: [
                ...(encounterExclusion
                  ? rejectionEvidence
                  : actionDisposition
                    ? [
                        `${actionDisposition.disposition}:${actionDisposition.ownerModuleId}:${actionDisposition.evidenceCode}`,
                        ...residentPlanEvidence,
                        ...planRouteEvidence,
                        ...planActionAssessmentEvidence,
                      ]
                    : [
                        `not_selected_by_plan:${planId}`,
                        ...residentPlanEvidence,
                        ...planRouteEvidence,
                        ...planActionAssessmentEvidence,
                      ]),
              ],
            }),
    };
  });
  const topLevelWhyNot =
    semanticRuntimeDecisionDebugTopLevelWhyNot(actionAlternatives);
  const runtimeWhyNotSection =
    topLevelWhyNot.length > 0
      ? [
          {
            id: "runtime_why_not",
            title: "Runtime why not",
            items: topLevelWhyNot,
          },
        ]
      : [];
  const corpHandInventoryFacts =
    input.side === "corp"
      ? (context.domain as CorpPlanDomain | undefined)?.handInventoryFacts
      : undefined;
  const corpHandInventorySection = corpHandInventoryFacts
    ? [
        {
          id: "corp_hand_inventory",
          title: "Corp-private hand inventory",
          items: [
            `authority:${corpHandInventoryFacts.authority}`,
            `selection_influence:${corpHandInventoryFacts.selectionInfluence}`,
            `pressure:${corpHandInventoryFacts.pressure.status}|hand:${corpHandInventoryFacts.pressure.handSize}|maximum:${corpHandInventoryFacts.pressure.maximumHandSize}|available_slots:${corpHandInventoryFacts.pressure.availableSlots}|overflow:${corpHandInventoryFacts.pressure.overflowCount}`,
            `cleanup:hand_if_end_now:${corpHandInventoryFacts.cleanupProjection.handSizeIfTurnEndedNow}|required_discards:${corpHandInventoryFacts.cleanupProjection.requiredDiscardsIfTurnEndedNow}|single_draw_increases_discard:${corpHandInventoryFacts.cleanupProjection.singleCardDrawWouldIncreaseDiscard}`,
            ...corpHandInventoryFacts.records.map(
              (record) =>
                `${record.sourceInstanceId}|definition:${record.sourceDefinitionId}|duplicates:${record.duplicateCount}|actions:${record.legalActionIds.join(",") || "none"}|claims:${
                  record.domainClaims
                    .map(
                      (claim) =>
                        `${claim.ownerModuleId}:${claim.readiness}:${claim.planInstanceId}`,
                    )
                    .join(",") || "none"
                }|dispositions:${record.dispositions.join(",") || "none"}`,
            ),
          ],
        },
      ]
    : [];
  const corpDrawArbitrations =
    input.side === "corp"
      ? ((context.domain as CorpPlanDomain | undefined)?.drawArbitrations ?? [])
      : [];
  const corpDrawArbitrationSection =
    corpDrawArbitrations.length > 0
      ? [
          {
            id: "corp_draw_arbitration",
            title: "Corp-private draw admission",
            items: corpDrawArbitrations.map(
              (assessment) =>
                `${assessment.routeId}|action:${assessment.actionId}|purpose:${assessment.purpose}|priority:${assessment.priorityClass}|attempts:${assessment.remainingAttempts}|net_hand:${assessment.netHandDelta}|projected_overflow:${assessment.projectedEndTurnOverflow}|capacity_release:${assessment.exactCapacityReleaseActionIds.join(",") || "none"}|disposition:${assessment.disposition}`,
            ),
          },
        ]
      : [];
  const planFirstDecision = planFirstDecisionDebug({
    input,
    context,
    result,
    action,
    planId,
    assessmentEvidenceCodes: planEvidence,
    planWindowKind: planDecisionWindowKindForSemantic(
      result.lane === "plan" ? result.route.head.semanticActionType : "",
    ),
    ...(turnPlanningDebug ? { turnPlanningDebug } : {}),
  });
  const detailSections =
    result.lane === "plan"
      ? [
          {
            id: "plan_execution",
            title: "Plan execution",
            items: [
              `instance:${planId}`,
              `module:${planKind ?? "unknown"}`,
              `step:${result.route.step.stepId}`,
              `capability:${result.route.step.capability.capabilityId}`,
              `purpose:${planFirstDecision.route?.purpose ?? result.route.step.purpose}`,
              `priority_class:${result.selectedAssessment.priorityValidation.effectiveClass}`,
              `priority_reason:${result.selectedAssessment.priorityClaim.reasonCode}`,
              `within_class_value:${result.selectedAssessment.withinClassValue}`,
              ...result.selectedAssessment.evidenceCodes.map(
                (code) => `assessment_evidence:${code}`,
              ),
            ],
          },
          {
            id: "plan_portfolio",
            title: "Resident plan portfolio",
            items: result.portfolio.instances.flatMap((instance) => [
              `${instance.instanceId}|module:${instance.moduleId}|phase:${instance.phase}|viability:${instance.viability}`,
              ...instance.blockers.map(
                (blocker) =>
                  `${instance.instanceId}|blocker:${blocker.code}|owner:${blocker.owner}|removable:${blocker.removable}`,
              ),
              ...instance.evidenceRefs.map(
                (reference) =>
                  `${instance.instanceId}|evidence:${reference.code}|source:${reference.source}`,
              ),
            ]),
          },
          {
            id: "plan_action_routes",
            title: "Plan action routes",
            items: actionAlternatives.flatMap((alternative) =>
              alternative.selected
                ? [
                    `selected:${alternative.actionId}|${
                      "whyChosen" in alternative
                        ? alternative.whyChosen.join("|")
                        : ""
                    }`,
                  ]
                : [
                    `rejected:${alternative.actionId}|${
                      "whyNot" in alternative
                        ? alternative.whyNot.join("|")
                        : ""
                    }`,
                  ],
            ),
          },
          ...corpHandInventorySection,
          ...corpDrawArbitrationSection,
          ...runtimeWhyNotSection,
        ]
      : [
          {
            id: "engine_window",
            title: "Engine window",
            items: [`leaf_plan:${planId}`, `selected_action:${actionId}`],
          },
          ...corpHandInventorySection,
          ...corpDrawArbitrationSection,
          ...runtimeWhyNotSection,
        ];
  const decisionBase = {
    reasonCode:
      result.lane === "plan"
        ? `plan_first.${planKind ?? "unknown"}`
        : planKind !== "engine_window"
          ? `plan_first.${planKind}`
          : "plan_first.engine_window",
    explanation:
      result.lane === "plan"
        ? `Plan ${planKind ?? planId} materialized the current ${result.route.head.semanticActionType} route.`
        : "The engine/window lane resolved the sole current mandatory action.",
    consideredActionIds: input.legalActions.map(
      (alternative) => alternative.actionId,
    ),
    fallbackUsed: false,
    confidence: 1,
    evidence,
    decisionDebug: {
      schemaVersion: AI_DECISION_DEBUG_SCHEMA_VERSION,
      aiLevel: difficultyLevel(input),
      summary: "Authoritative plan-first runtime selection",
      planFirstDecision,
      planId,
      ...(planKind ? { planKind } : {}),
      selectedActionType: action.type,
      confidence: 1,
      visibleReasons: evidence,
      actionAlternatives,
      whyNot: topLevelWhyNot,
      detailSections,
      fallbackUsed: false,
      timeoutUsed: false,
      profileId: input.profileId,
      memoryVersion: "resident-plan-portfolio-v2",
      evidence,
    } satisfies NonNullable<AiDecision["decisionDebug"]>,
    timeoutUsed: false,
    profileId: input.profileId,
    difficulty: input.difficulty,
    reason:
      result.lane === "plan"
        ? `plan_first.${planKind ?? "unknown"}`
        : planKind !== "engine_window"
          ? `plan_first.${planKind}`
          : "plan_first.engine_window",
  };
  const randomizedAgendaSlice = agendaSliceForRandomizedSelection({
    input,
    context,
    result,
  });
  if (
    randomizedBidAssessment &&
    randomizedBidAssessment.candidates.length >= 2
  ) {
    const matchId = input.matchId?.trim();
    const quoteSelection = options.quoteRandomizedTraceBidSelection;
    const planStepId =
      result.lane === "plan"
        ? result.route.step.stepId
        : result.origin.windowId;
    if (!matchId || !quoteSelection || !pendingChoice) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: planStepId,
        removalCondition:
          "A bid or secret guess with multiple admissible candidates requires the state-bound atomic Engine selection quote.",
      });
    }
    const quote = quoteSelection({
      schemaVersion: ENGINE_RANDOMIZED_TRACE_BID_SELECTION_SCHEMA_VERSION,
      matchId,
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      actionId: action.actionId,
      choiceId: pendingChoice.choiceId,
      planStepId,
      assessment: randomizedBidAssessment.assessment,
      candidates: randomizedBidAssessment.candidates,
    });
    if (!quote.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: planStepId,
        removalCondition:
          "The Engine must revalidate the exact resolve_choice action, Choice and every weighted bid or guess before consuming randomness.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_trace_bid_selection",
      engineCommand: {
        kind: "engine_randomized_trace_bid_selection",
        quote: quote.quote,
      },
    };
  }
  if (runnerAccessVariation) {
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: runnerCentralAccessVariationCommand(
        input,
        options,
        runnerAccessVariation,
      ),
    };
  }
  if (bluffVariation)
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: bluffVariation,
    };
  if (randomizedAgendaSlice) {
    const matchId = input.matchId?.trim();
    const quoteSelection = options.quoteRandomizedTurnPlanSelection;
    if (!matchId || !quoteSelection) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedAgendaSlice.lines.map(
          (line) => line.currentActionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        removalCondition:
          "An admissible Opening-Rush posture mix requires the separate Engine TurnPlan RNG domain.",
      });
    }
    const familyLines = [
      randomizedAgendaSlice.lines
        .filter(
          (line) =>
            line.family === "pure_rush" || line.family === "combined_rush",
        )
        .sort(
          (left, right) =>
            right.evaluation.expectedValue - left.evaluation.expectedValue ||
            right.evaluation.worstCaseFloor - left.evaluation.worstCaseFloor ||
            left.lineId.localeCompare(right.lineId),
        )[0],
      randomizedAgendaSlice.lines.find((line) => line.family === "safe_setup"),
    ].filter((line): line is NonNullable<typeof line> => line !== undefined);
    const quote = quoteSelection({
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId,
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      opportunityKey: randomizedAgendaSlice.opportunityKey,
      candidates: familyLines.map((line) => ({
        familyKey: line.family,
        lineId: line.lineId,
        actionId: line.currentActionId,
        weight: 1,
      })),
    });
    if (!quote.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: familyLines.map((line) => line.currentActionId),
        owner: "rules_contract",
        planInstanceId: planId,
        removalCondition:
          "The Engine must revalidate every weighted Opening-Rush family head before consuming planner randomness.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_turn_plan_selection",
      engineCommand: {
        kind: "engine_randomized_turn_plan_selection",
        quote: quote.quote,
      },
    };
  }
  if (randomizedIceInstallNearTie) {
    if (result.lane !== "plan") {
      throw new Error(
        "engine_randomized_ice_install_near_tie_requires_plan_lane",
      );
    }
    const matchId = input.matchId?.trim();
    const quoteRandomizedIceInstallSelection =
      options.quoteRandomizedIceInstallSelection;
    if (
      input.side !== "corp" ||
      !matchId ||
      !quoteRandomizedIceInstallSelection
    ) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedIceInstallNearTie.candidates.map(
          (candidate) => candidate.actionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: result.route.step.stepId,
        removalCondition:
          "A randomized central ICE-install near tie requires an actor-private match binding and the Engine quote service; it must never degrade to the scheduler's technical route head.",
      });
    }
    const quoteResult = quoteRandomizedIceInstallSelection({
      schemaVersion: ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
      matchId,
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      planStepId: result.route.step.stepId,
      candidates: randomizedIceInstallNearTie.candidates,
    });
    if (!quoteResult.ok) {
      throw new PlanResolutionFailure("invalid_support_graph", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: randomizedIceInstallNearTie.candidates.map(
          (candidate) => candidate.actionId,
        ),
        owner: "rules_contract",
        planInstanceId: planId,
        stepId: result.route.step.stepId,
        removalCondition:
          "The Engine must certify the complete current HQ/R&D ICE-install candidate set before randomness can be consumed.",
      });
    }
    return {
      ...decisionBase,
      selectionKind: "engine_randomized_ice_install_selection",
      engineCommand: {
        kind: "engine_randomized_ice_install_selection",
        quote: quoteResult.quote,
      },
    };
  }
  return {
    ...decisionBase,
    selectionKind: "direct",
    actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  };
}

function agendaSliceForRandomizedSelection(params: {
  input: AiDecisionInput;
  context: PlanSchedulerContext;
  result: PlanSchedulerResult;
}) {
  if (
    params.input.side !== "corp" ||
    params.result.lane !== "plan" ||
    params.result.selectedAssessment.priorityValidation.effectiveClass ===
      "P1" ||
    params.result.selectedAssessment.priorityValidation.effectiveClass === "P2"
  ) {
    return undefined;
  }
  const extended = params.input as AiDecisionInputWithDeckCapabilities;
  if (!extended.planningRulesContext || !extended.planningStateIdentity) {
    return undefined;
  }
  const domain = params.context.domain as CorpPlanDomain | undefined;
  return domain?.scoreProjects
    .filter((project) => project.openingRush?.status === "qualified")
    .map((project) =>
      buildCorpAgendaTurnPlanningSlice({
        input: params.input,
        project,
        candidates: params.context.actionCandidates,
        defenseNeeds: domain.defenseNeeds,
        economyNeeds: domain.economyNeeds,
        rulesContext: extended.planningRulesContext!,
        stateIdentity: extended.planningStateIdentity!,
      }),
    )
    .filter(
      (slice) =>
        slice.randomizationEligibility !== undefined &&
        new Set(slice.lines.map((line) => line.currentActionId)).size >= 2,
    )
    .sort((left, right) =>
      left.opportunityKey.localeCompare(right.opportunityKey),
    )[0];
}

function windowKindForSemantic(
  semantic: string,
):
  | "automatic_resolution"
  | "mandatory_choice"
  | "run"
  | "access"
  | "pass_decline" {
  if (semantic === "choice.resolve") return "mandatory_choice";
  if (semantic.startsWith("access.")) return "access";
  if (semantic.startsWith("run.") || semantic.startsWith("breaker."))
    return "run";
  if (semantic.startsWith("turn_flow.")) return "pass_decline";
  return "automatic_resolution";
}

function planDecisionWindowKindForSemantic(
  semantic: string,
): AiPlanFirstDecisionDebug["executionOrigin"]["windowKind"] {
  if (semantic.startsWith("trace.")) return "trace";
  const engineWindowKind = windowKindForSemantic(semantic);
  return engineWindowKind === "automatic_resolution"
    ? "main_action"
    : engineWindowKind;
}

function difficultyLevel(input: AiDecisionInput): number {
  if (input.difficulty === "easy") return 1;
  if (input.difficulty === "hard") return 3;
  return 2;
}
