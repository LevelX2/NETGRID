import { selectedCorpInvestmentGainOption } from "../corp/economy/investment-gain-continuation";
import { boundMarkerOrder } from "../corp/defense/marker-order";
import { isCorpHandArchiveChoiceSource } from "../actions/corp-hand-archive-facts";
import { selectedRunnerPoolPreservation } from "../runner/resource-lifecycle/virus-purge-preservation";
import { visibleInstalledRoot } from "./visible-server-cards";
import {
  START_OVERLOAD_ADVANCE,
  selectedStartOverloadAdvance,
} from "../corp/score/start-overload-advance";
import { selectedCorpIceRedistribution } from "./corp-ice-redistribution-choice";
import { selectedCorpArchivesIceHost } from "./corp-archives-ice-host-choice";
import { selectedCorpStartIceConvoy } from "./corp-start-ice-convoy-choice";
import {
  FORT_TRASH_DAMAGE_SOURCE,
  selectedFortTrashDamage,
} from "../corp/punish/fort-trash-damage";
import { selectedInstallThenCentralRun } from "../runner/hand-development/install-then-central-run";
import {
  ACCESSED_ICE_INSTALLATION,
  isBoundChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { chooseAccessedIcePlacement } from "../runner/run-window/accessed-ice-installation";
import { SELECTIVE_VIRUS_REMOVAL_CHOICE } from "@netgrid/shared";
import { selectiveVirusMarkers } from "../corp/defense/selective-virus-removal";
import { COUNTER_SABOTAGE_CHOICES } from "@netgrid/shared";
import { selectCounterSabotageOption } from "../runner/run-window/counter-sabotage";
import {
  SCORED_AGENDA_HOST_OPERATIONS,
  boundScoredAgendaOperationHostingChoices,
} from "../corp/score/score-host-operations";
import { chooseOrderedProgramUpkeep } from "../runner/hand-development/ordered-program-upkeep";
import { DECK_HOST_SWITCH_CHOICE } from "@netgrid/shared";
import { selectedRunnerDeckHostSwitch } from "../runner/hand-development/deck-host-development";
import { boundRunnerBadPublicityResponse } from "../corp/defense/runner-bad-publicity-response";
import { RUNNER_BAD_PUBLICITY_RESPONSE } from "@netgrid/shared";
import { AUTOMATIC_TAG_AVOIDANCE_CHOICE } from "@netgrid/shared";
import { selectedAutomaticTagAvoidanceCounterpayment } from "./automatic-tag-avoidance-choice";
import {
  isCorpMeatDamageBuyThroughChoice,
  selectedCorpMeatDamageBuyThrough,
} from "../corp/punish/meat-damage-buythrough";
import { selectedRunnerRandomFortOptions } from "../runner/run-window/run-window-random-fort";
import { selectedCorpCriticalPathOptions } from "./corp-critical-path-choice";
import { selectedCorpMulticompileOptions } from "./corp-multicompile-choice";
import { selectedCorpSysopRootSupportOptions } from "./corp-root-support-choice";
import { selectedCorpPaidRunSubroutineOptions } from "./corp-paid-run-subroutine-choice";
import { PAID_BREAK_COUNTERTRACE_SOURCE } from "@netgrid/shared";
import {
  boundCorpIceProtectionOrRecoveryOption,
  isCorpIceProtectionOrRecoveryChoice,
} from "../corp/defense/installed-ice-trash-protection";
import { boundCorpPaidBreakCountertraceOption } from "../corp/defense/paid-break-countertrace";
import { boundCorpAardvarkInterceptionOption } from "../corp/defense/aardvark-interception";
import { selectedTemporaryNamedIceRez } from "../corp/defense/temporary-named-ice-rez";
import { selectLocalDieAdvance } from "../corp/punish/local-install-die";
import { isResourceControlDiscardChoice } from "./discard-choice-selection";
import {
  selectMurphyMarkerTarget,
  selectProgramInstallMarkerChoice,
} from "../corp/punish/marked-program";
import { selectDamageControlChoice } from "../corp/punish/damage-control-center";
import { selectedRunnerRecallProtection } from "../runner/defense-recovery/stack-recall-protection";
import { selectEndProgramReturn } from "./runner-program-install-sequence";
import { traceBaseLinkDieSelection } from "./trace-base-link-die-choice";
import { planningCardByDefinitionId as territoryPlanningCard } from "@netgrid/cards/planning";
import { pickTerritorySearch } from "../runner/hand-development/territory-search-development";
import {
  DISCARD_PRICE_HQ_SELECT,
  DISCARD_PRICE_HQ_VIEW,
} from "@netgrid/shared";
import {
  selectHqOperationReview,
  HQ_OPERATION_REVIEW,
} from "../runner/run-window/hq-operation-review";
import {
  matchedCorpDiscardSource,
  matchedRunnerDiscardSource,
} from "../runner/hand-development/matched-discard-assessment";
import { orderedHqOnRdChoices } from "../corp/hand-management/ordered-hq-on-rd";
import { cyberpunkSearchSelection } from "../runner/hand-development/cyberpunk-search-development";
import { selectCorpMaintenance } from "../corp/defense/corp-maintenance-choice";
import {
  selectedUpgradeExchange,
  upgradeExchangeSource,
} from "../corp/hand-management/upgrade-exchange";
import {
  selectedDefenseIceReserve,
  isCorpIceReserveChoice,
} from "../corp/defense/ice-reserve";
import { selectedCorpPrintedDrawChoice } from "../corp/hand-management/printed-draw-choice";
import { selectedRunnerFundingDamageResponse } from "../runner/economy/self-damage-funding-continuation";
import { selectedRunnerRunSpendDeclaration } from "../runner/run-window/run-window-spend-declaration";
import { selectedRunnerRunStartExposure } from "../runner/run-window/run-window-start-exposure";
import {
  hqUpgradeSource,
  selectedHqUpgradeChoice,
} from "../corp/hand-management/hq-upgrade-install";

import { selectedStartInstallOverload } from "../runner/hand-development/start-install-overload";
import { selectedHardwareReveal } from "../runner/hand-development/hardware-reveal";
import { selectedFreeMaintenance } from "../runner/hand-development/free-maintenance";
import {
  selectedNormalMaintenanceDraw,
  selectedNormalMaintenanceWear,
} from "../runner/hand-development/normal-maintenance-draw";
import {
  handDiscardChoiceSource,
  selectedHandDiscard,
} from "../runner/hand-development/hand-discard-choice";
import {
  isStackInspectionChoice,
  selectedStackInspection,
} from "../runner/hand-development/stack-inspection";
import { selectedRunnerUniqueCleanup } from "../runner/hand-development/unique-cleanup";
import { fortCapacityCleanupSource, selectedCorpFortCapacityCleanup } from "../corp/hand-management/fort-capacity-cleanup";
import { selectedCorpUniqueCleanup } from "../corp/hand-management/unique-cleanup";
import { selectedOptionalGripInstall } from "../runner/hand-development/optional-grip-install";
import { selectedCorpLiquidGainOption } from "../corp/economy/liquid-gain-continuation";
import { selectedReserveWithdrawal } from "../corp/hosted-credit-withdrawal-choice";
import { selectedOptionalTrace } from "../corp/punish/optional-trace";
import { selectedCorpNegotiatedChoice } from "../corp/punish/negotiated-exchange";
import {
  selectedRunnerScoreBonusResponse,
  scoreBonusResponseSource,
} from "../runner/defense-recovery/score-bonus-response";
import { selectedRunnerNegotiatedResponse } from "../runner/defense-recovery/negotiated-response";
import {
  runnerStackRecallChoice,
  selectedRunnerStackRecallChoice,
} from "../corp/punish/runner-stack-recall";
import { isNegotiatedExchangeChoice } from "../actions/negotiated-choice-facts";
import { selectedCorpStartTagRoll } from "../corp/punish/start-tag-roll";
import { selectedNormalAdvanceChoice } from "../corp/normal-advance-choice";
import { selectedCorpSubroutineModeOptionIds } from "./corp-subroutine-mode-choice";
import { selectedCorpHandArchiveOptions } from "../corp/hand-management/hand-archive-owner";
import {
  isMaintenancePreventionChoice,
  selectedMaintenancePreventionOption,
} from "../runner/run-window/maintenance-prevention-choice";
import { selectedCorpScoredIceInstallOptions } from "./corp-scored-ice-install-choice";
import { selectedOnPlayTagRemoval } from "../runner/defense-recovery/on-play-tag-removal";
import { selectedRunnerSubroutinePaymentOptionIds } from "../runner/run-window/run-window-subroutine-payment";
import { selectedRunnerOptionalRunChoice } from "../runner/run-window/run-window-optional-choices";
import { selectedCorpCyberneticDamageTargets } from "./corp-cybernetic-damage-choice";
import { selectedCorpResourceTrashOptionIdsFromResidentPunishPlan } from "../corp/punish/resource-trash-choice";
import { corpResourceTrashOperationProfile } from "./corp-canonical-card-facts";
import { validOptionalCardDefinitionIds } from "../card-definition-id-input";
import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_REZ_SUPPORT_KIND,
  isCardDefinitionId,
  readCorpSuccessfulRunInterventionSource,
  traceCorpPaymentBalance,
} from "@netgrid/shared";
import { selectedDefenseEncounterAugmentation } from "../corp/defense/encounter-augmentation";
import { selectedDefenseRootToHq } from "../corp/defense/root-to-hq";
import { selectedCorpMaintenancePairStrainRepair } from "../corp/defense/maintenance-pair-strain-repair";
import { selectedCorpStartSubtypeStrainRepair } from "../corp/defense/start-subtype-strain-repair";
import { selectedCorpSuccessfulRunIceStrain } from "../corp/defense/successful-run-ice-strain";
import { selectedCorpSuccessfulRunGripShuffle } from "../corp/defense/successful-run-grip-shuffle";
import { selectedDefenseRezSubtype } from "../corp/defense/rez-subtype";
import { selectedDefenseIceRezPayment } from "../corp/defense/ice-rez-payment";
import { parseRunnerProgramInstallMemoryContinuation } from "@netgrid/engine";
import {
  isRunnerProgramTrashBackupWindow,
  selectedRunnerProgramTrashBackup,
} from "../runner/defense-recovery/program-trash-backup";
import { runnerDevelopmentSearchChoiceBinding } from "../runner/hand-development/development-choice-bindings";
import { runnerCoverageSearchSourceChoiceBinding } from "../runner/rig-coverage/coverage-bindings";
import { hasCoverageSearchBinding } from "../runner/rig-coverage/coverage-types";
import {
  isRunnerDamageReplacementWindow,
  selectedRunnerDamageReplacement,
} from "../runner/defense-recovery/grip-damage-replacement";
import { selectedCorpRdReorderChoice } from "../corp/hand-management/rd-reorder-choice";
import { selectedCorpScoreBuildChoice } from "../corp/hand-management/score-draw-or-install";
import {
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND,
  CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION,
  type AiDecision,
  type AiDecisionInput,
  type CardDefinitionId,
  type CorpOptionalRezChoiceQuote,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { isRunnerInstalledProgramCard } from "./runner-installed-program";
import { runnerPartialProgramSearchProfile } from "./runner-partial-program-search-facts";
import { planBoundStartRunRedirectSelection } from "../corp/defense/start-run-redirect-choice";
import { selectedRunnerRunProgramSearchOptionIds } from "../runner/run-window/run-window-program-search-binding";
import {
  selectedCorpAccessPaymentOptionsFromAmbushPlan,
  selectedCorpAccessProgramTargetOptionIdsFromResidentAmbushPlan,
  selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan,
} from "../corp/ambush/ambush-choice-binding";
import {
  selectedCorpAgendaPurgeInstallTargetOptionIds,
  selectedCorpClassicDeflectorOptionId,
  selectedCorpRezOrTrashIceOptionId,
} from "../corp/defense/defense-choice-binding";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyStartRezChoiceSignal,
} from "../corp/economy/economy-types";
import { selectedCorpHandCardChoice } from "../corp/hand-management/hand-choice-bindings";
import { isExactScoreRecoveryChoiceOwner } from "../corp/score/score-recovery-choice-owner";
import { isExactDefenseRecoveryChoiceOwner } from "../corp/defense/defense-recovery-choice-owner";
import { selectedCorpDelayedSuccessOptionId } from "../corp/defense/delayed-success-choice-binding";
import { selectedCorpArchivesRootRezOptionIds } from "./corp-archives-root-choice-binding";
import {
  selectedCorpScoreAdvancementOptionId,
  residentCorpScoredAgendaHqShuffleBinding,
  selectedCorpScoredAgendaFreeRezOptionId,
  selectedCorpScoredAgendaIceMarkOptionId,
  selectedCorpScoredAgendaStartDrawChoiceOptionId,
  selectedCorpScoredAgendaSubtypeRevealOptionIds,
} from "../corp/score/score-choice-binding";
import type { AiHintStructuredEffect } from "../hint-ontology";
import { selectedBoundRunnerCoverageMultiSearchChoiceOptionIds } from "../runner/rig-coverage/coverage-multi-search-choice";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import { selectedCorpScoreDrawOption } from "../corp/score/score-draw-choice";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { selectedDefenseTraceBoost } from "../corp/defense/trace-start-boost";
import { selectedRunnerTraceStartFailureOptionId } from "../runner/run-window/run-window-trace-start-failure-binding";
import type { RequiredCapabilityKind } from "../plans/tactical-plan-types";
import { selectedBoundRunnerInstalledExposure } from "../runner/expose-information/expose-installed-choice-plan";
import { selectedRunnerRemoteExposeChoiceOptionIds } from "../runner/remote-contest/remote-expose-choice";
import { selectedRunnerRemoteBypassSearchOptionIds } from "../runner/remote-contest/remote-bypass-search";
import type { RunnerDevelopmentSignal } from "../runner/hand-development/development-types";
import {
  selectedRunnerAccessProgramInstallMemoryOptionIds,
  selectedRunnerBrokenIceVirusCounterOptionIds,
  selectedRunnerHiddenDrawReplacementOptionId,
  selectedRunnerPostBreakStealthLossOptionIds,
  selectedRunnerTraceBaseLinkOptionId,
  selectedRunnerTraceSuccessCancelOptionId,
  selectedRunnerVacuumLinkRewindOptionId,
} from "../runner/run-window/run-window-choice-binding";
import {
  exactShellTradersStartTurnAction,
  type ShellTradersStartTurnState,
} from "../runner/shell-traders/shell-traders-start-turn";
import {
  exactShellTradersDestinationAction,
  type ShellTradersDestinationState,
} from "../runner/shell-traders/shell-traders-destination-binding";
import { getStrategicIntentMemorySnapshot } from "../strategic-intent-memory";
import type { StrategicIntentState } from "../strategic-intent-state";
import { selectedBidChoiceOptionId } from "./bid-choice-option";
import { selectableChoiceOptions } from "./choice-option";
import { corpInstalledHardwareTrashOperationProfile } from "./corp-canonical-card-facts";
import { selectedCorpHardwareTrashChoiceOptionIds } from "./corp-hardware-trash-choice";
import { selectedCorpHqRetainPayment } from "../corp/hand-management/hq-retain-payment-choice";
import { isCorpHqRetainPaymentChoice } from "./corp-hq-retain-payment-facts";
import { selectedCorpProgramTrashChoiceOptionIds } from "./corp-program-trash-choice";
import { selectedCorpInstalledBreakerCounterOptions } from "../corp/defense/installed-breaker-counter";
import { selectedCorpTraceHardwareTrashChoiceOptionIds } from "./corp-trace-hardware-trash-choice";
import { selectedCorpStartOfTurnOrderChoiceOptionId } from "./corp-start-of-turn-order-choice";
import {
  runnerDamagePreventionChoiceResolution,
  type RunnerOptionalChoiceResolution,
} from "./damage-prevention-choice-option";
import { type DiscardChoiceKeepScore } from "./discard-choice-selection";
import {
  PendingChoice,
  PendingChoiceOptions,
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "./plan-bound-choice-contract";
import { selectedPlayfulAiChoiceOptionId } from "./playful-ai-choice-option";
import { selectedPostBidLinkChoiceOptionId } from "./post-bid-link-choice-option";
import { selectedRunnerRunStartOrderChoiceOptionId } from "../runner/run-window/runner-run-start-order-choice";
import { selectedRunnerStartOfTurnOrderChoiceOptionId } from "./runner-start-of-turn-order-choice";
import {
  isRunnerTargetedBypassChoice,
  isRunnerTargetedBypassHideChoice,
  selectedRunnerTargetedBypassChoiceOptionId,
  selectedRunnerTargetedBypassHideChoiceOptionId,
} from "../runner/run-window/runner-targeted-bypass-choice";
import {
  isRunnerTargetedIceTrashChoice,
  selectedRunnerTargetedIceTrashChoiceOptionId,
} from "../runner/run-window/runner-targeted-ice-trash-choice";
import {
  selectedSearchChoiceOptionIds,
  type SearchChoiceFeatureSnapshot,
} from "./search-choice-option";
import { selectedForcedChoiceOptionIds } from "./select-card-choice-option";
import { runnerTagAvoidanceChoiceResolution } from "./tag-avoidance-choice-option";
import { latestTraceContext } from "./trace-context";

export type SelectedChoicesForDecisionDependencies = {
  readonly evaluateCorpOpeningHand: (input: AiDecisionInput) => {
    readonly decision: string;
  };
  readonly evaluateRunnerOpeningHand: (input: AiDecisionInput) => {
    readonly decision: string;
  };
  readonly discardKeepScore: (
    input: AiDecisionInput,
    card: VisibleCard,
  ) => DiscardChoiceKeepScore;
  readonly selectedRunnerProgramInstallTrashOptionIds: (
    input: AiDecisionInput,
    choice: PendingChoice,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  readonly selectedRunnerForcedProgramTrashOptionIds: (
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  readonly selectedRunnerMemoryCheckpointTrashOptionIds: (
    input: AiDecisionInput,
    selectableOptions: PendingChoiceOptions,
  ) => string[];
  readonly extractAiFeatures: (
    input: AiDecisionInput,
  ) => SearchChoiceFeatureSnapshot;
  readonly rolesForCardId: (
    cardId: CardDefinitionId | undefined,
  ) => readonly string[];
  readonly effectsForCardId: (
    cardId: CardDefinitionId | undefined,
  ) => readonly AiHintStructuredEffect[];
};

function selectedRunnerDiscardOptionIdsFromResidentDefensePlan(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        phase?: unknown;
        signals?: {
          discardChoiceBinding?: {
            actionId: string;
            choiceId: string;
            observedAtStateVersion: number;
            selectedOptionIds: string[];
          };
        };
      }
    | undefined;
  const binding = moduleState?.signals?.discardChoiceBinding;
  if (
    executor?.moduleId !== "runner.defense_and_recovery" ||
    moduleState?.kind !== "defense" ||
    moduleState.phase !== "discard_window" ||
    binding?.actionId !== action.actionId ||
    binding.choiceId !== choice.choiceId ||
    binding.observedAtStateVersion !== input.playerView.stateVersion ||
    exactCurrentChoiceAction(input, choice) !== action
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Runner defense plan must bind the exact discard choice and LegalAction before the resolver completes its payload.",
    );
  }
  const selectableIds = new Set(
    selectableChoiceOptions(choice.options).map((option) => option.id),
  );
  const boundIds = new Set(binding.selectedOptionIds);
  if (
    boundIds.size !== binding.selectedOptionIds.length ||
    boundIds.size !== choice.minSelections ||
    boundIds.size !== choice.maxSelections ||
    [...boundIds].some((id) => !selectableIds.has(id))
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Runner defense plan must bind the required number of distinct, selectable discard options.",
    );
  }
  return [...binding.selectedOptionIds];
}

function selectedCorpArchivesToHqOptionIdsFromBoundContinuation(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const origin = portfolio?.selectedActionOrigin;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === origin?.executorInstanceId &&
      instance.executionState === "executor",
  );
  const root = portfolio?.instances.find(
    (instance) => instance.instanceId === origin?.rootPlanInstanceId,
  );
  const [requirement] = action.choiceRequirements ?? [];
  const bound =
    origin?.immediateChoicePolicy === "select_bound_corp_archives_cards_to_hq";
  const selectedCardIds = bound ? origin.selectedArchiveCardInstanceIds : [];
  const eligibleCardIds = bound ? origin.eligibleArchiveCardInstanceIds : [];
  const optionCardIds = selectableOptions.map((option) => option.value);
  const exactOptionSet =
    optionCardIds.every(
      (cardId): cardId is string => typeof cardId === "string",
    ) &&
    optionCardIds.length === eligibleCardIds.length &&
    new Set(optionCardIds).size === optionCardIds.length &&
    optionCardIds.every((cardId) => eligibleCardIds.includes(cardId));
  const expectedMinimum = bound
    ? origin.selectionMode === "all"
      ? 0
      : 1
    : undefined;
  const expectedMaximum = bound
    ? origin.selectionMode === "all"
      ? eligibleCardIds.length
      : 1
    : undefined;
  const exactBinding =
    bound &&
    input.side === "corp" &&
    choice.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.choiceId ===
      `v1922_corp_archives_to_hq_${input.playerView.stateVersion}` &&
    isBoundChoiceSource(choice.source, "v1922.corp_archives_to_hq", {
      sourceCardId: origin.sourceCardInstanceId,
      stateVersion: input.playerView.stateVersion,
    }) &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === expectedMinimum &&
    choice.maxSelections === expectedMaximum &&
    exactOptionSet &&
    selectedCardIds.length > 0 &&
    selectedCardIds.every((cardId) => eligibleCardIds.includes(cardId)) &&
    portfolio !== undefined &&
    portfolio.side === "corp" &&
    portfolio.stateVersion === input.playerView.stateVersion - 1 &&
    origin.selectedAtStateVersion === portfolio.stateVersion &&
    portfolio.rootForegroundInstanceId === origin.rootPlanInstanceId &&
    portfolio.executorInstanceId === origin.executorInstanceId &&
    root !== undefined &&
    root.side === "corp" &&
    (executor?.moduleId === "corp.hand_and_agenda_management" ||
      isExactDefenseRecoveryChoiceOwner(
        executor,
        origin,
        portfolio.stateVersion,
      ) ||
      isExactScoreRecoveryChoiceOwner(
        executor,
        origin,
        portfolio.stateVersion,
      )) &&
    action.side === "corp" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === choice.minSelections &&
    requirement.maxSelections === choice.maxSelections &&
    requirement.optionIds.length === selectableOptions.length &&
    selectableOptions.every((option) =>
      requirement.optionIds.includes(option.id),
    );
  if (!exactBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Corp Archives-to-HQ resolver must complete only the exact target payload bound by the immediately preceding hand-plan source action and current Engine choice contract.",
    );
  }
  const selected = selectableOptions
    .filter(
      (option) =>
        typeof option.value === "string" &&
        selectedCardIds.includes(option.value),
    )
    .map((option) => option.id);
  if (selected.length !== selectedCardIds.length) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The current Corp Archives-to-HQ option set must still contain every target card bound by the source plan action.",
    );
  }
  return selected;
}

function selectedCorpStartRezOptionIdFromEconomyPlan(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.executionState === "executor" &&
      instance.moduleId === "corp.economy",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: CorpEconomyDevelopmentSignal | CorpEconomyStartRezChoiceSignal;
      }
    | undefined;
  const startRezPassSignal = moduleState?.signal;
  if (startRezPassSignal?.kind === "resolve_start_rez_choice") {
    const [requirement] = action.choiceRequirements ?? [];
    const passOptionIds = startRezPassSignal.optionIds;
    const passOption = selectableOptions.find(
      (option) =>
        option.id === "pass" &&
        option.value === "pass" &&
        option.selectable !== false,
    );
    const exactPassBinding =
      input.side === "corp" &&
      choice.side === "corp" &&
      choice.kind === "select_option" &&
      isChoiceSourceOf(choice.source, "corp_start.rez") &&
      choice.stateVersion === input.playerView.stateVersion &&
      portfolio?.stateVersion === input.playerView.stateVersion &&
      moduleState?.kind === "economy" &&
      startRezPassSignal.actionIds.length === 1 &&
      startRezPassSignal.actionIds[0] === action.actionId &&
      startRezPassSignal.choiceId === choice.choiceId &&
      startRezPassSignal.selectedOptionId === "pass" &&
      startRezPassSignal.observedAtStateVersion ===
        input.playerView.stateVersion &&
      passOptionIds.length === choice.options.length &&
      choice.options.every((option) => passOptionIds.includes(option.id)) &&
      action.side === "corp" &&
      action.type === "resolve_choice" &&
      action.source === "game_rule" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      action.choiceRequirements?.length === 1 &&
      requirement?.choiceId === choice.choiceId &&
      requirement.minSelections === 1 &&
      requirement.maxSelections === 1 &&
      requirement.optionIds.length === choice.options.length &&
      choice.options.every((option) =>
        requirement.optionIds.includes(option.id),
      ) &&
      passOption !== undefined;
    if (!exactPassBinding || !passOption) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "The Corp economy plan must bind an exact pass decision to the current start-of-turn rez choice when no reviewed campaign is admitted.",
      );
    }
    return [passOption.id];
  }
  const signal =
    moduleState?.signal?.kind === "develop_campaign" &&
    moduleState.signal.phase === "rez"
      ? moduleState.signal
      : undefined;
  const binding = signal?.startRezChoiceBinding;
  const selectedOption = binding
    ? selectableOptions.find(
        (option) =>
          option.id === binding.selectedOptionId &&
          option.value === signal?.sourceInstanceId &&
          option.card?.instanceId === signal?.sourceInstanceId &&
          option.card?.definitionId === signal?.sourceDefinitionId &&
          option.metadata?.creditCost === signal?.payback.setupCreditCost,
      )
    : undefined;
  const [requirement] = action.choiceRequirements ?? [];
  const sourceStillInstalled = input.playerView.servers.some((server) =>
    visibleInstalledRoot(server).some(
      (card) =>
        card.instanceId === signal?.sourceInstanceId &&
        card.definitionId === signal?.sourceDefinitionId &&
        card.rezzed === false,
    ),
  );
  const exactBinding =
    input.side === "corp" &&
    choice.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "corp_start.rez") &&
    choice.stateVersion === input.playerView.stateVersion &&
    portfolio?.stateVersion === input.playerView.stateVersion &&
    moduleState?.kind === "economy" &&
    binding?.actionId === action.actionId &&
    binding.choiceId === choice.choiceId &&
    binding.observedAtStateVersion === input.playerView.stateVersion &&
    action.side === "corp" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === choice.options.length &&
    choice.options.every((option) =>
      requirement.optionIds.includes(option.id),
    ) &&
    selectedOption !== undefined &&
    sourceStillInstalled &&
    signal !== undefined &&
    input.playerView.own.credits >= signal.payback.setupCreditCost;
  if (!exactBinding || !selectedOption || !signal) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Corp economy plan must select and bind the exact affordable start-of-turn rez option, source card and current Engine choice contract before payload resolution.",
    );
  }
  return [selectedOption.id];
}

export function selectedChoicesForDecision(
  input: AiDecisionInput,
  action: LegalAction,
  dependencies: SelectedChoicesForDecisionDependencies,
  currentPortfolio?: ResidentPlanPortfolio,
): AiDecision["selectedChoices"] | undefined {
  const choice = input.playerView.pendingChoice;
  if (action.type !== "resolve_choice" || !choice) return undefined;
  if (exactCurrentChoiceAction(input, choice) !== action) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve only the exact current Engine choice offer for this actor.",
    );
  }
  currentPortfolio ??= residentPlanPortfolioSnapshot(input);
  const selectableOptions = selectableChoiceOptions(choice.options);
  if (
    isChoiceSourceOf(choice.source, "runner_virus_counter_purge_replacement") &&
    readChoiceBindings(choice.source, "runner_virus_counter_purge_replacement")
      ?.poolOnly
  ) {
    const ids = selectedRunnerPoolPreservation(input, action);
    if (!ids)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind Runner virus preservation to the exact visible single-pool purge window.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      ids,
      "runner_corp_pool_virus_preservation",
    );
  }
  if (choice.source === SELECTIVE_VIRUS_REMOVAL_CHOICE && input.side === "corp")
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      selectiveVirusMarkers(input, selectableOptions, choice.maxSelections),
      "corp_selective_virus_removal",
    );

  if (
    Object.values(COUNTER_SABOTAGE_CHOICES).some(
      (source) => source === choice.source,
    )
  ) {
    const option = selectCounterSabotageOption(
      input,
      choice,
      selectableOptions,
    );
    if (!option)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Counter sabotage requires a bound choice for the current actor.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [option.id],
      "bound_counter_sabotage",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_start.connection_upkeep"
  ) {
    const tag = selectableOptions.find(
      (o) =>
        o.id === "take_tag" &&
        o.metadata?.optionKind === "take_tag" &&
        o.metadata.amount === 1,
    );
    const known = input.playerView.own.rig ?? [];
    const connections = selectableOptions
      .flatMap((o) => {
        const target = known.find(
          (c) =>
            c.instanceId === o.value &&
            c.known &&
            c.type === "resource" &&
            c.subtypes?.includes("connection") &&
            c.definitionId === o.metadata?.targetDefinitionId,
        );
        return target &&
          o.id === `trash:${target.instanceId}` &&
          o.metadata?.optionKind === "trash_connection"
          ? [{ option: o, target }]
          : [];
      })
      .sort(
        (a, b) =>
          (a.target.cost ?? 0) - (b.target.cost ?? 0) ||
          a.option.id.localeCompare(b.option.id),
      );
    if (!tag || connections.length + 1 !== selectableOptions.length)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind the public tag and exact installed Connections.",
      );
    const preferTrash =
      input.playerView.own.tags === 0 && input.playerView.opponent.credits >= 2;
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [preferTrash && connections[0] ? connections[0].option.id : tag.id],
      "runner_connection_upkeep_bound",
    );
  }
  if (choice.source === ACCESSED_ICE_INSTALLATION) {
    const option = chooseAccessedIcePlacement(input, selectableOptions);
    if (!option)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Select an accessed ICE and a legal least-useful Corp fort.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [option.id],
      "runner_accessed_ice_installation",
    );
  }
  if (choice.source === "runner_start.ordered_program_upkeep") {
    const option = chooseOrderedProgramUpkeep(input, selectableOptions);
    if (!option)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Ordered-program upkeep lacks its exact public program and cost binding.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [option],
      "runner_ordered_program_upkeep",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_start.hardware_reserve_roll"
  ) {
    const valid =
      selectableOptions.some((o) => o.id === "roll") &&
      selectableOptions.some((o) => o.id === "decline");
    if (!valid)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Missing the native optional hardware reserve roll.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      ["roll"],
      "runner_optional_hardware_reserve_roll",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "scoped_exposure.choose_one_per_fort"
  ) {
    const picked = new Map<string, string>();
    const priority = (o: (typeof selectableOptions)[number]) =>
      o.metadata?.optionKind === "root" ? 0 : 1;
    const ordered = selectableOptions
      .slice()
      .sort((a, b) => priority(a) - priority(b) || a.id.localeCompare(b.id));
    for (const option of ordered) {
      const target = option.metadata?.targetServerId;
      if (target !== undefined && !picked.has(target))
        picked.set(target, option.id);
      if (picked.size === 5) break;
    }
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [...picked.values()],
      "runner_expose_one_per_fort",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "scoped_exposure.choose_ice_fort"
  ) {
    const rank = (option: (typeof selectableOptions)[number]) => {
      const fort = input.playerView.servers.find(
        (server) => server.id === option.value,
      );
      return fort?.ice.filter((ice) => ice.known === false).length ?? -1;
    };
    const ordered = selectableOptions
      .slice()
      .sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id));
    const picked = ordered[0];
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      picked ? [picked.id] : [],
      "runner_expose_all_ice_one_fort",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_end.program_return_roll"
  ) {
    const selected = selectEndProgramReturn(input);
    if (!selected)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Choose the actual installed program offered by the current end-turn roll.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [selected],
      "runner_required_end_program_return",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_effect.stack_temporary_connection"
  ) {
    const options = selectableOptions.filter(
      (o) =>
        o.card?.known &&
        typeof o.value === "string" &&
        o.id === `card_${o.value}`,
    );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      options.slice(0, 1).map((o) => o.id),
      "runner_install_exact_temporary_connection",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_effect.uninstall_two_programs_for_stack_install"
  ) {
    const installed = new Set(
      input.playerView.own.rig?.filter((c) => c.known).map((c) => c.instanceId),
    );
    const targets = selectableOptions
      .filter(
        (o) =>
          typeof o.value === "string" &&
          installed.has(o.value) &&
          o.id === `card_${o.value}`,
      )
      .slice(0, 2);
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      targets.map((o) => o.id),
      "runner_recombine_two_installed_programs",
    );
  }
  if (
    input.side === "runner" &&
    readChoiceBindings(choice.source, "p3_38.search_stack_install")
      ?.installCost === "two_reserved_credits"
  ) {
    const coverage = runnerCoverageSearchChoiceBinding(
      input,
      choice,
      currentPortfolio,
    );
    const candidates = selectableOptions
      .filter((option) => {
        const card = option.card;
        if (!card?.known) return false;
        if (!coverage) return true;
        return (
          card.type === "program" &&
          card.definitionId === coverage.targetDefinitionId &&
          (coverage.targetCardInstanceId === undefined ||
            card.instanceId === coverage.targetCardInstanceId)
        );
      })
      .sort((a, b) => {
        const rank = (o: typeof a) =>
          o.metadata?.optionKind === "installable_with_reserve" ? 0 : 1;
        return rank(a) - rank(b) || a.id.localeCompare(b.id);
      });
    if (coverage && candidates.length === 0)
      throw coverageSearchChoiceBindingFailure(
        input,
        coverage.planInstanceId,
        "Bind the reserved-credit Stack install to a selectable copy of the exact coverage target.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      candidates.slice(0, 1).map((o) => o.id),
      "runner_recombine_selected_stack_program",
    );
  }
  if (choice.source === "card_effect.bad_publicity_trade") {
    const amounts = selectableOptions
      .filter(
        (o) =>
          typeof o.value === "number" &&
          Number.isSafeInteger(o.value) &&
          o.value >= 0 &&
          o.id === `amount_${o.value}`,
      )
      .sort((a, b) => Number(b.value) - Number(a.value));
    const selected = amounts[0];
    if (!selected)
      throw unresolvedChoiceFailure(
        input,
        action,
        "The visible Bad Publicity exchange must offer a current payable amount.",
      );
    return validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      [selected.id],
      "current_bad_publicity_trade",
    );
  }
  if (choice.source === "corp.ice_rez_payment")
    return selectedDefenseIceRezPayment(
      input,
      action,
      currentPortfolio ?? residentPlanPortfolioSnapshot(input),
    );
  const resolved = (
    selectedOptionIds: readonly string[],
    resolverId: string,
  ): NonNullable<AiDecision["selectedChoices"]> =>
    validatedChoiceSelection(
      input,
      action,
      choice,
      selectableOptions,
      selectedOptionIds,
      resolverId,
    );
  if (input.side === "runner" && choice.source === "runner.departure_order") {
    const payment = selectableOptions.find((o) => o.id === "payment");
    const damage = selectableOptions.find((o) => o.id === "damage");
    const debt = isCardDefinitionId(payment?.value)
      ? territoryPlanningCard(
          payment.value,
        )?.engine.lifecycle?.on_leave_play?.find(
          (e) => e.kind === "pay_credits_or_lose_game",
        )
      : undefined;
    const packets = isCardDefinitionId(damage?.value)
      ? territoryPlanningCard(damage.value)?.engine.lifecycle
          ?.on_own_runner_installation_departure_damage
      : undefined;
    if (
      choice.kind !== "select_option" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      selectableOptions.length !== 2 ||
      !payment ||
      !damage ||
      debt?.kind !== "pay_credits_or_lose_game" ||
      !packets
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Missing bound departure payment or damage.",
      );
    // Do not elect immediate defeat while a preventable packet is still open.
    const next = input.playerView.own.credits >= debt.amount ? payment : damage;
    return resolved([next.id], "runner_departure_order");
  }
  if (input.side === "corp" && choice.source === "corp.run_start_counter_rez") {
    const rez = selectableOptions.find((o) => o.id === "rez");
    const pass = selectableOptions.find((o) => o.id === "pass");
    const cost = rez?.metadata?.creditCost;
    const card = input.playerView.servers
      .flatMap((s) => s.root)
      .find(
        (c) =>
          c.instanceId === choice.sourceCardInstanceId &&
          c.definitionId === choice.sourceCardDefinitionId &&
          c.known &&
          !c.rezzed &&
          c.controller === "corp",
      );
    const spec =
      card?.definitionId === undefined
        ? undefined
        : territoryPlanningCard(card.definitionId)?.engine;
    if (
      spec?.corpUtility?.kind !== "run_start_liquid_counter_pool" ||
      choice.visibility !== "private_to_side" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      !rez ||
      !pass ||
      typeof cost !== "number" ||
      !Number.isSafeInteger(cost) ||
      cost < 0
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "The optional run-opening rez must match its exact private source and cost.",
      );
    const owed = input.playerView.own.corpCreditGainDebt ?? 0;
    return resolved(
      [cost === 0 || (cost === 1 && owed === 0) ? rez.id : pass.id],
      "corp_run_start_counter_rez_exact_offer",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_run_start.scored_tag_toll"
  ) {
    const end = selectableOptions.find((o) => o.id === "end");
    const pay = selectableOptions.find((o) => o.id === "pay");
    const cost = end?.metadata?.creditCost;
    const remaining = end?.metadata?.amount;
    if (
      !end ||
      typeof cost !== "number" ||
      !Number.isSafeInteger(cost) ||
      cost < 1 ||
      typeof remaining !== "number" ||
      !Number.isSafeInteger(remaining) ||
      remaining < cost ||
      (pay &&
        (pay.metadata?.creditCost !== cost ||
          pay.metadata?.amount !== remaining))
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Use the exact live scored-Agenda toll and the legal end-run option.",
      );
    return resolved(
      [pay?.metadata?.optionKind === "scored_toll_pay_bound" ? "pay" : "end"],
      "runner_scored_run_start_tag_toll",
    );
  }
  if (input.side === "runner" && choice.source === HQ_OPERATION_REVIEW)
    return resolved(
      selectHqOperationReview(input),
      "exact_private_hq_operation_targets",
    );
  if (input.side === "runner" && choice.source === DISCARD_PRICE_HQ_VIEW)
    return resolved(["done"], "discard_price_hq_acknowledge");
  if (
    input.side === "corp" &&
    (choice.source === "runner_start.private_inspection_hq_select" ||
      choice.source === DISCARD_PRICE_HQ_SELECT)
  ) {
    const hq = input.playerView.own.gripOrHq;
    const entries = selectableOptions.map((option) => {
      const c = hq.find(
        (card) => card.known && card.instanceId === option.value,
      );
      if (
        !c ||
        (choice.source === DISCARD_PRICE_HQ_SELECT
          ? !/^hq_show_[1-9][0-9]*$/.test(option.id)
          : option.id !== `card_${c.instanceId}`)
      )
        throw unresolvedChoiceFailure(
          input,
          action,
          "Use only the current private HQ inspection offer.",
        );
      const duplicates = hq.filter(
        (x) => x.known && x.definitionId === c.definitionId,
      ).length;
      return {
        option,
        value:
          (c.type === "agenda"
            ? 100 + (c.agendaPoints ?? 0) * 10
            : c.type === "ice"
              ? 20
              : 10) - duplicates,
      };
    });
    entries.sort(
      (a, b) => a.value - b.value || a.option.id.localeCompare(b.option.id),
    );
    return resolved(
      entries.slice(0, choice.maxSelections).map((e) => e.option.id),
      "runner_start_private_hq_disclose",
    );
  }
  if (
    input.side === "runner" &&
    (choice.source === "runner_start.private_inspection_view" ||
      choice.source === "runner_start.private_inspection_stack_view" ||
      choice.source === "runner_start.private_inspection_rd_view")
  )
    return resolved(["done"], "runner_start_private_inspection_ack");
  if (
    input.side === "runner" &&
    isChoiceSourceOf(choice.source, "runner_license.free_hardware")
  ) {
    const installedDeck = input.playerView.own.rig?.find(
      (card) =>
        card.known &&
        card.definitionId !== undefined &&
        territoryPlanningCard(card.definitionId)?.engine.hardwareDeck === true,
    );
    const options = selectableOptions
      .flatMap((option) => {
        if (option.id === "decline") return [];
        const card = input.playerView.own.gripOrHq.find(
          (c) =>
            c.known &&
            c.type === "hardware" &&
            c.instanceId === option.value &&
            c.definitionId ===
              option.metadata?.licenseFreeHardwareDefinitionId &&
            option.id === `install:${c.instanceId}`,
        );
        if (!card || card.definitionId === undefined)
          throw unresolvedChoiceFailure(
            input,
            action,
            "Free hardware must be an exact current private Grip option.",
          );
        const engine = territoryPlanningCard(card.definitionId)?.engine;
        const replacesDeck = engine?.hardwareDeck && installedDeck;
        const value =
          2 +
          (card.installCost ?? 0) +
          (card.memoryLimitBonus ?? 0) * 2 -
          (replacesDeck
            ? 4 +
              (installedDeck.installCost ?? 0) +
              (installedDeck.memoryLimitBonus ?? 0) * 2
            : 0);
        return value > 0 ? [{ id: option.id, value }] : [];
      })
      .sort(
        (left, right) =>
          right.value - left.value || left.id.localeCompare(right.id),
      );
    return resolved(
      [options[0]?.id ?? "decline"],
      "runner_license_use_bound_free_hardware",
    );
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "runner_license.archives_shuffle")
  ) {
    const choiceId =
      input.playerView.own.stackOrRdCount <= 2 ? "shuffle" : "decline";
    return resolved([choiceId], "corp_license_recycle_when_rd_is_low");
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "runner_license.corp_trash_breakers")
  ) {
    const rig = input.playerView.opponent.rig ?? [];
    const coverage = (id: number) =>
      new Set(
        territoryPlanningCard(id)?.engine.icebreakerAbilities?.flatMap((a) =>
          a.kind === "break_subroutine" && a.matches.kind === "ice_subtype"
            ? [a.matches.subtype]
            : [],
        ) ?? [],
      );
    const best = selectableOptions
      .flatMap((option) => {
        const meta = option.metadata;
        if (
          !meta?.licenseTrashTargetDefinitionIds ||
          !meta.licenseTrashTargetCount ||
          meta.licenseTrashPrintedInstallCredits === undefined
        )
          return [];
        const selected = meta.licenseTrashTargetDefinitionIds
          .split(",")
          .map(Number);
        const remaining = rig.flatMap((card) => {
          if (!card.known || !card.definitionId) return [];
          const index = selected.indexOf(card.definitionId);
          if (index !== -1) {
            selected.splice(index, 1);
            return [];
          }
          return [...coverage(card.definitionId)];
        });
        if (selected.length) return [];
        const totalLost = new Set(
          meta.licenseTrashTargetDefinitionIds
            .split(",")
            .flatMap((id) => [...coverage(Number(id))]),
        );
        const lastCopiesLost = [...totalLost].filter(
          (type) => !remaining.includes(type),
        ).length;
        return [
          {
            id: option.id,
            score: 25 * lastCopiesLost + meta.licenseTrashPrintedInstallCredits,
          },
        ];
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0];
    return resolved(
      [best?.id ?? "decline"],
      "corp_license_erase_visible_breaker_coverage",
    );
  }
  const privateLook = readChoiceBindings(choice.source, "p3_33.private_look");
  if (
    input.side === "corp" &&
    privateLook?.reason === "corp_operation" &&
    privateLook.zone === "runner_grip" &&
    exactCurrentChoiceAction(input, choice) === action &&
    selectableOptions.length === 1 &&
    selectableOptions[0]?.id === "done"
  )
    return resolved(["done"], "corp_private_runner_grip_acknowledged");
  if (
    input.side === "runner" &&
    privateLook?.reason === "ability" &&
    privateLook.zone === "runner_stack" &&
    selectableOptions.length === 1 &&
    selectableOptions[0]?.id === "done"
  )
    return resolved(["done"], "runner_stack_private_top_acknowledged");
  if (
    input.side === "corp" &&
    choice.source === "runner_start.private_inspection_rd_shuffle"
  ) {
    const shuffle = selectableOptions.find((o) => o.id === "shuffle");
    const price = shuffle?.metadata?.creditCost;
    const count = shuffle?.metadata?.amount;
    if (
      !shuffle ||
      price !== 1 ||
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 1 ||
      !selectableOptions.some((o) => o.id === "decline")
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Use the live paid R&D shuffle and its public peek count.",
      );
    return resolved(
      [
        input.playerView.own.credits >= price &&
        input.playerView.own.stackOrRdCount > 1 &&
        (count > 1 || input.playerView.own.credits > price)
          ? "shuffle"
          : "decline",
      ],
      "corp_runner_start_rd_shuffle_or_decline",
    );
  }
  if (
    input.side === "runner" &&
    choice.source === "runner_start.territory_upkeep"
  ) {
    const price = selectableOptions[0]?.metadata?.creditCost;
    if (
      typeof price !== "number" ||
      !Number.isSafeInteger(price) ||
      price < 1 ||
      !selectableOptions.some((o) => o.id === "trash")
    )
      throw unresolvedChoiceFailure(
        input,
        action,
        "Territory upkeep lacks its exact cost or disposal option.",
      );
    return resolved(
      [
        selectableOptions.some((o) => o.id === "pay") &&
        input.playerView.own.credits >= price &&
        input.playerView.own.stackOrRdCount > 1
          ? "pay"
          : "trash",
      ],
      "runner_territory_upkeep_exact_legal_choice",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "p3_37.search_stack_to_grip") &&
    choice.cardSearchPresentation?.sourceZone === "stack" &&
    (choice.cardSearchPresentation.selectableFilter === "resource" ||
      choice.cardSearchPresentation.selectableFilter === "hardware") &&
    choice.sourceCardDefinitionId !== undefined &&
    territorySearchSourceDefinition(choice.sourceCardDefinitionId)
  )
    return resolved(
      pickTerritorySearch(
        input,
        selectableOptions,
        choice.cardSearchPresentation.selectableFilter,
      ),
      "bound_territory_search_selection",
    );
  if (input.side === "corp" && choice.source === "corp.ordered_hq_on_rd")
    return resolved(
      orderedHqOnRdChoices(input, selectableOptions),
      "corp_order_hq_on_rd_exact",
    );
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.cardSearchPresentation?.sourceZone === "stack" &&
    choice.cardSearchPresentation.selectableFilter === "cyberpunk_resource"
  )
    return resolved(
      cyberpunkSearchSelection(input, selectableOptions, choice.maxSelections),
      "bounded_public_cyberpunk_search",
    );
  if (
    input.side === "runner" &&
    choice.source === "run_end.hack_counter_decay"
  ) {
    const rig = input.playerView.own.rig ?? [];
    const candidates = selectableOptions.flatMap((option) => {
      const card = rig.find(
        (c) => c.instanceId === option.value && c.known && c.type === "program",
      );
      const amount = card?.counters?.hack;
      return card &&
        amount &&
        option.id === `card_${card.instanceId}` &&
        option.metadata?.amount === amount
        ? [{ option, card, amount }]
        : [];
    });
    if (candidates.length !== selectableOptions.length || !candidates.length)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Hack-counter decay needs the current installed copy and count.",
      );
    candidates.sort(
      (a, b) =>
        Number(Boolean(b.card.maintenance)) -
          Number(Boolean(a.card.maintenance)) ||
        Number(a.card.subtypes?.includes("icebreaker")) -
          Number(b.card.subtypes?.includes("icebreaker")) ||
        (a.card.strength ?? 0) - (b.card.strength ?? 0) ||
        b.amount - a.amount ||
        a.option.id.localeCompare(b.option.id),
    );
    return resolved(
      [candidates[0]!.option.id],
      "runner_run_end_hack_counter_decay",
    );
  }
  if (
    input.side === "runner" &&
    (choice.source === handDiscardChoiceSource ||
      choice.source === matchedRunnerDiscardSource)
  )
    return resolved(
      selectedHandDiscard(input, action, currentPortfolio),
      "bound_runner_hand_discard",
    );
  if (
    input.side === "runner" &&
    !input.playerView.run?.successful &&
    isStackInspectionChoice(choice.source)
  )
    return resolved(
      selectedStackInspection(input, action, currentPortfolio),
      "resident_stack_inspection",
    );
  const exposeSelected = selectedBoundRunnerInstalledExposure(
    input,
    action,
    currentPortfolio,
  );
  if (exposeSelected !== undefined)
    return resolved(exposeSelected, "bound_runner_expose_installed_cards");
  const spendDeclaration = selectedRunnerRunSpendDeclaration(
    input,
    action,
    currentPortfolio,
  );
  if (spendDeclaration)
    return resolved(spendDeclaration, "bound_runner_run_spend_declaration");
  if (
    input.side === "runner" &&
    (choice.source === "maintenance.normal_completion_draw" ||
      choice.source === "installation.first_reinstallation_draw" ||
      choice.source === "damage.first_suffered_draw")
  )
    return resolved(
      selectedNormalMaintenanceDraw(input, action, currentPortfolio),
      "resident_normal_maintenance_draw",
    );
  if (
    input.side === "runner" &&
    choice.source === "maintenance.normal_completion_optional_ice_wear"
  )
    return resolved(
      selectedNormalMaintenanceWear(input, action, currentPortfolio),
      "resident_normal_maintenance_ice_wear",
    );
  if (input.side === "runner" && choice.source === scoreBonusResponseSource)
    return resolved(
      selectedRunnerScoreBonusResponse(input, action, currentPortfolio),
      "resident_scored_agenda_bonus_response",
    );
  const murphy = selectMurphyMarkerTarget(input, action);
  if (murphy) return resolved(murphy, "bound_murphy_program_target");
  const programMarker = selectProgramInstallMarkerChoice(input, action);
  if (programMarker)
    return resolved(programMarker, "bound_installed_program_software_marker");
  const localAdvance = selectLocalDieAdvance(input, action);
  if (localAdvance)
    return resolved(localAdvance, "bound_local_install_die_advance");
  const damageControl = selectDamageControlChoice(input, action);
  if (damageControl)
    return resolved(damageControl, "bound_damage_control_choice");
  if (input.side === "corp" && choice.source === runnerStackRecallChoice)
    return resolved(
      selectedRunnerStackRecallChoice(input, action, currentPortfolio),
      "resident_runner_stack_recall",
    );
  if (isNegotiatedExchangeChoice(choice.source))
    return resolved(
      input.side === "corp"
        ? selectedCorpNegotiatedChoice(input, action, currentPortfolio)
        : selectedRunnerNegotiatedResponse(input, action, currentPortfolio),
      "resident_negotiated_exchange",
    );
  if (input.side === "corp" && choice.source === "card_effect.optional_trace")
    return resolved(
      selectedOptionalTrace(input, action, currentPortfolio),
      "resident_optional_trace",
    );
  if (input.side === "corp" && choice?.source === FORT_TRASH_DAMAGE_SOURCE)
    return resolved(
      selectedFortTrashDamage(input, action, currentPortfolio),
      "resident_fort_trash_damage",
    );
  if (
    input.side === "corp" &&
    choice.source === "corp_start.hosted_credit_withdrawal"
  )
    return resolved(
      selectedReserveWithdrawal(input, action, currentPortfolio),
      "resident_hosted_reserve_withdrawal",
    );
  if (
    input.side === "corp" &&
    choice.source === "corp.normal_root_advance_reward"
  )
    return resolved(
      selectedNormalAdvanceChoice(input, action, currentPortfolio),
      "resident_normal_advance_reward",
    );
  if (
    input.side === "runner" &&
    choice.source === "runner.on_play_hardware_reveal"
  )
    return resolved(
      selectedHardwareReveal(input, action, currentPortfolio),
      "resident_optional_hardware_reveal",
    );
  if (
    input.side === "runner" &&
    choice.source === "runner_start.install_overload"
  )
    return resolved(
      selectedStartInstallOverload(input, action, currentPortfolio),
      "resident_start_install_overload",
    );
  if (
    input.side === "runner" &&
    choice.source === "runner.on_play_free_maintenance"
  )
    return resolved(
      selectedFreeMaintenance(input, action, currentPortfolio),
      "resident_free_maintenance",
    );
  if (
    input.side === "runner" &&
    (choice.source === "runner.on_play_remove_tags" ||
      choice.source === "runner.post_tag_receipt_remove_one")
  )
    return resolved(
      selectedOnPlayTagRemoval(input, action, currentPortfolio),
      "resident_on_play_tag_removal",
    );
  const centralInstallRun = selectedInstallThenCentralRun(
    input,
    action,
    choice,
    currentPortfolio,
  );
  if (centralInstallRun)
    return resolved(centralInstallRun, "required_install_run_destination");
  if (
    input.side === "runner" &&
    (choice.source === "runner.draw_then_optional_grip_install" ||
      choice.source === "runner_start.reserve_trade" ||
      choice.source === "runner.trashed_program_reserve")
  )
    return resolved(
      selectedOptionalGripInstall(input, action, currentPortfolio),
      "resident_optional_grip_install",
    );
  if (
    input.side === "corp" &&
    (choice.source === "ice_encounter.optional_counter_subroutine" ||
      choice.source === "ice_encounter.optional_strength_counter" ||
      choice.source === "ice_encounter.copy_rezzed_strength")
  )
    return resolved(
      selectedDefenseEncounterAugmentation(input, action, currentPortfolio),
      "resident_corp_encounter_augmentation",
    );
  if (
    input.side === "corp" &&
    choice.resolutionKind === "corp_credit_gain_allocation"
  )
    return resolved(
      selectedCorpInvestmentGainOption(input, action, currentPortfolio) ??
        selectedCorpLiquidGainOption(input, action, currentPortfolio),
      "bound_corp_liquid_gain",
    );
  if (input.side === "corp" && choice.source === START_OVERLOAD_ADVANCE)
    return resolved(
      selectedStartOverloadAdvance(input, action, currentPortfolio),
      "resident_corp_start_overload_advance",
    );
  if (
    input.side === "corp" &&
    choice.source === "corp_start.subtype_strain_repair"
  )
    return resolved(
      selectedCorpStartSubtypeStrainRepair(input, action, currentPortfolio),
      "resident_corp_start_subtype_strain_repair",
    );
  if (
    input.side === "corp" &&
    choice.source === "successful_run.corp_ice_strain"
  )
    return resolved(
      selectedCorpSuccessfulRunIceStrain(input, action, currentPortfolio),
      "resident_corp_successful_run_ice_strain",
    );
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "classic.indiscriminate_response_team")
  )
    return resolved(
      selectedCorpSuccessfulRunGripShuffle(input, action, currentPortfolio),
      "resident_corp_successful_run_grip_shuffle",
    );
  if (
    input.side === "corp" &&
    choice.source === "corp.maintenance_pair_strain_repair"
  )
    return resolved(
      selectedCorpMaintenancePairStrainRepair(input, action, currentPortfolio),
      "resident_corp_maintenance_pair_strain_repair",
    );
  if (
    input.side === "corp" &&
    choice.source === "successful_run.corp_root_to_hq"
  )
    return resolved(
      selectedDefenseRootToHq(input, action, currentPortfolio),
      "resident_corp_root_to_hq",
    );
  if (input.side === "corp" && choice.source === "maintenance.corp_completion")
    return resolved(
      selectCorpMaintenance(input, action, currentPortfolio),
      "resident_corp_maintenance",
    );
  if (isCorpIceReserveChoice(input))
    return resolved(
      selectedDefenseIceReserve(input, action, currentPortfolio),
      "resident_corp_ice_reserve",
    );
  if (input.side === "corp" && choice.source === "corp.rez_ice_subtype")
    return resolved(
      selectedDefenseRezSubtype(input, action, currentPortfolio),
      "resident_corp_rez_subtype",
    );
  if (input.side === "corp" && isCorpHandArchiveChoiceSource(choice.source))
    return resolved(
      selectedCorpHandArchiveOptions(input, action, currentPortfolio),
      "resident_corp_hand_archive",
    );
  if (isRunnerProgramTrashBackupWindow(input))
    return resolved(
      selectedRunnerProgramTrashBackup(input, action, currentPortfolio),
      "bound_runner_program_trash_backup",
    );
  if (isRunnerDamageReplacementWindow(input))
    return resolved(
      selectedRunnerDamageReplacement(input, action, currentPortfolio),
      "bound_runner_damage_replacement",
    );
  if (choice.source === upgradeExchangeSource)
    return resolved(
      selectedUpgradeExchange(input, action, currentPortfolio),
      "bound_corp_upgrade_exchange",
    );
  if (choice.source === hqUpgradeSource)
    return resolved(
      selectedHqUpgradeChoice(input, action, currentPortfolio),
      "bound_corp_hq_upgrade",
    );
  if (isChoiceSourceOf(choice.source, "printed_subroutine.optional_draw"))
    return resolved(
      selectedCorpPrintedDrawChoice(input, action, currentPortfolio),
      "bound_corp_subroutine_draw",
    );
  if (isChoiceSourceOf(choice.source, "scored_agenda.draw_or_install"))
    return resolved(
      selectedCorpScoreBuildChoice(input, action, currentPortfolio),
      "bound_corp_score_build",
    );
  if (isChoiceSourceOf(choice.source, "v1922.corp_rd_arrange_top5"))
    return resolved(
      selectedCorpRdReorderChoice(input, action, currentPortfolio),
      "bound_corp_rd_reorder",
    );
  if (choice.source === "setup.mulligan") {
    const opening =
      input.side === "corp"
        ? dependencies.evaluateCorpOpeningHand(input)
        : dependencies.evaluateRunnerOpeningHand(input);
    const selectedOptionId = selectableOptions.find(
      (option) => option.id === opening.decision,
    )?.id;
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "setup_mulligan",
    );
  }
  if (
    input.side === "corp" &&
    choice.source === "corp.archives_root_install_rez"
  )
    return resolved(
      selectedCorpArchivesRootRezOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_archives_root_rez",
    );
  if (
    input.side === "corp" &&
    (isChoiceSourceOf(choice.source, "corp.archives_ice_host_rez") ||
      isChoiceSourceOf(choice.source, "subroutine.corp_burn_hosted_ice"))
  )
    return resolved(
      selectedCorpArchivesIceHost(input, action),
      "corp_archives_ice_host",
    );
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.ice_redistribution")
  )
    return resolved(
      selectedCorpIceRedistribution(input, action),
      "corp_ice_redistribution",
    );
  if (input.side === "corp" && choice.source === "corp.start_ice_convoy")
    return resolved(
      [selectedCorpStartIceConvoy(input, action)],
      "corp_start_ice_convoy",
    );
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "corp_start.order")
  ) {
    const selectedOptionId = selectedCorpStartOfTurnOrderChoiceOptionId(
      input,
      action,
      choice,
      selectableOptions,
    );
    if (!selectedOptionId) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind Corp start ordering to complete current source profiles and the responsible domain ordering policy.",
      );
    }
    return resolved([selectedOptionId], "corp_start_of_turn_order");
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    choice.continuation?.family === "runner_hidden_draw_keep_or_top_replacement"
  ) {
    return resolved(
      selectedRunnerHiddenDrawReplacementOptionId(
        input,
        action,
        choice,
        selectableOptions,
        dependencies.discardKeepScore,
        currentPortfolio,
      ),
      "resident_runner_hidden_draw_replacement",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.continuation?.family === "runner_post_break_stealth_loss"
  ) {
    return resolved(
      selectedRunnerPostBreakStealthLossOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_post_break_stealth_loss",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "broken_ice.virus_counter")
  ) {
    return resolved(
      selectedRunnerBrokenIceVirusCounterOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_broken_ice_virus_counter",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    choice.source === "card_implementation.vacuum_link_rewind"
  ) {
    return resolved(
      selectedRunnerVacuumLinkRewindOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_vacuum_link_rewind",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "corp_start.rez")
  ) {
    return resolved(
      selectedCorpStartRezOptionIdFromEconomyPlan(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_start_rez_economy",
    );
  }
  const cyberneticDamageTargets = selectedCorpCyberneticDamageTargets(
    input,
    action,
  );
  if (cyberneticDamageTargets !== undefined)
    return resolved(
      cyberneticDamageTargets,
      "corp_cybernetic_trash_then_damage",
    );
  if (
    input.side === "corp" &&
    choice.source === "card_implementation.runner_installed_multi_trash" &&
    corpResourceTrashOperationProfile(choice.sourceCardDefinitionId)
  ) {
    const selected = selectedCorpResourceTrashOptionIdsFromResidentPunishPlan(
      input,
      action,
      currentPortfolio,
    );
    return resolved(selected, "resident_corp_resource_trash");
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.source === "card_implementation.runner_installed_multi_trash" &&
    !corpInstalledHardwareTrashOperationProfile(choice.sourceCardDefinitionId)
  ) {
    return resolved(
      selectedCorpAccessInstalledTrashOptionIdsFromResidentAmbushPlan(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_ambush_installed_trash",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "proteus.return_runner_programs") ||
      isChoiceSourceOf(choice.source, "rip.access_mark"))
  ) {
    return resolved(
      selectedCorpAccessProgramTargetOptionIdsFromResidentAmbushPlan(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      isChoiceSourceOf(choice.source, "rip.access_mark")
        ? "resident_corp_ambush_icebreaker_mark"
        : "resident_corp_ambush_program_bounce",
    );
  }
  if (input.side === "corp" && choice.source === SCORED_AGENDA_HOST_OPERATIONS)
    return resolved(
      boundScoredAgendaOperationHostingChoices(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "corp_score_host_operations",
    );
  if (isCorpIceProtectionOrRecoveryChoice(input, choice))
    return resolved(
      boundCorpIceProtectionOrRecoveryOption(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "corp_ice_protection_or_archives_recovery",
    );
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "v1922.corp_archives_to_hq")
  ) {
    return resolved(
      selectedCorpArchivesToHqOptionIdsFromBoundContinuation(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_archives_to_hq",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.strategic_planning_group_draw",
    )
  ) {
    return resolved(
      selectedCorpHandCardChoice(
        input,
        action,
        currentPortfolio,
        "draw_filter_window",
      ),
      "resident_corp_spg_draw_filter",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "classic.corporate_shuffle_hq_to_rd")
  ) {
    return resolved(
      selectedCorpHandCardChoice(
        input,
        action,
        currentPortfolio,
        "hq_shuffle_window",
      ),
      "resident_corp_corporate_shuffle_hq",
    );
  }
  if (input.side === "corp" && choice.source === fortCapacityCleanupSource)
    return resolved(
      selectedCorpFortCapacityCleanup(input, action, currentPortfolio),
      "resident_corp_fort_capacity_cleanup",
    );
  if (choice.source === "rules.unique_cleanup") {
    return resolved(
      input.side === "runner"
        ? selectedRunnerUniqueCleanup(input, action, currentPortfolio)
        : selectedCorpUniqueCleanup(input, action, currentPortfolio),
      `resident_${input.side}_unique_cleanup`,
    );
  }
  if (
    choice.kind === "select_cards" &&
    (choice.source === "discard_phase" ||
      (input.side === "runner" &&
        isResourceControlDiscardChoice(choice.source)) ||
      (input.side === "corp" &&
        (choice.source === "corp.root_departure_discard" ||
          choice.source === matchedCorpDiscardSource)))
  ) {
    if (input.side === "corp") {
      return resolved(
        selectedCorpHandCardChoice(
          input,
          action,
          currentPortfolio,
          "discard_window",
        ),
        "resident_corp_hand_discard",
      );
    }
    return resolved(
      selectedRunnerDiscardOptionIdsFromResidentDefensePlan(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "resident_runner_defense_discard",
    );
  }
  if (
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "runner.checkpoint_memory_cleanup")
  ) {
    return resolved(
      dependencies.selectedRunnerMemoryCheckpointTrashOptionIds(
        input,
        selectableOptions,
      ),
      "runner_checkpoint_memory_cleanup",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.continuation?.family === "runner_grip_install_with_temporary_credits"
  ) {
    return resolved(
      selectedRunnerEventInstallChoiceOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_event_install_choice",
    );
  }
  if (
    isChoiceSourceOf(choice.source, "runner_start.delayed_install") ||
    isChoiceSourceOf(choice.source, "runner.delayed_install_destination")
  ) {
    const portfolio = currentPortfolio;
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );
    const binding = executor?.moduleState as
      ShellTradersDestinationState | ShellTradersStartTurnState | undefined;
    const startTurn = isChoiceSourceOf(
      choice.source,
      "runner_start.delayed_install",
    );
    const exact =
      binding?.kind === "shell_traders_start_turn"
        ? exactShellTradersStartTurnAction(input, binding)
        : binding?.kind === "shell_traders_destination"
          ? exactShellTradersDestinationAction(input, binding)
          : undefined;
    if (
      input.side !== "runner" ||
      portfolio?.side !== "runner" ||
      portfolio.stateVersion !== input.playerView.stateVersion ||
      executor?.moduleId !== "runner.shell_traders_pipeline" ||
      !binding ||
      (startTurn
        ? binding.kind !== "shell_traders_start_turn"
        : binding.kind !== "shell_traders_destination" ||
          binding.sourceCardInstanceId !== choice.sourceCardInstanceId) ||
      exact?.actionId !== action.actionId ||
      !selectableOptions.some(
        (option) => option.id === binding.selectedOptionId,
      )
    ) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Preserve the current Shell Traders pipeline executor and its exact destination, target, action and state binding.",
      );
    }
    return resolved(
      [binding.selectedOptionId],
      startTurn
        ? "resident_runner_delayed_install_start_turn"
        : "resident_runner_delayed_install_destination",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "runner_start.order")
  ) {
    const selectedOptionId = selectedRunnerStartOfTurnOrderChoiceOptionId(
      input,
      action,
      choice,
      selectableOptions,
    );
    if (!selectedOptionId) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Resolve Runner start-of-turn ordering only from the exact current rule window and complete canonical source-effect profiles.",
      );
    }
    return resolved([selectedOptionId], "runner_start_of_turn_order");
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "runner_run_start.order")
  ) {
    const selectedOptionId = selectedRunnerRunStartOrderChoiceOptionId(
      input,
      action,
      choice,
      selectableOptions,
    );
    if (!selectedOptionId) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Resolve Runner run-start ordering only from the exact current rule window and complete canonical order-equivalent source profiles.",
      );
    }
    return resolved([selectedOptionId], "runner_run_start_order");
  }
  if (
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "v1912.delayed_install_memory")
  ) {
    return resolved(
      dependencies.selectedRunnerProgramInstallTrashOptionIds(
        input,
        choice,
        selectableOptions,
      ),
      "runner_delayed_install_memory",
    );
  }
  if (
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "runner_program_trash_before_install")
  ) {
    return resolved(
      selectedRunnerPlanBoundProgramTrashOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "runner_program_trash_before_install",
    );
  }
  const programInstallMemoryKind = readChoiceBindings(
    choice.source,
    "runner.program_install_memory",
  )?.kind;
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    programInstallMemoryKind === "hidden_search"
  ) {
    return resolved(
      selectedRunnerCoverageBoundProgramInstallMemoryOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "runner_coverage_bound_program_install_memory",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.pro018_stack_install_run_cleanup",
    )
  ) {
    return resolved(
      selectedRunnerDelayedProgramSearchChoiceOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
        dependencies,
      ),
      "resident_runner_delayed_program_search_choice",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    programInstallMemoryKind === "nonsearch"
  ) {
    return resolved(
      selectedRunnerEventInstallMemoryOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_event_install_memory",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    programInstallMemoryKind === "access"
  ) {
    return resolved(
      selectedRunnerAccessProgramInstallMemoryOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        dependencies.selectedRunnerProgramInstallTrashOptionIds,
      ),
      "runner_access_program_install_memory",
    );
  }
  if (
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "p3_56.pass_ice_program_trash") ||
      isChoiceSourceOf(
        choice.source,
        "card_implementation.active_ice_program_trash",
      ))
  ) {
    return resolved(
      dependencies.selectedRunnerForcedProgramTrashOptionIds(
        input,
        selectableOptions,
      ),
      "runner_forced_program_trash",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(
      choice.source,
      "runner.installed_resource_trash_for_credits",
    )
  ) {
    return resolved(
      selectedRunnerInstalledCardLiquidationOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "runner_installed_card_liquidation",
    );
  }
  if (
    input.side === "corp" &&
    choice.continuation?.family === "corp_advancement_counter"
  ) {
    return resolved(
      [
        selectedCorpScoreAdvancementOptionId(
          input,
          action,
          choice,
          selectableOptions,
          currentPortfolio,
        ),
      ],
      "resident_corp_score_advancement",
    );
  }
  if (
    input.side === "corp" &&
    (choice.continuation?.family === "corp_scored_agenda_hq_shuffle" ||
      isChoiceSourceOf(
        choice.source,
        "scored_agenda.hq_agenda_shuffle_credits",
      ))
  ) {
    const binding = residentCorpScoredAgendaHqShuffleBinding(
      input,
      action,
      choice,
      selectableOptions,
      currentPortfolio,
    );
    return resolved(
      binding.selectedOptionIds,
      "resident_corp_scored_agenda_hq_shuffle",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "scored_agenda.subtype_reveal")
  ) {
    return resolved(
      selectedCorpScoredAgendaSubtypeRevealOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_scored_agenda_subtype_reveal",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.scored_agenda_free_rez",
    )
  ) {
    return resolved(
      selectedCorpScoredAgendaFreeRezOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_scored_agenda_free_rez",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "scored_agenda.score_draw")
  ) {
    return resolved(
      selectedCorpScoreDrawOption(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_score_draw",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation_primitive.select_rezzed_ice_mark_modifier",
    )
  ) {
    return resolved(
      selectedCorpScoredAgendaIceMarkOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_scored_agenda_ice_mark",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "scored_agenda.start_draw_choice")
  ) {
    return resolved(
      [
        selectedCorpScoredAgendaStartDrawChoiceOptionId(
          input,
          action,
          choice,
          selectableOptions,
          currentPortfolio,
        ),
      ],
      "corp_scored_agenda_start_draw",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    (readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
      CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND ||
      readCorpSuccessfulRunInterventionSource(choice.source)?.kind ===
        CORP_FORT_RUN_REZ_SUPPORT_KIND)
  ) {
    return resolved(
      selectedCorpDelayedSuccessOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_corp_delayed_success",
    );
  }
  if (input.side === "corp" && choice.source === "corp.start_turn_tag_roll") {
    return resolved(
      selectedCorpStartTagRoll(input, action, currentPortfolio),
      "resident_corp_start_tag_roll",
    );
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.start_of_run_self_ice_move")
  ) {
    const moves = selectableOptions.filter((o) =>
      o.id.startsWith("ice_self_move_"),
    );
    if (moves.length) {
      const attacked = input.playerView.run?.attackedServerId;
      const useful = moves.find(
        (o) =>
          o.metadata?.targetServerId === attacked &&
          o.metadata?.sourceServerId !== attacked,
      );
      if (useful) return resolved([useful.id], "corp_run_start_self_ice_move");
      if (
        selectableOptions.every(
          (o) => o.id === "pass" || o.id.startsWith("ice_self_move_"),
        )
      ) {
        const pass = selectableOptions.find((o) => o.id === "pass");
        return resolved(pass ? [pass.id] : [], "corp_run_start_self_ice_move");
      }
    }
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.start_of_run_redirect")
  ) {
    const executor = currentPortfolio?.instances.find(
      (instance) =>
        instance.instanceId === currentPortfolio.executorInstanceId &&
        instance.moduleId === "corp.defend_servers" &&
        instance.executionState === "executor",
    );
    const binding = planBoundStartRunRedirectSelection(
      input,
      action,
      executor?.moduleState,
    );
    if (!binding)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind start-of-run redirection to the current defense executor, run and quoted source.",
      );
    return resolved(binding.selectedOptionIds, "corp_start_run_redirect");
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "card_implementation.classic_deflector")
  ) {
    return resolved(
      selectedCorpClassicDeflectorOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_classic_deflector_redirect",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.agenda_purge_install_targets",
    )
  ) {
    return resolved(
      selectedCorpAgendaPurgeInstallTargetOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_agenda_purge_install_targets",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.source === "card_implementation.runner_installed_multi_trash" &&
    corpInstalledHardwareTrashOperationProfile(choice.sourceCardDefinitionId)
  ) {
    const selected = selectedCorpHardwareTrashChoiceOptionIds(input, action);
    if (!selected) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Preserve the exact public installed-hardware target set, variable-X cardinality, state version and resolve-choice LegalAction binding.",
      );
    }
    return resolved(selected, "corp_hardware_trash_by_counter");
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(
      choice.source,
      "subroutine.installed_breaker_strength_counter",
    )
  ) {
    return resolved(
      selectedCorpInstalledBreakerCounterOptions(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_installed_breaker_counter",
    );
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.trash_installed_program",
    )
  ) {
    const selected = selectedCorpProgramTrashChoiceOptionIds(
      input,
      action,
      choice,
      selectableOptions,
      currentPortfolio,
    );
    return resolved(selected, "corp_program_trash_subroutine");
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_cards" &&
    isChoiceSourceOf(choice.source, "trace_success.hardware_wrecker")
  ) {
    return resolved(
      selectedCorpTraceHardwareTrashChoiceOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_trace_hardware_trash_subroutine",
    );
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
    )
  )
    return resolved(
      selectedCorpScoredIceInstallOptions(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "corp_scored_ice_install",
    );
  if (
    input.side === "corp" &&
    choice.source === "printed_subroutine.same_fort_advance"
  ) {
    const placed = input.playerView.servers.flatMap((server) =>
      server.id === "archives"
        ? (server.archivesInstalledRoot ?? [])
        : server.root,
    );
    const options = selectableOptions.filter(
      (option) => option.id !== "decline",
    );
    const rank = (option: (typeof options)[number]) => {
      const known = placed.find((card) => card.instanceId === option.value);
      return known?.type === "agenda"
        ? 4
        : known?.type === "asset" || known?.type === "upgrade"
          ? 2
          : 0;
    };
    options.sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id));
    const decline = selectableOptions.find((o) => o.id === "decline");
    const preferred = options[0];
    const chosen =
      preferred && rank(preferred) >= (input.playerView.own.credits > 1 ? 2 : 4)
        ? preferred
        : decline;
    return resolved(
      chosen ? [chosen.id] : [],
      "corp_printed_subroutine_fort_advance",
    );
  }
  if (
    input.side === "corp" &&
    choice.source === "corp.operation_choose_installed_ice_swap_pair"
  ) {
    const slots = input.playerView.servers.flatMap((server) => {
      const root =
        server.id === "archives"
          ? (server.archivesInstalledRoot ?? [])
          : server.root;
      const weight = root.some((card) => card.type === "agenda")
        ? 8
        : server.id === "hq" || server.id === "rd"
          ? 5
          : 2;
      return server.ice.map((card, index) => ({
        card,
        priority: weight + index / 10,
      }));
    });
    const scored = selectableOptions.flatMap((option) => {
      const slot = slots.find((s) => s.card.instanceId === option.value);
      return slot ? [{ id: option.id, slot }] : [];
    });
    const value = (slot: (typeof slots)[number]) =>
      Number(slot.card.strength ?? 0) + (slot.card.rezzed ? 2 : 0);
    const pairs = scored
      .flatMap((first, index) =>
        scored.slice(index + 1).map((second) => ({
          ids: [first.id, second.id],
          delta:
            (value(second.slot) - value(first.slot)) *
            (first.slot.priority - second.slot.priority),
        })),
      )
      .sort(
        (a, b) =>
          b.delta - a.delta || a.ids.join(":").localeCompare(b.ids.join(":")),
      );
    return resolved(
      pairs[0]?.ids ?? [],
      "corp_operation_installed_ice_swap_pair",
    );
  }
  if (
    input.side === "corp" &&
    choice.source === "corp.operation_optional_swapped_ice_rez"
  ) {
    const done = selectableOptions.find((option) => option.id === "done");
    const affordable = selectableOptions
      .filter(
        (option) =>
          option.id !== "done" &&
          typeof option.metadata?.creditCost === "number" &&
          option.metadata.creditCost <=
            Math.max(0, input.playerView.own.credits - 1),
      )
      .sort(
        (a, b) =>
          a.metadata!.creditCost! - b.metadata!.creditCost! ||
          a.id.localeCompare(b.id),
      );
    const selected = affordable[0] ?? done;
    return resolved(
      selected ? [selected.id] : [],
      "corp_operation_optional_swapped_ice_rez",
    );
  }
  if (
    input.side === "corp" &&
    choice.source === "corp.paid_rd_maintenance_search"
  )
    return resolved(
      selectedCorpCriticalPathOptions(input, action, currentPortfolio),
      "corp_paid_rd_maintenance",
    );
  if (
    input.side === "corp" &&
    choice.source === "corp.paid_same_title_multicompile"
  )
    return resolved(
      selectedCorpMulticompileOptions(input, action, currentPortfolio),
      "corp_paid_multicompile",
    );
  if (
    input.side === "corp" &&
    (choice.source === "corp.root_support_install" ||
      choice.source === "corp.root_support_rez")
  )
    return resolved(
      selectedCorpSysopRootSupportOptions(input, action, currentPortfolio),
      "corp_sysop_root_support",
    );
  if (
    input.side === "corp" &&
    choice.source === "printed_subroutine.corp_paid_run"
  )
    return resolved(
      selectedCorpPaidRunSubroutineOptions(input, action, currentPortfolio),
      "corp_paid_run_subroutine",
    );
  if (input.side === "corp" && choice.source === RUNNER_BAD_PUBLICITY_RESPONSE)
    return resolved(
      boundRunnerBadPublicityResponse(input, action, currentPortfolio),
      "corp_runner_bad_publicity_response",
    );
  if (input.side === "corp" && isChoiceSourceOf(choice.source, "corp_run_start.marker_order"))
    return resolved(boundMarkerOrder(input, action, choice, currentPortfolio), "corp_marker_order");
  if (input.side === "corp" && isChoiceSourceOf(choice.source, "v199.aardvark"))
    return resolved(
      boundCorpAardvarkInterceptionOption(input, action, choice, currentPortfolio),
      "corp_aardvark_interception",
    );
  if (input.side === "corp" && choice.source === PAID_BREAK_COUNTERTRACE_SOURCE)
    return resolved(
      boundCorpPaidBreakCountertraceOption(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "corp_paid_break_countertrace",
    );
  if (input.side === "corp" && choice.source === "printed_subroutine.mode")
    return resolved(
      selectedCorpSubroutineModeOptionIds(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_printed_subroutine_mode",
    );
  if (
    input.side === "runner" &&
    choice.source === "printed_subroutine.random_fort_or_jack_out"
  )
    return resolved(
      selectedRunnerRandomFortOptions(input, action, choice, currentPortfolio),
      "runner_random_fort_response",
    );
  if (input.side === "runner" && choice.source === "printed_subroutine.payment")
    return resolved(
      selectedRunnerSubroutinePaymentOptionIds(
        input,
        action,
        choice,
        currentPortfolio,
      ),
      "runner_printed_subroutine_payment",
    );
  if (
    choice.kind === "select_cards" &&
    isHqToNewRemoteOptionalRezChoice(choice)
  ) {
    const selected = selectedAffordableOptionalRezOptionIds(
      input,
      choice,
      selectableOptions,
    );
    if (!selected) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Expose complete temporary-credit and installed-card rez-cost data for the HQ-to-remote rez choice.",
      );
    }
    return resolved(selected, "hq_to_new_remote_optional_rez");
  }
  if (
    choice.kind === "select_cards" &&
    isHqToNewRemoteInstallRezChoice(choice)
  ) {
    return resolved(
      selectedHqToNewRemoteInstallRezOptionIds(
        input,
        choice,
        selectableOptions,
      ),
      "hq_to_new_remote_install_rez",
    );
  }
  if (
    input.side === "corp" &&
    choice.source === "runner_end.rez_temporarily_derezzed_ice"
  )
    return resolved(
      selectedTemporaryNamedIceRez(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_defense_temporary_named_ice_rez",
    );
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(
      choice.source,
      "card_implementation.corp_choice_rez_or_trash_ice_decision",
    )
  ) {
    const selected = selectedCorpRezOrTrashIceOptionId(
      input,
      action,
      choice,
      selectableOptions,
      currentPortfolio,
    );
    return resolved([selected], "corp_rez_or_trash_ice");
  }
  if (
    input.side === "runner" &&
    choice.kind === "bid_amount" &&
    isRunnerTargetedBypassHideChoice(choice)
  ) {
    return resolved(
      [
        selectedRunnerTargetedBypassHideChoiceOptionId(
          input,
          action,
          choice,
          selectableOptions,
          currentPortfolio,
        ),
      ],
      "runner_targeted_bypass_hide",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isRunnerTargetedBypassChoice(choice)
  ) {
    return resolved(
      [
        selectedRunnerTargetedBypassChoiceOptionId(
          input,
          action,
          choice,
          selectableOptions,
          currentPortfolio,
        ),
      ],
      "runner_targeted_bypass",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_cards" &&
    isRunnerTargetedIceTrashChoice(choice)
  ) {
    return resolved(
      [
        selectedRunnerTargetedIceTrashChoiceOptionId(
          input,
          action,
          choice,
          selectableOptions,
          currentPortfolio,
        ),
      ],
      "runner_targeted_ice_trash",
    );
  }
  if (
    choice.kind === "select_cards" &&
    (isChoiceSourceOf(choice.source, "v1917.corp_hq_agenda_reveal") ||
      isChoiceSourceOf(choice.source, "p3_36.show_hq_agendas_for_credits"))
  ) {
    return resolved(
      selectableOptions
        .slice(0, choice.maxSelections)
        .map((option) => option.id),
      "corp_hq_agenda_reveal_for_credits",
    );
  }
  if (isChoiceSourceOf(choice.source, "p3_35.access_payment")) {
    return resolved(
      selectedCorpAccessPaymentOptionsFromAmbushPlan(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "corp_access_payment",
    );
  }
  if (choice.kind === "select_cards") {
    const coverageSource = runnerCoverageSearchSourceChoiceBinding(
      input,
      currentPortfolio,
    );
    if (coverageSource) {
      if (action.actionId !== coverageSource.actionId) {
        throw unresolvedChoiceFailure(
          input,
          action,
          "Preserve the exact coverage source-choice LegalAction.",
        );
      }
      return resolved(
        [coverageSource.optionId],
        "bound_runner_coverage_search_source",
      );
    }
    const runSearch = selectedRunnerRunProgramSearchOptionIds(
      input,
      action,
      choice,
      currentPortfolio,
    );
    if (runSearch)
      return resolved(runSearch, "bound_runner_run_program_search");
    if (isCorpHqRetainPaymentChoice(input)) {
      return resolved(
        selectedCorpHqRetainPayment(input, action, currentPortfolio),
        "corp_hq_retain_payment",
      );
    }
    const remoteExpose = selectedRunnerRemoteExposeChoiceOptionIds(
      input,
      action,
      choice,
      selectableOptions,
      currentPortfolio,
    );
    if (remoteExpose)
      return resolved(remoteExpose, "bound_runner_remote_expose");
    const runStartExposure = selectedRunnerRunStartExposure(
      input,
      action,
      currentPortfolio,
    );
    if (runStartExposure)
      return resolved(runStartExposure, "resident_run_start_exposure");
    const optionalRunChoice = selectedRunnerOptionalRunChoice(
      input,
      action,
      choice,
      currentPortfolio,
    );
    if (optionalRunChoice)
      return resolved(optionalRunChoice, "bound_runner_optional_run_choice");
    const remoteBypassSearch = selectedRunnerRemoteBypassSearchOptionIds(
      input,
      action,
      choice,
      selectableOptions,
      currentPortfolio,
    );
    if (remoteBypassSearch)
      return resolved(remoteBypassSearch, "bound_runner_remote_bypass_search");
    const boundMultiSearch =
      selectedBoundRunnerCoverageMultiSearchChoiceOptionIds(
        input,
        action,
        currentPortfolio,
      );
    if (boundMultiSearch)
      return resolved(boundMultiSearch, "bound_runner_coverage_multi_search");
    const coverageBinding = runnerCoverageSearchChoiceBinding(
      input,
      choice,
      currentPortfolio,
    );
    const developmentBinding = coverageBinding
      ? undefined
      : runnerDevelopmentSearchChoiceBinding(
          input,
          action,
          choice,
          currentPortfolio,
        );
    if (developmentBinding?.sourceOptionId)
      return resolved(
        [developmentBinding.sourceOptionId],
        "bound_runner_development_search_source",
      );
    const preferredServerId =
      coverageBinding?.serverId ?? runnerStrategicSearchTarget(input);
    const searchSelected = selectedSearchChoiceOptionIds(
      choice,
      selectableOptions,
      {
        features: dependencies.extractAiFeatures(input),
        rolesForCardId: dependencies.rolesForCardId,
        effectsForCardId: dependencies.effectsForCardId,
        ...(coverageBinding
          ? {
              requiredCoverage: coverageBinding.requiredCoverage,
              optionalExactTargetOnly: coverageBinding.optionalExactTargetOnly,
              ...(coverageBinding.targetCardInstanceId
                ? {
                    preferredCardInstanceId:
                      coverageBinding.targetCardInstanceId,
                  }
                : {}),
              ...(coverageBinding.targetDefinitionId
                ? {
                    preferredCardDefinitionId:
                      coverageBinding.targetDefinitionId,
                  }
                : {}),
            }
          : developmentBinding
            ? {
                optionalExactTargetOnly:
                  developmentBinding.optionalExactTargetOnly,
                ...(developmentBinding.targetCardInstanceId
                  ? {
                      preferredCardInstanceId:
                        developmentBinding.targetCardInstanceId,
                    }
                  : {}),
                preferredCardDefinitionId:
                  developmentBinding.targetDefinitionId,
              }
            : {}),
        ...(preferredServerId ? { preferredServerId } : {}),
      },
    );
    if (searchSelected) {
      return resolved(searchSelected, "search_choice");
    }
  }
  if (
    isChoiceSourceOf(choice.source, "card_implementation.random_dice_split")
  ) {
    const selectedOptionId = selectedPlayfulAiChoiceOptionId(selectableOptions);
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "playful_ai",
    );
  }
  if (
    input.side === "corp" &&
    isChoiceSourceOf(choice.source, "trace_start_boost")
  )
    return resolved(
      selectedDefenseTraceBoost(input, action, currentPortfolio),
      "resident_corp_trace_boost",
    );
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "trace_start_reaction")
  ) {
    return resolved(
      selectedRunnerTraceStartFailureOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_trace_start_failure",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "trace_base_link")
  ) {
    const dieChoice = traceBaseLinkDieSelection(input);
    if (dieChoice)
      return resolved([dieChoice], "runner_current_trace_base_link_roll");
    return resolved(
      selectedRunnerTraceBaseLinkOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_trace_base_link",
    );
  }
  if (
    input.side === "runner" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "trace_success_cancel")
  ) {
    return resolved(
      selectedRunnerTraceSuccessCancelOptionId(
        input,
        action,
        choice,
        selectableOptions,
        currentPortfolio,
      ),
      "resident_runner_trace_success_cancel",
    );
  }
  if (isChoiceSourceOf(choice.source, "trace_post_bid_link")) {
    const selectedOptionId = selectedPostBidLinkChoiceOptionId(
      choice,
      latestTraceContext(input),
    );
    if (selectedOptionId === undefined)
      throw unresolvedChoiceFailure(
        input,
        action,
        "The current post-bid Trace choice has no selectable pass or quoted Link option.",
      );
    return resolved([selectedOptionId], "post_bid_link");
  }
  if (readChoiceBindings(choice.source, "trace")?.corpPayment) {
    const payment = choice.traceCorpPayment;
    const trace = input.playerView.trace;
    if (
      input.side !== "corp" ||
      trace?.phase !== "corp_bid" ||
      !isBoundChoiceSource(choice.source, "trace", {
        traceId: trace.traceId,
        corpPayment: true,
      }) ||
      !payment
    ) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "The current Corp Trace action must bind its Engine payment quote.",
      );
    }
    const selectedIds: string[] = [];
    const selectedOptionAmounts: number[] = [];
    const sources = [];
    for (const option of selectableOptions) {
      const source = option.metadata?.traceCorpPaymentSource;
      if (!source) {
        throw unresolvedChoiceFailure(
          input,
          action,
          "A Corp Trace payment source has an invalid Engine amount.",
        );
      }
      sources.push({
        kind: source.kind,
        maxAmount: source.maxAmount,
        amount: source.recommendedAmount,
      });
      if (source.recommendedAmount === 0) continue;
      selectedIds.push(option.id);
      selectedOptionAmounts.push(source.recommendedAmount);
    }
    if (
      sources.length === 0 ||
      !traceCorpPaymentBalance(payment, sources)?.canPay
    ) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "The Engine-quoted Corp Trace payment does not cover the current bid.",
      );
    }
    return {
      ...resolved(selectedIds, "corp_trace_payment_sources"),
      selectedOptionAmounts,
    };
  }
  if (isChoiceSourceOf(choice.source, "trace_runner_bid_payment")) {
    const selectedOptionId = choice.options
      .flatMap((option) =>
        Number.isSafeInteger(option.value)
          ? [{ id: option.id, amount: Number(option.value) }]
          : [],
      )
      .sort(
        (left, right) =>
          right.amount - left.amount || left.id.localeCompare(right.id),
      )[0]?.id;
    if (!selectedOptionId) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "The Runner Trace payment source Choice has no current numeric allocation.",
      );
    }
    return resolved([selectedOptionId], "runner_trace_payment_source");
  }
  if (isChoiceSourceOf(choice.source, "runner_draw.draw_tax")) {
    const selectedOptionId =
      selectableOptions.find((option) => option.id === "pay_credit")?.id ??
      selectableOptions.find((option) => option.id === "take_tag")?.id;
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "runner_draw_tax",
    );
  }
  if (input.side === "runner" && choice.source === DECK_HOST_SWITCH_CHOICE)
    return resolved(
      selectedRunnerDeckHostSwitch(input, action, choice, selectableOptions),
      "mandatory_deck_host_destination",
    );
  if (input.side === "corp" && choice.source === AUTOMATIC_TAG_AVOIDANCE_CHOICE)
    return resolved(
      [
        selectedAutomaticTagAvoidanceCounterpayment(
          input,
          action,
          choice,
          selectableOptions,
        ),
      ],
      "corp_automatic_tag_avoidance_counterpayment",
    );
  if (isChoiceSourceOf(choice.source, "runner_draw.draw_tax_rez")) {
    const selectedOptionId =
      selectableOptions.find((option) => option.id.startsWith("rez_"))?.id ??
      selectableOptions.find((option) => option.id === "pass")?.id;
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "runner_draw_tax_rez",
    );
  }
  const optionalRunChoice = selectedRunnerOptionalRunChoice(
    input,
    action,
    choice,
    currentPortfolio,
  );
  if (optionalRunChoice)
    return resolved(optionalRunChoice, "bound_runner_optional_run_choice");
  if (
    input.side === "runner" &&
    isChoiceSourceOf(choice.source, "successful_run.credit_loss_spend")
  ) {
    const selectedOptionId = selectedCreditLossSpendOptionId(
      input,
      selectableOptions,
    );
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "successful_run_credit_loss_spend",
    );
  }
  if (isCorpMeatDamageBuyThroughChoice(input))
    return resolved(
      [selectedCorpMeatDamageBuyThrough(input, action, choice, selectableOptions)],
      "corp_meat_damage_buythrough",
    );
  if (input.side === "runner") {
    const recallProtection = selectedRunnerRecallProtection(input, action);
    if (recallProtection)
      return resolved(recallProtection, "runner_bound_stack_recall_protection");
    if (isMaintenancePreventionChoice(input))
      return resolved(
        selectedMaintenancePreventionOption(input, action, currentPortfolio),
        "resident_run_paid_prevention",
      );
    if (choice.source === "v120.event_modification.prevent") {
      const fundingResponse = selectedRunnerFundingDamageResponse(
        input,
        action,
        currentPortfolio,
      );
      if (fundingResponse)
        return resolved(fundingResponse, "bound_runner_funding_damage");
      const selectedDamagePreventionOptionId =
        selectedRunnerOptionalChoiceOptionId(
          input,
          action,
          runnerDamagePreventionChoiceResolution(
            input,
            choice,
            selectableOptions,
          ),
          selectableOptions,
        );
      return resolved(
        [selectedDamagePreventionOptionId],
        "runner_damage_prevention",
      );
    }
    if (choice.source === "v120.event_modification.avoid") {
      const selectedTagAvoidanceOptionId = selectedRunnerOptionalChoiceOptionId(
        input,
        action,
        runnerTagAvoidanceChoiceResolution(input, choice, selectableOptions),
        selectableOptions,
      );
      return resolved([selectedTagAvoidanceOptionId], "runner_tag_avoidance");
    }
  }
  if (
    input.side === "corp" &&
    choice.kind === "select_option" &&
    isChoiceSourceOf(choice.source, "damage_replacement")
  ) {
    return resolved(
      [
        selectedCorpDamageReplacementChoiceOptionId(
          input,
          action,
          choice,
          selectableOptions,
        ),
      ],
      "corp_damage_replacement",
    );
  }
  if (choice.kind === "bid_amount") {
    const selectedOptionId = selectedBidChoiceOptionId(
      input,
      choice,
      latestTraceContext(input),
    );
    return resolved(
      selectedOptionId !== undefined ? [selectedOptionId] : [],
      "bid_amount",
    );
  }

  const forcedSelection = selectedForcedChoiceOptionIds(
    choice,
    selectableOptions,
  );
  if (forcedSelection !== undefined) {
    return resolved(forcedSelection, "engine_forced_selection");
  }
  throw unresolvedChoiceFailure(
    input,
    action,
    "Register a complete domain resolver or preserve an exact resident-plan continuation for this non-forced choice.",
  );
}

function selectedCorpDamageReplacementChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
): string {
  const sourceCardId = readCompleteChoiceBindings(
    choice.source,
    "damage_replacement",
  )?.sourceCardId;
  const sourceCard = sourceCardId
    ? input.playerView.own.scoreArea.find(
        (card) =>
          card.instanceId === sourceCardId &&
          card.known &&
          card.definitionId === 64 &&
          card.type === "agenda",
      )
    : undefined;
  const replacementOptions = selectableOptions
    .map((option) => ({
      option,
      amount:
        typeof option.value === "string" && /^\d+$/.test(option.value)
          ? Number(option.value)
          : Number.NaN,
    }))
    .sort((left, right) => left.amount - right.amount);
  const amounts = replacementOptions.map((entry) => entry.amount);
  const exactOptionSet =
    replacementOptions.length >= 2 &&
    amounts.every(
      (amount, index) => Number.isSafeInteger(amount) && amount === index,
    ) &&
    replacementOptions.every(
      ({ option, amount }) =>
        option.id === `replace_${sourceCardId}_${amount}` &&
        option.selectable !== false,
    );
  const [requirement] = action.choiceRequirements ?? [];
  const exactBinding =
    input.side === "corp" &&
    sourceCard !== undefined &&
    choice.side === "corp" &&
    choice.kind === "select_option" &&
    choice.visibility === "public" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    exactOptionSet &&
    action.side === "corp" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === replacementOptions.length &&
    replacementOptions.every(({ option }) =>
      requirement.optionIds.includes(option.id),
    );
  const preserveDamage = replacementOptions.find((entry) => entry.amount === 0);
  if (!exactBinding || !preserveDamage) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve Corp damage replacement only from the exact scored source, current public contiguous replacement amounts and matching Engine choice action.",
    );
  }
  return preserveDamage.option.id;
}

function selectedRunnerPlanBoundProgramTrashOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "runner_program_trash_before_install",
  );
  const sourceCardInstanceId = sourceBinding?.sourceCardId;
  const originStateVersion = sourceBinding?.stateVersion;
  const choiceContinuation = choice.continuation;
  const origin = portfolio?.selectedActionOrigin;
  const bound =
    origin?.immediateChoicePolicy ===
    "resolve_runner_program_trash_before_install";
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === origin?.executorInstanceId,
  );
  const root = portfolio?.instances.find(
    (instance) => instance.instanceId === origin?.rootPlanInstanceId,
  );
  const selectedCards = bound ? origin.selectedCards : undefined;
  const installedRig = input.playerView.own.rig ?? [];
  const optionsByCardId = new Map(
    selectableOptions.flatMap((option) =>
      typeof option.value === "string" ? [[option.value, option] as const] : [],
    ),
  );
  const selectedOptionIds =
    selectedCards?.flatMap((card) => {
      const option =
        typeof card.cardInstanceId === "string"
          ? optionsByCardId.get(card.cardInstanceId)
          : undefined;
      return option ? [option.id] : [];
    }) ?? [];
  const requiredMemoryToFree = bound ? origin.requiredMemoryToFree : undefined;
  const memoryFreed =
    selectedCards?.reduce(
      (total, card) =>
        total +
        (typeof card.memoryCost === "number" &&
        Number.isInteger(card.memoryCost)
          ? card.memoryCost
          : 0),
      0,
    ) ?? 0;
  const requirement = action.choiceRequirements?.[0];
  const exactBinding =
    input.side === "runner" &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === choice.minSelections &&
    requirement.maxSelections === choice.maxSelections &&
    requirement.optionIds.length === selectableOptions.length &&
    requirement.optionIds.every((optionId) =>
      selectableOptions.some((option) => option.id === optionId),
    ) &&
    choice.side === "runner" &&
    choice.stateVersion === input.playerView.stateVersion &&
    sourceCardInstanceId !== undefined &&
    originStateVersion === input.playerView.stateVersion &&
    choiceContinuation?.family === "runner_program_trash_before_install" &&
    choiceContinuation.originActionId === origin?.selectedActionId &&
    choiceContinuation.sourceCardInstanceId === sourceCardInstanceId &&
    choiceContinuation.createdAtStateVersion === originStateVersion &&
    portfolio?.side === "runner" &&
    portfolio.stateVersion + 1 === input.playerView.stateVersion &&
    bound &&
    executor !== undefined &&
    root !== undefined &&
    portfolio.rootForegroundInstanceId === origin.rootPlanInstanceId &&
    portfolio.executorInstanceId === origin.executorInstanceId &&
    executor.executionState === "executor" &&
    typeof origin.selectedActionId === "string" &&
    origin.selectedActionId.length > 0 &&
    (/(?:^|\.)runner_program_trash_before_install(?:\.|$)/.test(
      origin.selectedActionId,
    ) ||
      (() => {
        const state = executor.moduleState as {
          kind?: string;
          signal?: RunnerDevelopmentSignal;
        };
        const binding = state.signal?.optionalGripInstallChoice;
        return (
          executor.moduleId === "runner.develop_board_and_hand" &&
          state.kind === "development" &&
          binding?.actionId === origin.selectedActionId &&
          binding.stateVersion === portfolio.stateVersion &&
          binding.targetCardInstanceId === sourceCardInstanceId &&
          binding.selectedOptionIds.length === 1
        );
      })()) &&
    origin.selectedAtStateVersion === portfolio.stateVersion &&
    origin.sourceCardInstanceId === sourceCardInstanceId &&
    typeof requiredMemoryToFree === "number" &&
    Number.isInteger(requiredMemoryToFree) &&
    requiredMemoryToFree > 0 &&
    selectedCards !== undefined &&
    selectedCards.length > 0 &&
    selectedCards.length === selectedOptionIds.length &&
    new Set(selectedOptionIds).size === selectedOptionIds.length &&
    selectedCards.every(
      (card) =>
        typeof card.cardInstanceId === "string" &&
        typeof card.memoryCost === "number" &&
        Number.isInteger(card.memoryCost) &&
        card.memoryCost > 0 &&
        installedRig.some(
          (installed) =>
            installed.instanceId === card.cardInstanceId &&
            isRunnerInstalledProgramCard(installed),
        ),
    ) &&
    memoryFreed >= requiredMemoryToFree;
  if (!exactBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Materialize a program-trash install only from the immediately preceding Runner plan executor and its exact prebound acceptable sacrifice set.",
    );
  }
  return selectedOptionIds;
}

function selectedRunnerCoverageBoundProgramInstallMemoryOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const continuation = parseRunnerProgramInstallMemoryContinuation(
    choice.source,
  );
  if (!continuation)
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Engine memory continuation source is malformed.",
    );
  const {
    targetCardId: targetCardInstanceId,
    automaticFreedMemory,
    originalChoiceSource,
    originalChoiceId,
  } = continuation;
  const delayedSearch =
    continuation.kind === "nonsearch" &&
    isChoiceSourceOf(
      originalChoiceSource,
      "card_implementation.pro018_stack_install_run_cleanup",
    );
  const originalSourceBinding = originalChoiceSource
    ? runnerHiddenSearchProgramInstallSourceBinding(originalChoiceSource)
    : undefined;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.rig_and_coverage" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        phase?: unknown;
        gap?: {
          requesterPlanInstanceId?: unknown;
          requesterNeedId?: unknown;
          directSearchChoiceBindings?: Array<{
            actionId?: unknown;
            sourceCardInstanceId?: unknown;
            sourceDefinitionId?: unknown;
            resolvedSearchChoice?: {
              choiceId?: unknown;
              choiceSource?: unknown;
              stateVersion?: unknown;
            };
            targetCardInstanceId?: unknown;
            targetDefinitionId?: unknown;
            installMemorySacrificeBinding?: {
              targetCardInstanceId?: unknown;
              targetMemoryCost?: unknown;
              requiredMemoryToFree?: unknown;
              selectedCards?: Array<{
                cardInstanceId?: unknown;
                memoryCost?: unknown;
              }>;
            };
          }>;
        };
      }
    | undefined;
  const searchState = hasCoverageSearchBinding(moduleState)
    ? moduleState
    : undefined;
  const bindings = searchState?.gap?.directSearchChoiceBindings?.filter(
    (binding) =>
      binding.actionId === searchState.selectedSearchActionId &&
      (delayedSearch
        ? binding.resolvedSearchChoice?.choiceId === originalChoiceId &&
          binding.resolvedSearchChoice?.choiceSource === originalChoiceSource &&
          binding.resolvedSearchChoice?.stateVersion === portfolio?.stateVersion
        : binding.sourceCardInstanceId ===
            originalSourceBinding?.sourceCardInstanceId &&
          binding.sourceDefinitionId ===
            originalSourceBinding?.sourceDefinitionId) &&
      binding.targetCardInstanceId === targetCardInstanceId &&
      binding.installMemorySacrificeBinding?.targetCardInstanceId ===
        targetCardInstanceId,
  );
  const binding = bindings?.length === 1 ? bindings[0] : undefined;
  const sacrifice = binding?.installMemorySacrificeBinding;
  const selectedCards = sacrifice?.selectedCards;
  const optionsByCardId = new Map(
    selectableOptions.flatMap((option) =>
      typeof option.value === "string" ? [[option.value, option] as const] : [],
    ),
  );
  const selectedOptionIds =
    selectedCards?.flatMap((card) => {
      const option =
        typeof card.cardInstanceId === "string"
          ? optionsByCardId.get(card.cardInstanceId)
          : undefined;
      return option ? [option.id] : [];
    }) ?? [];
  const visibleTarget = targetCardInstanceId
    ? input.playerView.own.heapOrArchives.find(
        (card) =>
          card.known !== false &&
          card.type === "program" &&
          card.instanceId === targetCardInstanceId &&
          card.definitionId === binding?.targetDefinitionId,
      )
    : undefined;
  const targetMemoryCost =
    sacrifice?.targetMemoryCost ?? visibleTarget?.memoryCost;
  const memoryUsed = input.playerView.own.memoryUsed;
  const memoryLimit = input.playerView.own.memoryLimit;
  const requiredMemoryToFree =
    typeof targetMemoryCost === "number" &&
    Number.isInteger(targetMemoryCost) &&
    typeof memoryUsed === "number" &&
    Number.isInteger(memoryUsed) &&
    typeof memoryLimit === "number" &&
    Number.isInteger(memoryLimit) &&
    Number.isInteger(automaticFreedMemory)
      ? Math.max(
          0,
          memoryUsed + targetMemoryCost - memoryLimit - automaticFreedMemory,
        )
      : undefined;
  const memoryFreed =
    selectedCards?.reduce(
      (total, card) =>
        total +
        (typeof card.memoryCost === "number" &&
        Number.isInteger(card.memoryCost)
          ? card.memoryCost
          : 0),
      0,
    ) ?? 0;
  const requirement = action.choiceRequirements?.[0];
  const root = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.rootForegroundInstanceId &&
      instance.portfolioRole === "foreground",
  );
  const exactCoverageExecutorOwnership =
    portfolio?.rootForegroundInstanceId === executor?.instanceId ||
    (root !== undefined &&
      executor?.parentInstanceId === root.instanceId &&
      typeof executor.parentNeedId === "string" &&
      root.openNeedIds.includes(executor.parentNeedId) &&
      moduleState?.gap?.requesterPlanInstanceId === root.instanceId &&
      moduleState.gap.requesterNeedId === executor.parentNeedId);
  const exactBinding =
    (delayedSearch
      ? portfolio?.stateVersion === input.playerView.stateVersion - 1
      : continuation.kind === "hidden_search" &&
        originalSourceBinding !== undefined &&
        originalSourceBinding.selectedAtStateVersion + 1 ===
          input.playerView.stateVersion) &&
    Number.isInteger(automaticFreedMemory) &&
    automaticFreedMemory >= 0 &&
    input.side === "runner" &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === choice.minSelections &&
    requirement.maxSelections === choice.maxSelections &&
    requirement.optionIds.length === selectableOptions.length &&
    requirement.optionIds.every((optionId) =>
      selectableOptions.some((option) => option.id === optionId),
    ) &&
    choice.side === "runner" &&
    choice.stateVersion === input.playerView.stateVersion &&
    portfolio?.side === "runner" &&
    portfolio.executorInstanceId === executor?.instanceId &&
    exactCoverageExecutorOwnership &&
    moduleState?.kind === "coverage" &&
    moduleState.phase === "search_answer" &&
    searchState !== undefined &&
    searchState.selectedSearchStateVersion === portfolio.stateVersion &&
    binding !== undefined &&
    typeof binding.targetDefinitionId === "number" &&
    typeof targetCardInstanceId === "string" &&
    binding.targetCardInstanceId === targetCardInstanceId &&
    sacrifice?.targetCardInstanceId === targetCardInstanceId &&
    typeof targetMemoryCost === "number" &&
    Number.isInteger(targetMemoryCost) &&
    targetMemoryCost > 0 &&
    typeof requiredMemoryToFree === "number" &&
    requiredMemoryToFree > 0 &&
    sacrifice?.requiredMemoryToFree === requiredMemoryToFree &&
    selectedCards !== undefined &&
    selectedCards.length > 0 &&
    selectedCards.length === selectedOptionIds.length &&
    new Set(selectedOptionIds).size === selectedOptionIds.length &&
    selectedCards.every(
      (card) =>
        typeof card.cardInstanceId === "string" &&
        typeof card.memoryCost === "number" &&
        Number.isInteger(card.memoryCost) &&
        card.memoryCost > 0 &&
        (input.playerView.own.rig ?? []).some(
          (installed) =>
            installed.known !== false &&
            installed.type === "program" &&
            installed.instanceId === card.cardInstanceId &&
            installed.memoryCost === card.memoryCost,
        ),
    ) &&
    memoryFreed >= requiredMemoryToFree;
  if (!exactBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve hidden-search program-install memory only from the exact coverage executor, selected search action, visible target and prebound acceptable sacrifice set.",
    );
  }
  return selectedOptionIds;
}

function runnerHiddenSearchProgramInstallSourceBinding(source: string):
  | {
      sourceCardInstanceId: string;
      sourceDefinitionId: number;
      selectedAtStateVersion: number;
    }
  | undefined {
  const directStack = readCompleteChoiceBindings(
    source,
    "p3_38.search_stack_install",
  );
  if (directStack?.installCost === "two_reserved_credits") return undefined;
  const binding =
    directStack ??
    readCompleteChoiceBindings(source, "p3_38.stack_or_trash_program_install");
  if (binding?.sourceCardId === undefined) return undefined;
  return {
    sourceCardInstanceId: binding.sourceCardId,
    sourceDefinitionId: binding.sourceDefinitionId,
    selectedAtStateVersion: binding.stateVersion,
  };
}

function selectedRunnerEventInstallChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const continuation = choice.continuation;
  const requirement = action.choiceRequirements?.[0];
  const choiceOptionIds = choice.options.map((option) => option.id);
  const exactChoiceAndAction =
    continuation?.family === "runner_grip_install_with_temporary_credits" &&
    choice.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    continuation.createdAtStateVersion === input.playerView.stateVersion &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === choiceOptionIds.length &&
    choiceOptionIds.every((optionId) =>
      requirement.optionIds.includes(optionId),
    );
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.develop_board_and_hand" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: {
          phase?: unknown;
          eventInstallChoiceCommitment?: {
            selectedAtStateVersion?: unknown;
            engineContinuationAtStateVersion?: unknown;
          };
          eventInstallChoiceBinding?: Record<string, unknown>;
        };
      }
    | undefined;
  const binding = moduleState?.signal?.eventInstallChoiceBinding;
  const commitment = moduleState?.signal?.eventInstallChoiceCommitment;
  const selectedOptionId = binding?.selectedOptionId;
  const selectedOption = selectableOptions.find(
    (option) => option.id === selectedOptionId,
  );
  const selectedTarget =
    typeof binding?.targetCardInstanceId === "string"
      ? input.playerView.own.gripOrHq.find(
          (card) => card.instanceId === binding.targetCardInstanceId,
        )
      : undefined;
  const exactPlanBinding =
    exactChoiceAndAction &&
    continuation !== undefined &&
    portfolio?.side === "runner" &&
    portfolio.stateVersion === input.playerView.stateVersion &&
    executor !== undefined &&
    moduleState?.kind === "development" &&
    moduleState.signal?.phase === "resolve_event_install_choice" &&
    binding?.choiceId === choice.choiceId &&
    binding.actionId === action.actionId &&
    binding.sourceCardInstanceId === continuation.sourceCardInstanceId &&
    binding.sourceDefinitionId === continuation.sourceCardDefinitionId &&
    binding.sourceCapabilityKey === continuation.sourceCapabilityKey &&
    binding.sourceStateVersion === input.playerView.stateVersion &&
    binding.originSelectedAtStateVersion ===
      commitment?.selectedAtStateVersion &&
    (commitment?.selectedAtStateVersion === input.playerView.stateVersion - 1 ||
      commitment?.engineContinuationAtStateVersion ===
        input.playerView.stateVersion - 1) &&
    typeof selectedOptionId === "string" &&
    selectedOption?.value === binding.targetCardInstanceId &&
    selectedTarget?.known !== false &&
    selectedTarget?.definitionId === binding.targetDefinitionId &&
    (selectedTarget?.type === "program" ||
      selectedTarget?.type === "hardware") &&
    continuation.allowedTypes.includes(selectedTarget.type);
  if (!exactPlanBinding || typeof selectedOptionId !== "string") {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve the event-install payload only from the current runner.develop_board_and_hand executor and its exact canonical source-capability and visible target binding.",
    );
  }
  return [selectedOptionId];
}

function selectedRunnerEventInstallMemoryOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  if (
    portfolio?.instances.some(
      (instance) =>
        instance.instanceId === portfolio.executorInstanceId &&
        instance.moduleId === "runner.rig_and_coverage" &&
        instance.executionState === "executor",
    )
  ) {
    return selectedRunnerCoverageBoundProgramInstallMemoryOptionIds(
      input,
      action,
      choice,
      selectableOptions,
      portfolio,
    );
  }
  const continuation = parseRunnerProgramInstallMemoryContinuation(
    choice.source,
  );
  if (continuation?.kind !== "nonsearch")
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Engine nonsearch memory continuation source is malformed.",
    );
  const {
    targetCardId: targetCardInstanceId,
    automaticFreedMemory,
    originalChoiceId,
    originalChoiceSource,
  } = continuation;
  const installedRigCardIds = new Set(
    (input.playerView.own.rig ?? []).map((card) => card.instanceId),
  );
  const exactOptions =
    selectableOptions.length > 0 &&
    selectableOptions.every(
      (option) =>
        typeof option.value === "string" &&
        option.id === `card_${option.value}` &&
        installedRigCardIds.has(option.value),
    );
  const requirement = action.choiceRequirements?.[0];
  const exactActionBinding =
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === choice.minSelections &&
    requirement.maxSelections === choice.maxSelections &&
    requirement.optionIds.length === selectableOptions.length &&
    requirement.optionIds.every(
      (optionId, index) => optionId === selectableOptions[index]?.id,
    );
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.develop_board_and_hand" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | { kind?: unknown; signal?: RunnerDevelopmentSignal }
    | undefined;
  const signal = moduleState?.signal;
  const commitment = signal?.eventInstallChoiceCommitment;
  const binding = signal?.eventInstallChoiceBinding;
  const delayedBinding = signal?.delayedProgramSearchChoiceBinding;
  const activeBinding = binding ?? delayedBinding;
  const sacrifice =
    commitment?.installMemorySacrificeBinding ??
    delayedBinding?.installMemorySacrificeBinding;
  const boundTargetCardInstanceId =
    commitment?.targetCardInstanceId ?? delayedBinding?.targetCardInstanceId;
  const optionIds = new Set(selectableOptions.map((option) => option.id));
  const selectedOptionIds = sacrifice?.selectedCards.map(
    (card) => `card_${card.cardInstanceId}`,
  );
  const memoryFreed = sacrifice?.selectedCards.reduce(
    (total, card) => total + card.memoryCost,
    0,
  );
  const bindingChecks: Array<readonly [string, boolean]> = [
    ["options_contract", exactOptions],
    ["action_contract", exactActionBinding],
    [
      "portfolio_contract",
      portfolio?.side === "runner" &&
        portfolio.stateVersion === input.playerView.stateVersion - 1,
    ],
    [
      "executor_contract",
      executor !== undefined &&
        moduleState?.kind === "development" &&
        (signal?.phase === "resolve_event_install_choice" ||
          signal?.phase === "resolve_delayed_program_search_choice"),
    ],
    [
      "binding_state_contract",
      activeBinding?.sourceStateVersion === input.playerView.stateVersion - 1,
    ],
    [
      "source_chain_contract",
      activeBinding?.choiceId === originalChoiceId &&
        activeBinding?.choiceSource === originalChoiceSource,
    ],
    [
      "target_chain_contract",
      activeBinding?.targetCardInstanceId === targetCardInstanceId &&
        boundTargetCardInstanceId === targetCardInstanceId &&
        sacrifice?.targetCardInstanceId === targetCardInstanceId,
    ],
    [
      "sacrifice_contract",
      Number.isInteger(sacrifice?.targetMemoryCost) &&
        Number(sacrifice?.targetMemoryCost) > 0 &&
        Number.isInteger(sacrifice?.requiredMemoryToFree) &&
        Number(sacrifice?.requiredMemoryToFree) > automaticFreedMemory,
    ],
    [
      "selection_contract",
      Array.isArray(selectedOptionIds) &&
        selectedOptionIds.length >= choice.minSelections &&
        selectedOptionIds.length <= choice.maxSelections &&
        selectedOptionIds.every((optionId) => optionIds.has(optionId)),
    ],
    [
      "memory_contract",
      typeof memoryFreed === "number" &&
        sacrifice !== undefined &&
        memoryFreed >= sacrifice.requiredMemoryToFree - automaticFreedMemory,
    ],
  ];
  const failedBindings = bindingChecks
    .filter(([, matches]) => !matches)
    .map(([name]) => name);
  if (failedBindings.length > 0 || !selectedOptionIds) {
    throw unresolvedChoiceFailure(
      input,
      action,
      `Resolve event-install memory pressure only from the current development executor and its exact prebound target and program-sacrifice set. Failed bindings: ${failedBindings.join(",") || "selection_missing"}.`,
    );
  }
  return selectedOptionIds;
}

function selectedRunnerDelayedProgramSearchChoiceOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
  dependencies?: SelectedChoicesForDecisionDependencies,
): string[] {
  const coverageBinding = runnerCoverageSearchChoiceBinding(
    input,
    choice,
    currentPortfolio,
  );
  if (coverageBinding) {
    const selectedOptionIds = dependencies
      ? selectedSearchChoiceOptionIds(choice, selectableOptions, {
          features: dependencies.extractAiFeatures(input),
          rolesForCardId: dependencies.rolesForCardId,
          effectsForCardId: dependencies.effectsForCardId,
          requiredCoverage: coverageBinding.requiredCoverage,
          ...(coverageBinding.targetCardInstanceId
            ? {
                preferredCardInstanceId: coverageBinding.targetCardInstanceId,
              }
            : {}),
          ...(coverageBinding.targetDefinitionId
            ? {
                preferredCardDefinitionId: coverageBinding.targetDefinitionId,
              }
            : {}),
        })
      : undefined;
    const selectedOption =
      selectedOptionIds?.length === 1
        ? selectableOptions.find(
            (candidate) => candidate.id === selectedOptionIds[0],
          )
        : undefined;
    const requirement = action.choiceRequirements?.[0];
    const exactCoverageBinding =
      selectedOption !== undefined &&
      selectedOption.card?.known !== false &&
      selectedOption.card?.type === "program" &&
      (coverageBinding.targetCardInstanceId === undefined ||
        selectedOption.card.instanceId ===
          coverageBinding.targetCardInstanceId) &&
      (coverageBinding.targetDefinitionId === undefined ||
        selectedOption.card.definitionId ===
          coverageBinding.targetDefinitionId) &&
      choice.side === "runner" &&
      choice.kind === "select_cards" &&
      choice.visibility === "hidden_info_barrier" &&
      choice.stateVersion === input.playerView.stateVersion &&
      choice.minSelections === 1 &&
      choice.maxSelections === 1 &&
      action.side === "runner" &&
      action.type === "resolve_choice" &&
      action.source === "game_rule" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      action.choiceRequirements?.length === 1 &&
      requirement?.choiceId === choice.choiceId &&
      requirement.minSelections === 1 &&
      requirement.maxSelections === 1 &&
      requirement.optionIds.length === choice.options.length &&
      choice.options.every((candidate) =>
        requirement.optionIds.includes(candidate.id),
      );
    if (!exactCoverageBinding || !selectedOptionIds) {
      throw unresolvedChoiceFailure(
        input,
        action,
        "Resolve the delayed program-search target only from the current resident Runner coverage executor and its exact source and capability target binding.",
      );
    }
    return selectedOptionIds;
  }
  const portfolio = currentPortfolio;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.develop_board_and_hand" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | { kind?: unknown; signal?: RunnerDevelopmentSignal }
    | undefined;
  const signal = moduleState?.signal;
  const binding = signal?.delayedProgramSearchChoiceBinding;
  const option = selectableOptions.find(
    (candidate) => candidate.id === binding?.selectedOptionId,
  );
  const requirement = action.choiceRequirements?.[0];
  const exactBinding =
    portfolio?.side === "runner" &&
    portfolio.stateVersion === input.playerView.stateVersion &&
    executor !== undefined &&
    moduleState?.kind === "development" &&
    signal?.phase === "resolve_delayed_program_search_choice" &&
    binding?.choiceId === choice.choiceId &&
    binding.choiceSource === choice.source &&
    binding.actionId === action.actionId &&
    binding.sourceStateVersion === input.playerView.stateVersion &&
    binding.sourceCardInstanceId === choice.sourceCardInstanceId &&
    binding.sourceDefinitionId === choice.sourceCardDefinitionId &&
    choice.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === choice.options.length &&
    choice.options.every((candidate) =>
      requirement.optionIds.includes(candidate.id),
    ) &&
    option?.value === binding.targetCardInstanceId &&
    option.card?.instanceId === binding.targetCardInstanceId &&
    option.card.definitionId === binding.targetDefinitionId &&
    option.card.type === "program";
  if (!exactBinding || !binding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Resolve the delayed program-search target only from the current resident Runner development executor and its exact prebound visible target.",
    );
  }
  return [binding.selectedOptionId];
}

function selectedRunnerInstalledCardLiquidationOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "runner.installed_resource_trash_for_credits",
  );
  const sourceResourceInstanceId = sourceBinding?.sourceCardId;
  const gainCredits = sourceBinding?.creditGain;
  const sourceStateVersion = sourceBinding?.stateVersion;
  const sourceResource = (input.playerView.own.rig ?? []).find(
    (card) =>
      card.instanceId === sourceResourceInstanceId &&
      card.known &&
      card.type === "resource" &&
      typeof card.definitionId === "number",
  );
  const requirement = action.choiceRequirements?.[0];
  const choiceOptionIds = choice.options.map((option) => option.id);
  const exactChoiceAndAction =
    sourceResourceInstanceId !== undefined &&
    sourceStateVersion === input.playerView.stateVersion &&
    sourceResource?.definitionId !== undefined &&
    choice.side === "runner" &&
    choice.kind === "select_option" &&
    choice.visibility === "public" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    action.side === "runner" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === choiceOptionIds.length &&
    choiceOptionIds.every((optionId) =>
      requirement.optionIds.includes(optionId),
    );
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.economy" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: {
          conversionId?: unknown;
          sourceResourceInstanceId?: unknown;
          sourceResourceDefinitionId?: unknown;
          actionId?: unknown;
          choiceId?: unknown;
          sourceStateVersion?: unknown;
          selectedOptionId?: unknown;
          selectedCardInstanceId?: unknown;
          disposition?: unknown;
          quote?: {
            gainCredits?: unknown;
            retainedCardValue?: unknown;
            netLiquidationValue?: unknown;
            expendability?: unknown;
          };
        };
      }
    | undefined;
  const signal = moduleState?.signal;
  const selectedOption = selectableOptions.find(
    (option) => option.id === signal?.selectedOptionId,
  );
  const selectsCard = typeof signal?.selectedCardInstanceId === "string";
  const exactPlanBinding =
    exactChoiceAndAction &&
    gainCredits !== undefined &&
    portfolio?.side === "runner" &&
    portfolio.stateVersion === input.playerView.stateVersion &&
    executor !== undefined &&
    moduleState?.kind === "installed_card_liquidation_choice" &&
    signal?.conversionId === `installed-card-liquidation:${choice.choiceId}` &&
    signal.sourceResourceInstanceId === sourceResourceInstanceId &&
    signal.sourceResourceDefinitionId === sourceResource?.definitionId &&
    signal.actionId === action.actionId &&
    signal.choiceId === choice.choiceId &&
    signal.sourceStateVersion === input.playerView.stateVersion &&
    typeof signal.selectedOptionId === "string" &&
    selectedOption !== undefined &&
    signal.quote?.gainCredits === gainCredits &&
    typeof signal.quote.retainedCardValue === "number" &&
    typeof signal.quote.netLiquidationValue === "number" &&
    (selectsCard
      ? signal.disposition === "liquidate_proven_expendable" &&
        signal.quote.expendability === "proven_redundant" &&
        signal.quote.netLiquidationValue > 0 &&
        selectedOption.value === signal.selectedCardInstanceId
      : signal.selectedOptionId === "pass" &&
        ((signal.disposition === "decline_nonpositive_conversion" &&
          signal.quote.netLiquidationValue <= 0) ||
          (signal.disposition === "decline_unproven_expendability" &&
            signal.quote.expendability === "unproven")) &&
        selectedOption.value === undefined);
  if (!exactPlanBinding) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Materialize an optional installed-card liquidation only from the current runner.economy executor and its exact target-value plus expendability quote.",
    );
  }
  return [signal.selectedOptionId as string];
}

function selectedRunnerOptionalChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  resolution: RunnerOptionalChoiceResolution | undefined,
  selectableOptions: PendingChoiceOptions,
): string {
  if (!resolution) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Invoke the Runner optional-choice resolver only for its exact registered source, kind, and selection cardinality.",
    );
  }
  if (resolution.kind === "select") return resolution.optionId;
  const passOptionId = selectableOptions.find(
    (option) => option.id === "pass",
  )?.id;
  if (!passOptionId) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Expose the exact pass option required by the Runner resolver's intentional pass decision.",
    );
  }
  return passOptionId;
}

function validatedChoiceSelection(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  selectedOptionIds: readonly string[],
  resolverId: string,
): NonNullable<AiDecision["selectedChoices"]> {
  const selectableIds = new Set(selectableOptions.map((option) => option.id));
  const uniqueIds = new Set(selectedOptionIds);
  const selectionIsValid =
    Number.isSafeInteger(choice.minSelections) &&
    Number.isSafeInteger(choice.maxSelections) &&
    choice.minSelections >= 0 &&
    choice.maxSelections >= choice.minSelections &&
    selectedOptionIds.length >= choice.minSelections &&
    selectedOptionIds.length <= choice.maxSelections &&
    uniqueIds.size === selectedOptionIds.length &&
    selectedOptionIds.every((optionId) => selectableIds.has(optionId));
  if (!selectionIsValid) {
    throw unresolvedChoiceFailure(
      input,
      action,
      `Make the registered ${resolverId} resolver return a unique selectable payload within the Engine min/max contract.`,
    );
  }
  return {
    choiceId: choice.choiceId,
    selectedOptionIds: [...selectedOptionIds],
  };
}

function runnerStrategicSearchTarget(
  input: AiDecisionInput,
): "hq" | "rd" | undefined {
  if (input.side !== "runner") return undefined;
  const enriched = input as AiDecisionInput & {
    ownStrategicIntentState?: StrategicIntentState;
    ownDeckSnapshot?: { deckSnapshotId?: string };
  };
  const target =
    enriched.ownStrategicIntentState?.targetVector ??
    getStrategicIntentMemorySnapshot(
      input,
      enriched.ownDeckSnapshot?.deckSnapshotId,
    )?.state.targetVector;
  return target?.kind === "central" &&
    (target.targetId === "hq" || target.targetId === "rd")
    ? target.targetId
    : undefined;
}

function runnerCoverageSearchChoiceBinding(
  input: AiDecisionInput,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
):
  | {
      planInstanceId: string;
      actionId: string;
      requiredCoverage: RequiredCapabilityKind;
      serverId?: string;
      targetCardInstanceId?: string;
      targetDefinitionId?: number;
      optionalExactTargetOnly: boolean;
    }
  | undefined {
  if (input.side !== "runner") return undefined;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.rig_and_coverage",
  );
  if (!executor) return undefined;
  const moduleState = executor.moduleState as
    | {
        kind?: unknown;
        phase?: unknown;
        gap?: {
          requiredRole?: unknown;
          targetServerId?: unknown;
          directSearchChoiceBindings?: Array<{
            actionId?: unknown;
            sourceCardInstanceId?: unknown;
            sourceDefinitionId?: unknown;
            targetCardInstanceId?: unknown;
            targetDefinitionId?: unknown;
          }>;
        };
      }
    | undefined;
  if (
    moduleState?.kind !== "coverage" ||
    moduleState.phase !== "search_answer" ||
    !hasCoverageSearchBinding(moduleState) ||
    moduleState.selectedSearchStateVersion !== portfolio?.stateVersion ||
    moduleState.selectedSearchStateVersion > input.playerView.stateVersion ||
    typeof moduleState.gap?.requiredRole !== "string"
  ) {
    throw coverageSearchChoiceBindingFailure(
      input,
      executor.instanceId,
      "The resident coverage executor lacks the exact selected search action and state-version binding.",
    );
  }
  const bindings =
    moduleState.gap.directSearchChoiceBindings?.filter(
      (candidate) =>
        candidate.actionId === moduleState.selectedSearchActionId &&
        typeof candidate.sourceCardInstanceId === "string" &&
        typeof candidate.sourceDefinitionId === "number" &&
        choice.sourceCardInstanceId === candidate.sourceCardInstanceId &&
        choice.sourceCardDefinitionId === candidate.sourceDefinitionId,
    ) ?? [];
  if (bindings.length !== 1) {
    throw coverageSearchChoiceBindingFailure(
      input,
      executor.instanceId,
      "The current structured search-choice source does not match exactly one binding for the selected coverage-search LegalAction.",
    );
  }
  const binding = bindings[0];
  if (
    !binding ||
    typeof binding.actionId !== "string" ||
    !isCardDefinitionId(binding.sourceDefinitionId)
  ) {
    throw coverageSearchChoiceBindingFailure(
      input,
      executor.instanceId,
      "The exact coverage-search binding is incomplete.",
    );
  }
  const partialProfile = runnerPartialProgramSearchProfile(
    input,
    binding.sourceDefinitionId,
  );
  if (
    partialProfile &&
    (input.playerView.stateVersion !== portfolio!.stateVersion + 1 ||
      choice.stateVersion !== input.playerView.stateVersion ||
      choice.kind !== "select_cards" ||
      choice.minSelections !== 0 ||
      !Number.isSafeInteger(choice.maxSelections) ||
      choice.maxSelections < 0 ||
      choice.maxSelections > partialProfile.lookCount! ||
      choice.cardSearchPresentation?.sourceZone !== "stack" ||
      choice.cardSearchPresentation.destination !== "grip" ||
      choice.cardSearchPresentation.selectableFilter !== "program")
  ) {
    throw coverageSearchChoiceBindingFailure(
      input,
      executor.instanceId,
      "The bounded search continuation must preserve its exact source, next state version, optional selection bounds and Stack-to-Grip presentation.",
    );
  }
  return {
    planInstanceId: executor.instanceId,
    actionId: binding.actionId,
    optionalExactTargetOnly: partialProfile !== undefined,
    requiredCoverage: moduleState.gap.requiredRole as RequiredCapabilityKind,
    ...(typeof moduleState.gap.targetServerId === "string"
      ? { serverId: moduleState.gap.targetServerId }
      : {}),
    ...(typeof binding.targetCardInstanceId === "string"
      ? { targetCardInstanceId: binding.targetCardInstanceId }
      : {}),
    ...(typeof binding.targetDefinitionId === "number"
      ? { targetDefinitionId: binding.targetDefinitionId }
      : {}),
  };
}

function coverageSearchChoiceBindingFailure(
  input: AiDecisionInput,
  planInstanceId: string,
  removalCondition: string,
): PlanResolutionFailure {
  return new PlanResolutionFailure("invalid_support_graph", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    owner: "support_graph",
    planInstanceId,
    removalCondition,
  });
}

function selectedCreditLossSpendOptionId(
  input: AiDecisionInput,
  selectableOptions: PendingChoiceOptions,
): string | undefined {
  const ownCredits = Math.max(0, input.playerView.own.credits);
  const opponentCredits = Math.max(0, input.playerView.opponent.credits);
  const strategicReserve = Math.min(3, Math.floor(ownCredits / 2));
  const maximumUsefulSpend = Math.min(
    opponentCredits,
    Math.max(0, ownCredits - strategicReserve),
  );
  return selectableOptions
    .map((option) => ({ option, amount: choiceNumericValue(option) }))
    .filter(
      (
        entry,
      ): entry is { option: PendingChoiceOptions[number]; amount: number } =>
        entry.amount !== undefined && entry.amount <= maximumUsefulSpend,
    )
    .sort(
      (left, right) =>
        right.amount - left.amount ||
        left.option.id.localeCompare(right.option.id),
    )[0]?.option.id;
}

function choiceNumericValue(
  option: PendingChoiceOptions[number],
): number | undefined {
  const value =
    typeof option.value === "number"
      ? option.value
      : typeof option.value === "string"
        ? Number.parseInt(option.value, 10)
        : Number.parseInt(option.id.replace(/^pay_/, ""), 10);
  return Number.isInteger(value) && value >= 0 ? value : undefined;
}

function isHqToNewRemoteOptionalRezChoice(choice: PendingChoice): boolean {
  return isChoiceSourceOf(
    choice.source,
    "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez",
  );
}

function selectedAffordableOptionalRezOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
): string[] | undefined {
  const quotedOptions = selectableOptions.map((option) => ({
    option,
    quote: option.hqInstallRezOptionQuote,
  }));
  if (
    quotedOptions.some(
      ({ option, quote }) =>
        !isExactOptionalRezChoiceQuoteBinding(input, choice, option, quote),
    )
  )
    return undefined;

  const selected: string[] = [];
  for (const { option, quote } of quotedOptions) {
    if (!quote) return undefined;
    if (
      !quote.complete ||
      !quote.affordable ||
      !quote.mandatoryContinuationComplete ||
      !quote.rezAndMandatoryContinuationExecutable
    )
      continue;
    selected.push(option.id);
    if (selected.length >= choice.maxSelections) break;
  }
  return selected.length >= choice.minSelections ? selected : [];
}

function isExactOptionalRezChoiceQuoteBinding(
  input: AiDecisionInput,
  choice: PendingChoice,
  option: PendingChoiceOptions[number],
  quote: CorpOptionalRezChoiceQuote | undefined,
): quote is CorpOptionalRezChoiceQuote {
  const sourceAgenda = quote
    ? input.playerView.own.scoreArea.find(
        (card) => card.instanceId === quote.sourceAgendaId,
      )
    : undefined;
  const boundServer = quote
    ? input.playerView.servers.find(
        (server) => server.id === quote.targetServerId,
      )
    : undefined;
  const boundServerCard =
    quote?.installedZone === "serverIce"
      ? boundServer?.ice.find((card) => card.instanceId === quote.cardId)
      : quote?.installedZone === "serverRoot"
        ? visibleInstalledRoot(boundServer).find(
            (card) => card.instanceId === quote.cardId,
          )
        : undefined;
  if (
    input.side !== "corp" ||
    choice.side !== "corp" ||
    !quote ||
    quote.schemaVersion !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_SCHEMA_VERSION ||
    quote.kind !== CORP_OPTIONAL_REZ_CHOICE_QUOTE_KIND ||
    quote.context !== "hq_to_new_remote_optional_rez" ||
    quote.choiceId !== choice.choiceId ||
    quote.optionId !== option.id ||
    quote.stateVersion !== choice.stateVersion ||
    quote.stateVersion !== input.playerView.stateVersion ||
    !nonEmptyString(quote.sourceAgendaId) ||
    !nonEmptyString(quote.cardId) ||
    !isCardDefinitionId(quote.cardDefinitionId) ||
    option.value !== quote.cardId ||
    option.card?.known !== true ||
    option.card.instanceId !== quote.cardId ||
    option.card.definitionId !== quote.cardDefinitionId ||
    option.card.rezzed !== false ||
    sourceAgenda?.known !== true ||
    sourceAgenda.type !== "agenda" ||
    !nonEmptyString(quote.targetServerId) ||
    !/^r[1-9][0-9]*$/.test(quote.targetServerId) ||
    !boundServer ||
    boundServerCard?.known !== true ||
    boundServerCard.definitionId !== quote.cardDefinitionId ||
    boundServerCard.rezzed !== false ||
    (quote.installedZone !== "serverIce" &&
      quote.installedZone !== "serverRoot") ||
    !nonNegativeSafeInteger(quote.sequencePosition) ||
    quote.sequencePosition < 1
  )
    return false;
  if (!quote.complete) {
    const value = quote as unknown as Record<string, unknown>;
    return !OPTIONAL_REZ_COMPLETE_QUOTE_FIELDS.some((field) => field in value);
  }
  return (
    ((quote.cardType === "ice" && quote.installedZone === "serverIce") ||
      ((quote.cardType === "asset" || quote.cardType === "upgrade") &&
        quote.installedZone === "serverRoot")) &&
    quote.cardType === option.card.type &&
    nonNegativeSafeInteger(quote.baseCredits) &&
    nonNegativeSafeInteger(quote.finalCredits) &&
    nonNegativeSafeInteger(quote.mandatoryAdditionalCosts.agendaPoints) &&
    validOptionalCardDefinitionIds(quote.reductionSourceDefinitionIds) &&
    validOptionalCardDefinitionIds(quote.increaseSourceDefinitionIds) &&
    modifierDefinitionIdListsAreDisjoint(
      quote.reductionSourceDefinitionIds,
      quote.increaseSourceDefinitionIds,
    ) &&
    nonNegativeSafeInteger(quote.temporaryCreditsAvailable) &&
    nonNegativeSafeInteger(quote.temporaryCreditsApplied) &&
    nonNegativeSafeInteger(quote.regularCreditsAvailable) &&
    nonNegativeSafeInteger(quote.regularCreditsRequired) &&
    quote.temporaryCreditsApplied ===
      Math.min(quote.temporaryCreditsAvailable, quote.finalCredits) &&
    quote.regularCreditsRequired ===
      quote.finalCredits - quote.temporaryCreditsApplied &&
    quote.regularCreditsAvailable === input.playerView.own.credits &&
    quote.creditPayable ===
      quote.regularCreditsAvailable >= quote.regularCreditsRequired &&
    quote.additionalCostsPayable ===
      input.playerView.own.agendaPoints >=
        quote.mandatoryAdditionalCosts.agendaPoints &&
    quote.affordable ===
      (quote.creditPayable && quote.additionalCostsPayable) &&
    typeof quote.mandatoryContinuationComplete === "boolean" &&
    typeof quote.rezAndMandatoryContinuationExecutable === "boolean" &&
    (!quote.rezAndMandatoryContinuationExecutable ||
      quote.mandatoryContinuationComplete)
  );
}

function modifierDefinitionIdListsAreDisjoint(
  reductionIds: readonly CardDefinitionId[] | undefined,
  increaseIds: readonly CardDefinitionId[] | undefined,
): boolean {
  if (!reductionIds || !increaseIds) return true;
  const reductions = new Set(reductionIds);
  return increaseIds.every((id) => !reductions.has(id));
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function nonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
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

function isHqToNewRemoteInstallRezChoice(choice: PendingChoice): boolean {
  return (
    isChoiceSourceOf(
      choice.source,
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez",
    ) ||
    isChoiceSourceOf(
      choice.source,
      "card_implementation.hq_to_new_remote_install_rez",
    )
  );
}

function selectedHqToNewRemoteInstallRezOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
): string[] {
  const handByInstanceId = new Map(
    input.playerView.own.gripOrHq.map((card) => [card.instanceId, card]),
  );
  const iceOptions: PendingChoiceOptions = [];
  const upgradeOptions: PendingChoiceOptions = [];
  const assetOptions: PendingChoiceOptions = [];
  for (const option of selectableOptions) {
    const card = handByInstanceId.get(choiceCardInstanceId(option));
    if (!card) continue;
    if (card.type === "ice") {
      iceOptions.push(option);
      continue;
    }
    if (card.type === "upgrade") {
      upgradeOptions.push(option);
      continue;
    }
    if (card.type === "asset") {
      assetOptions.push(option);
    }
  }
  const rootMain = assetOptions[0];
  const maxSelections = Math.max(0, choice.maxSelections);
  if (maxSelections === 0) return [];
  const selected: PendingChoiceOptions = [];
  const reserveRootSlot = rootMain ? 1 : 0;
  for (const option of iceOptions) {
    if (selected.length >= maxSelections - reserveRootSlot) break;
    selected.push(option);
  }
  if (rootMain && selected.length < maxSelections) selected.push(rootMain);
  for (const option of upgradeOptions) {
    if (selected.length >= maxSelections) break;
    selected.push(option);
  }
  return selected.map((option) => option.id);
}

function choiceCardInstanceId(option: PendingChoiceOptions[number]): string {
  if (typeof option.value === "string" && option.value.length > 0)
    return option.value;
  return option.id.startsWith("card_") ? option.id.slice(5) : option.id;
}

function territorySearchSourceDefinition(id: number) {
  return territoryPlanningCard(id)?.engine.runnerTerritory !== undefined;
}
