import { restrictedInstallPaidOption } from "../../mechanics/restricted-install-paid-window";
import {
  hasResourceSacrificeRemoteRun,
  resourceSacrificeRemoteRunActions,
  resourceSacrificeRemoteRunPreparationActions,
} from "../run/resource-sacrifice-remote-run";
import {
  hasStoredAccessTrashRunAction,
  SPEND_STORED_ACCESS_TRASH_RUN,
  storedAccessTrashAbilities,
  storedAccessTrashRunOptions,
} from "../run/stored-access-trash-run";
import { SPEND_HARDWARE_TRASH_RUN, hasHardwareTrashRestrictedRun, hardwareTrashRunPreparationActions, hardwareTrashRestrictedRunActions } from "../run/hardware-trash-restricted-run";
import { unusedMandatoryRunnerRunSources } from "../../ability-engine/runner-mandatory-run-action";
import { holdsEmptyWindows } from "../window-hold";
import {
  runnerEndRunPairActivationActions,
  runnerEndRunPairContinuationActions,
} from "../run/runner-end-run-pair";
import {
  forcedRunnerDistinctFortProgrammeActions,
  runnerDistinctFortProgrammeActions,
} from "../run/runner-distinct-fort-programme";
import {
  hasStrengthMarkerCentralRun,
  strengthMarkerCentralRunActions,
  strengthMarkerPreparationActions,
} from "../run/strength-marker-central-run";
import { buildOrderedProgramRotationAction } from "./runner-ordered-program-host";
import { buildRunnerDeckHostSwitchActions } from "../install/runner-deck-host-switch";
import { namedIceDerezOffers } from "../play/named-ice-derez-event";
import { runnerCyberPsychosisRemovalActions } from "./runner-cyber-psychosis";
import { murphyCounterRemovalActions } from "../../mechanics/murphy-program-markers";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { runnerHeapTopPlayBinding } from "../play/runner-heap-top-play";
import { lastCorpTurnScoring } from "../../mechanics/recent-corp-agenda-score";
import {
  RESTRICTED_ACTION_GRANT_KEYS,
  currentRestrictedActionGrant,
  restrictedGrantAllowsInstall,
} from "../state/restricted-action-grants";
import { visibleRezzedIceKeywordChoices } from "../run/visible-rezzed-ice-keyword-choice";
import {
  availableRunnerHardwareInstallAction,
  bindRunnerHardwareInstallAction,
} from "../../mechanics/runner-hardware-action-grant";
import { canTrashRdThroughLicense } from "../install/runner-rd-trash-license";
import { runnerAgendaSubtypeLicense } from "../install/runner-agenda-subtype-license";
import { quoteInstalledRunnerCreditAdvances } from "../run/run-start-credit-advance";
import { runnerRunQuotaRemovalActions } from "./runner-run-quota";
import { scoredRunStartTagTollTotal } from "../run/scored-run-start-tag-toll";
import { quoteRunStartHostedCredits } from "../payment/run-scoped-hosted-credits";
import { runnerHardwareSalvageActions } from "./runner-discard-hardware-salvage";
import { runnerCoreDamageRepairActions } from "./runner-core-damage-repair";
import { buildDiscardPriceHqActions } from "./runner-discard-price-hq-inspection";
import { runnerDiscardForRootTrashActions } from "./runner-discard-for-root-trash";
import { quoteRunnerStartCreditRefresh } from "../../mechanics/runner-start-credit-refresh";
import { ripCounterRemovalActions } from "../../mechanics/encounter-icebreaker-counter";
import { buildRunnerSparePartMemoryActions } from "./runner-spare-part-memory-actions";
import { bindOnPlayInstalledCardCostOffers } from "./on-play-installed-card-cost-offers";
import { buildRunnerGripHardwareInstallActions } from "./runner-hardware-install-offers";
import { buildRunnerReserveTradeActions } from "./runner-reserve-trade-actions";
import { isGrantedReserveTradeInstall } from "../install/reserve-trade-state";
import {
  isGrantedGripInstall,
  grantedGripInstallDiscount,
} from "../install/runner-draw-install-state";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";
import {
  buildRunnerProgramSwapActions,
  resumeRunnerProgramSwapActions,
} from "./runner-program-swap-actions";
import { buildRunnerGripProgramInstallActions } from "./runner-program-install-offers";
import { maintenanceRepairActions } from "../access/maintenance-access-protection";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  type CardDefinition,
  type CardDefinitionId,
  type CardInstanceId,
  type CorpServer,
  type CounterType,
  type GameState,
  type LegalAction,
  type MultiServerSuccessSequenceState,
  type Side,
} from "@netgrid/shared";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  deterministicOnPlayResourcePayload,
  isPrintedCostOnPlayAbility,
  onPlayCardImplementationClickCost,
  printedCostOnPlayImplementation,
} from "../../ability-engine/card-implementation-runtime-shared";
import { onPlayTagRemovalSelections } from "../../ability-engine/card-implementation-tag-selection";
import { dataFortServerIds } from "../../ability-engine/effect-runtime-helpers";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { restrictedHostedCredits } from "../run/run-duration-payment";
import { buildRequiredInstallRunActions } from "../run/required-install-run";
import { evaluateRunStartEligibility } from "../run/run-start-eligibility";
import { runnerCanStartRun } from "../run/run-start-lock";
import {
  runnerFortIceTrashActionPayload,
  runnerSuccessfulRunFortIceTrashActionPayload,
} from "./runner-fort-ice-trash-quote";
import { withRunnerPostBreakTrashQuote } from "./runner-post-break-trash-quote";

import type {
  CardRunnerUtilityLongtailImplementation,
  CardUniqueDirectLongtailImplementation,
  MakeRunEffectImplementation,
} from "../../ability-engine/definition-types";
import type { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import type { RunnerEventResolver } from "../play/runner-event-contract";
import type {
  activeRunActionSpendingCapSourceIds,
  availableRunnerRunStartCredits,
  runDurationPaymentHost,
  RunDurationPaymentHost,
} from "../run/run-duration-payment";
import type { definitionFor, mustServer } from "../state/card-server-lookup";
import type { serverChoiceDisplayLabel } from "../view/server-view";
import type { buildLegalAction } from "./action-builders";
import type {
  buildRunnerEndTurnAction,
  buildRunnerGainCreditAction,
  buildRunnerRemoveTagAction,
} from "./runner-basic-actions";
import type {
  buildRunnerDrawCardActions,
  RunnerDrawActionContext,
} from "./runner-draw-actions";
import type { buildRunnerHostedProgramInstallAction } from "./runner-hosted-install-actions";
import type {
  buildRunnerHardwareInstallAction,
  buildRunnerProgramInstallAction,
  buildRunnerResourceInstallAction,
} from "./runner-install-actions";
import type {
  buildRunnerAgendaPointInstallAction,
  buildRunnerSelectedServerInstallAction,
} from "./runner-install-context-actions";
import type { buildRunnerProgramTrashBeforeInstallAction } from "./runner-program-trash-install-actions";
import type {
  buildRunnerDelayedInstallRemoveCounterAction,
  buildRunnerDelayedInstallSetAsideAction,
  buildRunnerValuPakInstallAction,
  buildRunnerValuPakSequenceEndAction,
} from "./runner-special-zone-install-actions";

export type RunnerMainActionGenerationHost = {
  state: GameState;
  actions: {
    buildLegalAction: typeof buildLegalAction;
    buildRunnerEndTurnAction: typeof buildRunnerEndTurnAction;
    buildRunnerGainCreditAction: typeof buildRunnerGainCreditAction;
    buildRunnerRemoveTagAction: typeof buildRunnerRemoveTagAction;
    buildRunnerDrawCardActions: typeof buildRunnerDrawCardActions;
    buildRunnerProgramInstallAction: typeof buildRunnerProgramInstallAction;
    buildRunnerProgramTrashBeforeInstallAction: typeof buildRunnerProgramTrashBeforeInstallAction;
    buildRunnerHostedProgramInstallAction: typeof buildRunnerHostedProgramInstallAction;
    buildRunnerAgendaPointInstallAction: typeof buildRunnerAgendaPointInstallAction;
    buildRunnerHardwareInstallAction: typeof buildRunnerHardwareInstallAction;
    buildRunnerSelectedServerInstallAction: typeof buildRunnerSelectedServerInstallAction;
    buildRunnerResourceInstallAction: typeof buildRunnerResourceInstallAction;
    buildRunnerValuPakInstallAction: typeof buildRunnerValuPakInstallAction;
    buildRunnerValuPakSequenceEndAction: typeof buildRunnerValuPakSequenceEndAction;
    buildRunnerDelayedInstallSetAsideAction: typeof buildRunnerDelayedInstallSetAsideAction;
    buildRunnerDelayedInstallRemoveCounterAction: typeof buildRunnerDelayedInstallRemoveCounterAction;
  };
  cards: {
    definitionFor: typeof definitionFor;
    isUniqueCard: (definition: CardDefinition) => boolean;
    hasInstalledUniqueCardDefinition: (
      state: GameState,
      side: Side,
      definitionId: CardDefinitionId,
    ) => boolean;
  };
  runner: {
    filterActionsForRestrictedExtraActions?: (
      state: GameState,
      side: Side,
      actions: LegalAction[],
    ) => LegalAction[];
    availableRunnerTagRemovalCredits: (state: GameState) => number;
    availableRunnerProgramInstallCredits: (state: GameState) => number;
    runnerCostPenaltySupportCreditCapacity: (state: GameState) => number;
    availableRunnerRunStartCredits: typeof availableRunnerRunStartCredits;
    runnerDrawActionContext: (state: GameState) => RunnerDrawActionContext;
    runnerUtilityLongtailKindForCard: (
      state: GameState,
      cardId: CardInstanceId,
    ) => CardRunnerUtilityLongtailImplementation["kind"] | undefined;
    uniqueDirectLongtailImplementationForCard: (
      state: GameState,
      cardId: CardInstanceId,
    ) => CardUniqueDirectLongtailImplementation | undefined;
  };
  servers: {
    mustServer: typeof mustServer;
    serverChoiceDisplayLabel: typeof serverChoiceDisplayLabel;
  };
  run: {
    activeRunActionSpendingCapSourceIds: typeof activeRunActionSpendingCapSourceIds;
    runDurationPaymentHost: typeof runDurationPaymentHost;
    runStartCreditLossForServer: (
      state: GameState,
      serverId: CorpServer["id"],
    ) => { amount: number; sourceDefinitionIds: CardDefinitionId[] };
    runStartTaxForCorpRootAssets: (state: GameState) => {
      amount: number;
      sourceDefinitionIds: CardDefinitionId[];
    };
  };
  install: {
    returnInstalledProgramToGrip: (
      state: GameState,
      cardId: CardInstanceId,
    ) => void;
    shouldOfferRunnerProgramTrashBeforeInstall: (
      state: GameState,
      definition: CardDefinition,
    ) => boolean;
    canHostProgramOnDaemon: (
      state: GameState,
      hostId: CardInstanceId,
      definition: CardDefinition,
      programsToTrash?: readonly CardInstanceId[],
    ) => boolean;
    cardImplementationAgendaPointInstallCost: (
      definition: CardDefinition,
    ) => number;
    pickRunnerAgendaForAgendaPointCost: (
      state: GameState,
    ) => CardInstanceId | undefined;
    requiresDataFortInstallTarget: (definition: CardDefinition) => boolean;
  };
  memory: {
    runnerMemoryLimit: (state: GameState) => number;
  };
  counters: {
    cardCounter: (
      state: GameState,
      cardId: CardInstanceId,
      counterType: CounterType,
    ) => number;
    runnerTraceCounterEffectDefinitions: () => readonly RunnerTraceCounterEffect[];
    runnerCounterDisplayName: (counterType: CounterType) => string;
  };
  specialZones: {
    valuPakProgramInstallActionsRemaining: (state: GameState) => number;
    runnerInstallableProgramIdsForValuPak: (
      state: GameState,
    ) => CardInstanceId[];
    specialZoneHarnessActions: (state: GameState, side: Side) => LegalAction[];
    delayedInstallPrepareTargetIds: (state: GameState) => CardInstanceId[];
    delayedInstallCounterCost: (definition: CardDefinition) => number;
    delayedInstallPreparedTargetIds: (state: GameState) => CardInstanceId[];
  };
  cardImplementation: {
    cardImplementationForDefinitionId: typeof cardImplementationForDefinitionId;
    pushEndOfRunnerTurnActions: (
      state: GameState,
      actions: LegalAction[],
    ) => void;
    canPlayPrintedCostOnPlayImplementation: (
      state: GameState,
      definition: CardDefinition,
    ) => boolean;
    runnerEventResolver: (
      definition: CardDefinition,
    ) => RunnerEventResolver | undefined;
    printedCostMakeRunEffect: (
      definition: CardDefinition,
    ) => MakeRunEffectImplementation | undefined;
    pushActivatedActions: (
      state: GameState,
      actions: LegalAction[],
      side: Side,
      cardId: CardInstanceId,
      definition: CardDefinition,
      options: { canStartRun: boolean },
    ) => void;
  };
};

function appendRunnerRigAbilities(
  host: RunnerMainActionGenerationHost,
  actions: LegalAction[],
  canStartRun: boolean,
): void {
  const { state } = host;
  const { programs, hardware, resources } = state.runner.rig;
  for (const id of [...programs, ...hardware, ...resources].sort()) {
    host.cardImplementation.pushActivatedActions(
      state, actions, "runner", id, host.cards.definitionFor(state, id), { canStartRun },
    );
  }
}

export function buildRunnerRestrictedInstallPaidActions(
  host: RunnerMainActionGenerationHost,
): LegalAction[] {
  const actions: LegalAction[] = [];
  appendRunnerRigAbilities(host, actions, false);
  return actions.filter(restrictedInstallPaidOption);
}

function runnerEventClickCost(
  host: RunnerMainActionGenerationHost,
  definition: CardDefinition,
): number {
  const implementation =
    host.cardImplementation.cardImplementationForDefinitionId(definition.id);
  const event = implementation?.runnerEventLongtail;
  if (event?.kind === "install_grip_then_central_run")
    return 1 + event.additionalClicks;
  const ability = implementation?.abilities?.find(isPrintedCostOnPlayAbility);
  return ability ? onPlayCardImplementationClickCost(ability) : 1;
}

function runnerEventCapabilityBinding(
  state: GameState,
  definition: CardDefinition,
  sourceCardInstanceId: CardInstanceId,
):
  | {
      abilityRef: NonNullable<LegalAction["abilityRef"]>;
      payload: NonNullable<LegalAction["payload"]>;
    }
  | undefined {
  const implementation = engineCardByDefinitionId(definition.id)?.engine;
  const ability = implementation?.abilities?.find(
    (candidate) => candidate.kind === "on_play",
  );
  const capability =
    ability ??
    implementation?.hiddenReplacementLongtail ??
    (implementation?.runnerEventTargetedEffect?.kind ===
    "temporarily_derez_rezzed_ice_by_title"
      ? implementation.runnerEventTargetedEffect
      : undefined) ??
    (implementation?.runnerEventLongtail?.kind ===
      "draw_then_optional_grip_install" ||
    implementation?.runnerEventLongtail?.kind ===
      "install_grip_then_central_run"
      ? implementation.runnerEventLongtail
      : undefined);
  if (!capability) return undefined;
  const sourceAbilityId = canonicalCapabilityId(
    definition.id,
    capability.capabilityKey,
  );
  return {
    abilityRef: { sourceCardInstanceId, sourceAbilityId },
    payload: {
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityKey: capability.capabilityKey,
      cardImplementationAbilityId: sourceAbilityId,
      ...(ability?.effects?.some(
        (effect: { kind: string }) =>
          effect.kind ===
          "gain_runner_event_agenda_point_if_liberated_agenda_subtype",
      )
        ? {
            runnerConditionalAgendaPointQuoteSchema:
              "runner-conditional-agenda-point-v1",
            runnerConditionalAgendaPointQuoteStateVersion: state.stateVersion,
            runnerConditionalAgendaPointQuoteSourceCardInstanceId:
              sourceCardInstanceId,
            runnerConditionalAgendaPointQuoteSourceCapabilityId:
              sourceAbilityId,
            runnerConditionalAgendaPointQuoteAmount:
              state.runnerTurnFlags?.stoleBlackOpsAgendaThisTurn === true
                ? 1
                : 0,
          }
        : {}),
      ...(ability === undefined
        ? { cardImplementationEffectKind: capability.kind }
        : {}),
    },
  };
}

function appendRunnerTurnEnd(
  host: RunnerMainActionGenerationHost,
  actions: LegalAction[],
): void {
  const { state } = host;
  const optional = runnerEndRunPairActivationActions(state);
  host.cardImplementation.pushEndOfRunnerTurnActions(state, optional);
  if (
    !state.runnerTurnFlags?.runnerEndTurnCommitted &&
    (holdsEmptyWindows(state, "runner") ||
      (state.runner.clicks > 0 && optional.length > 0))
  ) {
    // Give up the remaining actions before choosing any optional departure.
    // Income and automatic effects are due only on the final pass.
    actions.push(
      host.actions.buildLegalAction(
        state,
        "runner",
        "end_turn",
        "Zum Zugende gehen",
        "game_rule",
        [],
        { runnerEndTurnActionsForgone: state.runner.clicks },
      ),
    );
    return;
  }
  const end = host.actions.buildRunnerEndTurnAction(state);
  if (state.runnerTurnFlags?.runnerEndTurnCommitted)
    end.payload = { ...end.payload, runnerEndTurnFinal: true };
  actions.push(...optional, end);
}

export function buildRunnerMainActions(
  host: RunnerMainActionGenerationHost,
): LegalAction[] {
  const state = host.state;
  if (state.pendingRunnerProgramSwap)
    return resumeRunnerProgramSwapActions(host);
  if (
    state.pendingRunnerDrawInstall?.stage === "installing" ||
    state.pendingRunnerReserveTrade?.stage === "installing"
  ) {
    const pending =
      state.pendingRunnerDrawInstall ?? state.pendingRunnerReserveTrade!;
    const trade = state.pendingRunnerReserveTrade;
    const install = pending.installAction;
    if (
      !install ||
      !pending.normalInstallActionId ||
      typeof install.payload?.cardId !== "string"
    )
      throw Error("runner_draw_install_continuation_missing");
    if (trade) isGrantedReserveTradeInstall(state, install);
    else isGrantedGripInstall(state, install);
    const routes = [
      ...buildRunnerGripProgramInstallActions(host, install.payload.cardId, {
        spendAction: false,
        ...(trade ? { from: "program_reserve" as const } : {}),
      }),
      ...buildRunnerGripHardwareInstallActions(
        host,
        install.payload.cardId,
        false,
        trade ? "reserve_trade" : "grip",
        grantedGripInstallDiscount(state, install),
      ),
    ].filter(
      (a) =>
        a.actionId === pending.normalInstallActionId &&
        JSON.stringify(a.costs) === JSON.stringify(install.costs),
    );
    if (routes.length !== 1)
      throw Error("runner_draw_install_continuation_route_changed");
    return routes.map((a) => ({
      ...a,
      actionId: install.actionId,
      payload: {
        ...a.payload,
        ...(trade
          ? { reserveTradeOriginActionId: pending.originActionId }
          : { gripInstallOriginActionId: pending.originActionId }),
      },
    }));
  }
  const action = host.actions.buildLegalAction;
  const buildRunnerGainCreditAction = host.actions.buildRunnerGainCreditAction;
  const buildRunnerRemoveTagAction = host.actions.buildRunnerRemoveTagAction;
  const buildRunnerDrawCardActions = host.actions.buildRunnerDrawCardActions;
  const buildRunnerAgendaPointInstallAction =
    host.actions.buildRunnerAgendaPointInstallAction;
  const buildRunnerSelectedServerInstallAction =
    host.actions.buildRunnerSelectedServerInstallAction;
  const buildRunnerResourceInstallAction =
    host.actions.buildRunnerResourceInstallAction;
  const buildRunnerValuPakInstallAction =
    host.actions.buildRunnerValuPakInstallAction;
  const buildRunnerValuPakSequenceEndAction =
    host.actions.buildRunnerValuPakSequenceEndAction;
  const buildRunnerDelayedInstallSetAsideAction =
    host.actions.buildRunnerDelayedInstallSetAsideAction;
  const buildRunnerDelayedInstallRemoveCounterAction =
    host.actions.buildRunnerDelayedInstallRemoveCounterAction;
  const definitionFor = host.cards.definitionFor;
  const mustServer = host.servers.mustServer;
  const serverChoiceDisplayLabel = host.servers.serverChoiceDisplayLabel;
  const isUniqueCard = host.cards.isUniqueCard;
  const hasInstalledUniqueCardDefinition =
    host.cards.hasInstalledUniqueCardDefinition;
  const cardImplementationForDefinitionId =
    host.cardImplementation.cardImplementationForDefinitionId;
  const filterActionsForRestrictedExtraActions =
    host.runner.filterActionsForRestrictedExtraActions ??
    ((_state: GameState, _side: "runner", candidateActions: LegalAction[]) =>
      candidateActions);
  const availableRunnerTagRemovalCredits =
    host.runner.availableRunnerTagRemovalCredits;
  const cardCounter = host.counters.cardCounter;
  const runnerTraceCounterEffectDefinitions =
    host.counters.runnerTraceCounterEffectDefinitions;
  const runnerCounterDisplayName = host.counters.runnerCounterDisplayName;
  const valuPakProgramInstallActionsRemaining =
    host.specialZones.valuPakProgramInstallActionsRemaining;
  const runnerInstallableProgramIdsForValuPak =
    host.specialZones.runnerInstallableProgramIdsForValuPak;
  const specialZoneHarnessActions = host.specialZones.specialZoneHarnessActions;
  const delayedInstallPrepareTargetIds =
    host.specialZones.delayedInstallPrepareTargetIds;
  const delayedInstallCounterCost = host.specialZones.delayedInstallCounterCost;
  const delayedInstallPreparedTargetIds =
    host.specialZones.delayedInstallPreparedTargetIds;
  const activeRunActionSpendingCapSourceIds =
    host.run.activeRunActionSpendingCapSourceIds;

  const runStartCreditLossForServer = host.run.runStartCreditLossForServer;
  const runStartTaxForCorpRootAssets = host.run.runStartTaxForCorpRootAssets;
  const cardImplementationAgendaPointInstallCost =
    host.install.cardImplementationAgendaPointInstallCost;
  const pickRunnerAgendaForAgendaPointCost =
    host.install.pickRunnerAgendaForAgendaPointCost;
  const requiresDataFortInstallTarget =
    host.install.requiresDataFortInstallTarget;
  const canPlayPrintedCostOnPlayImplementation =
    host.cardImplementation.canPlayPrintedCostOnPlayImplementation;
  const cardImplementationRunnerEventResolver =
    host.cardImplementation.runnerEventResolver;
  const printedCostCardImplementationMakeRunEffect =
    host.cardImplementation.printedCostMakeRunEffect;
  const runnerDrawActionContext = host.runner.runnerDrawActionContext;
  const runnerUtilityLongtailKindForCard =
    host.runner.runnerUtilityLongtailKindForCard;
  const uniqueDirectLongtailImplementationForCard =
    host.runner.uniqueDirectLongtailImplementationForCard;

  const runPair = runnerEndRunPairContinuationActions(state);
  if (runPair) return runPair;
  if (state.runnerTurnFlags?.runnerEndTurnCommitted) {
    const closing: LegalAction[] = [];
    appendRunnerTurnEnd(host, closing);
    return closing;
  }
  const requiredInstallActions = buildRequiredInstallRunActions(state, action);
  if (requiredInstallActions !== undefined) return requiredInstallActions;
  const actions: LegalAction[] = [
    ...maintenanceRepairActions(state),
    ...runnerDiscardForRootTrashActions(state, action),
    ...buildDiscardPriceHqActions(state, action),
    ...runnerCoreDamageRepairActions(state, action),
    ...runnerHardwareSalvageActions(state, action),
  ];
  for (const id of state.specialZones?.setAside ?? []) {
    if (!state.cardInstances[id]?.programReserve) continue;
    actions.push(
      ...buildRunnerGripProgramInstallActions(host, id, {
        spendAction: true,
        from: "program_reserve",
      }),
    );
  }
  for (const id of [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]) {
    const orderedRotation = buildOrderedProgramRotationAction(state, id);
    if (orderedRotation) actions.push(orderedRotation);
    actions.push(...buildRunnerDeckHostSwitchActions(state, id));
    actions.push(...buildRunnerSparePartMemoryActions(state, id));
    actions.push(...buildRunnerReserveTradeActions(state, id));
    if (
      engineCardByDefinitionId(state.cardInstances[id]!.definitionId)?.engine
        .runnerProgramSwap
    )
      actions.push(
        ...buildRunnerProgramSwapActions(host, id, definitionFor(state, id)),
      );
  }
  const runnerRunPayment = host.run.runDurationPaymentHost(state);
  // Credit sources do not change while the options for this state are built.
  let programCredits: number | undefined;
  let costPenaltyCredits: number | undefined;
  let runStartCredits: number | undefined;
  let eventCredits: number | undefined;
  const availableProgramCredits = () =>
    (programCredits ??=
      host.runner.availableRunnerProgramInstallCredits(state));
  const availableCostPenaltyCredits = () =>
    (costPenaltyCredits ??=
      host.runner.runnerCostPenaltySupportCreditCapacity(state));
  const availableRunCredits = () =>
    (runStartCredits ??=
      host.runner.availableRunnerRunStartCredits(runnerRunPayment));
  const availableEventCredits = () =>
    (eventCredits ??=
      state.runner.credits +
      restrictedHostedCredits(state, "play_events") +
      availableCostPenaltyCredits());
  if (state.runnerTurnFlags?.distinctFortRunSequence) {
    const forced = forcedRunnerDistinctFortProgrammeActions(
      state,
      action,
      availableRunCredits(),
    );
    if (forced) return forced;
  }
  actions.push(...runnerDistinctFortProgrammeActions(state, action));
  const flags = state.runnerTurnFlags;
  const canStartRun = runnerCanStartRun(state);
  const hasClicks = state.runner.clicks > 0;
  const mandatoryRunSources = unusedMandatoryRunnerRunSources(state);
  const optionalRunActionSources = activeRunActionSpendingCapSourceIds(
    runnerRunPayment,
  ).filter(
    (sourceCardId) =>
      !flags?.runOnlyActionUsedSourceIdsThisTurn?.includes(sourceCardId),
  );
  const unusedRunOnlyActionSourceIds = [
    ...new Set([...optionalRunActionSources, ...mandatoryRunSources]),
  ];
  const bodyweightExtraRunPending =
    flags?.successfulRunExtraRunPending === true;
  const pendingSequence = nextMultiServerSuccessSequence(flags);
  const nextSequenceServerId = bodyweightExtraRunPending
    ? undefined
    : pendingSequence?.pendingServerIds[0];
  if (pendingSequence && nextSequenceServerId) {
    const forcedRunActions = buildMultiServerSuccessSequenceForcedRunActions(
      host,
      {
        pendingSequence,
        nextSequenceServerId,
        runDurationPaymentHost: runnerRunPayment,
      },
    );
    if (forcedRunActions.length > 0) return forcedRunActions;
    return [
      action(
        state,
        "runner",
        "trigger_ability",
        `${pendingSequence.sourceTitle}: Sequenz scheitert`,
        "game_rule",
        [],
        {
          runnerAbility: "multi_server_success_sequence_failed",
          sourceDefinitionId: pendingSequence.sourceDefinitionId,
          multiServerSuccessSequenceFailed: true,
          actionDebtAdded: 1,
        },
      ),
    ];
  }
  const bonusRunPending =
    flags?.bonusRunPending === true || nextSequenceServerId !== undefined;
  const optionalBonusRunPending =
    flags?.bonusRunPending === true &&
    !bodyweightExtraRunPending &&
    nextSequenceServerId === undefined;
  // Paid abilities stay open after the last basic action. The canonical
  // generator checks each ability's timing and its actual resource costs.
  appendRunnerRigAbilities(host, actions, canStartRun);
  const valuPakRestrictedActionsRemaining =
    valuPakProgramInstallActionsRemaining(state);
  if (
    !valuPakRestrictedActionsRemaining &&
    availableRunnerHardwareInstallAction(state)
  ) {
    for (const id of state.runner.grip)
      actions.push(
        ...buildRunnerGripHardwareInstallActions(host, id, false).map((offer) =>
          bindRunnerHardwareInstallAction(state, offer),
        ),
      );
  }
  if (
    !hasClicks &&
    !valuPakRestrictedActionsRemaining &&
    !bonusRunPending &&
    unusedRunOnlyActionSourceIds.length === 0 &&
    !hasStrengthMarkerCentralRun(state) &&
    !hasResourceSacrificeRemoteRun(state) &&
    !hasStoredAccessTrashRunAction(state) &&
    !hasHardwareTrashRestrictedRun(state)
  ) {
    appendRunnerTurnEnd(host, actions);
    return actions;
  }
  if (valuPakRestrictedActionsRemaining > 0) {
    const programBundle = currentRestrictedActionGrant(
      state,
      "runner",
      RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
    );
    if (!programBundle) throw Error("restricted_action_grant_not_active");
    // Consecutive installations reserve the whole main-action window, even
    // when the profile has temporary credits or ordinary clicks remain.
    for (let i = actions.length - 1; i >= 0; i--)
      if (actions[i]!.costs.some((c) => (c.clicks ?? 0) > 0))
        actions.splice(i, 1);
    for (const id of runnerInstallableProgramIdsForValuPak(state)) {
      const offers = buildRunnerGripProgramInstallActions(host, id, {
        spendAction: true,
        availableProgramCredits:
          availableProgramCredits() +
          (programBundle.temporaryCredits?.amount ?? 0),
        availableCostPenaltyCredits: 0,
      });
      for (const offer of offers)
        if (
          restrictedGrantAllowsInstall(
            programBundle,
            offer,
            definitionFor(state, id).type,
          )
        )
          actions.push(buildRunnerValuPakInstallAction(offer, programBundle));
    }
    actions.push(buildRunnerValuPakSequenceEndAction(state, programBundle));
    return actions;
  }
  if (hasClicks) {
    actions.push(...runnerRunQuotaRemovalActions(state, action));
    actions.push(...runnerCyberPsychosisRemovalActions(state, action));
    actions.push(...murphyCounterRemovalActions(state, action));
    actions.push(
      ...ripCounterRemovalActions(
        state,
        action,
        state.runner.credits + availableCostPenaltyCredits(),
      ),
    );
    actions.push(buildRunnerGainCreditAction(state));
    if (state.runner.stack.length > 0)
      actions.push(
        ...buildRunnerDrawCardActions(state, runnerDrawActionContext(state)),
      );
    if (state.runner.tags > 0 && availableRunnerTagRemovalCredits(state) >= 2) {
      actions.push(buildRunnerRemoveTagAction(state));
    }
    const cryingRemovalCost = runnerTraceCounterEffectDefinitions().find(
      (effect) => effect.counterType === "crying",
    )?.removeCost;
    if (
      cryingRemovalCost !== undefined &&
      cardCounter(state, state.runner.identity, "crying") > 0 &&
      state.runner.credits + availableCostPenaltyCredits() >= cryingRemovalCost
    ) {
      actions.push(
        action(
          state,
          "runner",
          "gain_credit",
          "Crying-Counter entfernen",
          state.runner.identity,
          [{ clicks: 1, credits: cryingRemovalCost }],
          {
            runnerAbility: "remove_crying_counter",
            cardId: state.runner.identity,
            counterType: "crying",
            removeCounterAmount: 1,
            counterRemoveCreditCost: cryingRemovalCost,
            gainCreditsAmount: 0,
          },
        ),
      );
    }
    for (const counterEffect of runnerTraceCounterEffectDefinitions()) {
      if (
        counterEffect.counterType === "crying" ||
        counterEffect.removeCost === undefined
      )
        continue;
      if (
        cardCounter(state, state.runner.identity, counterEffect.counterType) <=
        0
      )
        continue;
      if (
        state.runner.credits + availableCostPenaltyCredits() <
        counterEffect.removeCost
      )
        continue;
      actions.push(
        action(
          state,
          "runner",
          "trigger_ability",
          `${runnerCounterDisplayName(counterEffect.counterType)} entfernen`,
          state.runner.identity,
          [{ clicks: 1, credits: counterEffect.removeCost }],
          {
            cardId: state.runner.identity,
            runnerAbility: "remove_runner_trace_counter",
            sourceDefinitionId: counterEffect.sourceDefinitionId,
            counterType: counterEffect.counterType,
            removeCounterAmount: 1,
            counterRemoveCreditCost: counterEffect.removeCost,
          },
        ),
      );
    }
  }
  for (const sourceCardId of state.runner.rig.programs.slice().sort()) {
    const sourceDefinition = definitionFor(state, sourceCardId);
    const subtypeChange = cardImplementationForDefinitionId(
      sourceDefinition.id,
    )?.icebreakerSubtypeChange;
    if (subtypeChange?.timing === "runner_main_or_encounter") {
      actions.push(...visibleRezzedIceKeywordChoices(state, sourceCardId));
      continue;
    }
    if (!subtypeChange || subtypeChange.timing !== "runner_main") continue;
    const clickCost = subtypeChange.cost.clicks;
    if (clickCost > 0 && !hasClicks) continue;
    const currentSubtype = state.cardInstances[sourceCardId]?.selectedSubtype;
    if (subtypeChange.limit === "once_until_selected" && currentSubtype)
      continue;
    for (const subtype of subtypeChange.choices) {
      if (subtype === currentSubtype) continue;
      if (
        state.runner.credits + availableCostPenaltyCredits() <
        subtypeChange.cost.credits
      )
        continue;
      const costs =
        clickCost > 0 || subtypeChange.cost.credits > 0
          ? [
              {
                clicks: clickCost,
                credits: subtypeChange.cost.credits,
              },
            ]
          : [];
      actions.push(
        action(
          state,
          "runner",
          "trigger_ability",
          `${sourceDefinition.title}: ${icebreakerSubtypeLabel(subtype)} wählen`,
          sourceCardId,
          costs,
          {
            cardId: sourceCardId,
            runnerAbility: "change_icebreaker_subtype",
            selectedSubtype: subtype,
          },
        ),
      );
    }
  }
  for (const id of state.runner.rig.resources)
    if (canTrashRdThroughLicense(state, id))
      actions.push(
        action(
          state,
          "runner",
          "trigger_ability",
          "Oberste F&E-Karte verdeckt trashen",
          id,
          [{ clicks: 1 }],
          { cardId: id, runnerAbility: "license_trash_rd_top" },
        ),
      );
  if (state.runner.clicks >= 2)
    for (const id of state.runner.rig.resources) {
      const instance = state.cardInstances[id];
      if (
        !instance?.faceup ||
        instance.maintenance ||
        instance.controller !== "runner"
      )
        continue;
      const rule = runnerAgendaSubtypeLicense(instance.definitionId);
      if (
        !rule ||
        state.runner.clicks < rule.retargetClicks ||
        state.runner.credits < rule.retargetCredits
      )
        continue;
      for (const subtype of rule.choices)
        actions.push(
          action(
            state,
            "runner",
            "trigger_ability",
            "Agenda-Typ ändern",
            id,
            [{ clicks: rule.retargetClicks, credits: rule.retargetCredits }],
            {
              cardId: id,
              selectedSubtype: subtype,
              licenseAgendaSubtype: subtype,
              runnerAbility: "change_license_agenda_subtype",
            },
          ),
        );
    }
  const heapPlay = hasClicks ? runnerHeapTopPlayBinding(state) : undefined;
  for (const id of [
    ...state.runner.grip,
    ...(heapPlay ? [heapPlay.cardId] : []),
  ]) {
    const fromHeap = id === heapPlay?.cardId;
    const definition = definitionFor(state, id);
    actions.push(
      ...buildRunnerGripProgramInstallActions(host, id, {
        spendAction: true,
        ...(fromHeap ? { from: "heap" as const } : {}),
        availableProgramCredits: availableProgramCredits(),
        availableCostPenaltyCredits: availableCostPenaltyCredits(),
      }),
    );
    actions.push(
      ...buildRunnerGripHardwareInstallActions(
        host,
        id,
        true,
        fromHeap ? "heap_top" : "grip",
      ),
    );
    if (
      hasClicks &&
      definition.type === "resource" &&
      state.runner.credits + availableCostPenaltyCredits() >=
        runnerInstallCreditCost(state, id)
    ) {
      if (!runnerInstallCapabilitiesMet(state, definition)) continue;
      const installAgendaPointCost =
        cardImplementationAgendaPointInstallCost(definition);
      if (installAgendaPointCost > 0) {
        const spentAgendaId = pickRunnerAgendaForAgendaPointCost(state);
        if (!spentAgendaId) continue;
        actions.push(
          buildRunnerAgendaPointInstallAction(state, {
            cardId: id,
            definition,
            installAgendaPointCost,
            spentAgendaCardId: spentAgendaId,
            targetRequirementId: "resourceCard",
            sourceZone: fromHeap ? "runner.heap" : "runner.grip",
          }),
        );
        continue;
      }
      if (requiresDataFortInstallTarget(definition)) {
        for (const server of state.corp.servers) {
          const serverLabel = serverChoiceDisplayLabel(state, server.id);
          actions.push(
            buildRunnerSelectedServerInstallAction(state, {
              cardId: id,
              definition,
              selectedServerId: server.id,
              selectedServerLabel: serverLabel,
            }),
          );
        }
        continue;
      }
      const typeLicense = runnerAgendaSubtypeLicense(definition.id);
      if (typeLicense)
        for (const subtype of typeLicense.choices) {
          actions.push(
            buildRunnerResourceInstallAction(state, id, definition, subtype),
          );
        }
      else
        actions.push(buildRunnerResourceInstallAction(state, id, definition));
    }
    const eventPlayCost =
      definition.type === "event"
        ? fixedPlayCostCredits(definition)
        : undefined;
    if (
      hasClicks &&
      definition.type === "event" &&
      eventPlayCost !== undefined &&
      availableEventCredits() >= eventPlayCost
    ) {
      const canPlayCardImplementation = canPlayPrintedCostOnPlayImplementation(
        state,
        definition,
      );
      const refreshStealth =
        canPlayCardImplementation &&
        printedCostOnPlayImplementation(definition)?.effects.some(
          (effect) =>
            effect.kind === "refresh_runner_stealth_credits_as_turn_start",
        );
      const hardwareBundle = canPlayCardImplementation
        ? printedCostOnPlayImplementation(definition)?.effects.find(
            (effect) => effect.kind === "start_runner_hardware_install_bundle",
          )
        : undefined;
      const lastScorePayout = canPlayCardImplementation
        ? printedCostOnPlayImplementation(definition)?.effects.find(
            (effect) =>
              effect.kind === "gain_runner_credits_per_last_corp_score",
          )
        : undefined;
      const deterministicResourcePayload = {
        ...(lastScorePayout
          ? {
              effectKind: "gain_credits",
              gainCreditsAmount:
                lastCorpTurnScoring(state).points *
                lastScorePayout.amountPerAgendaPoint,
            }
          : {}),
        ...(hardwareBundle
          ? {
              runnerHardwareBundleQuoteJson: JSON.stringify({
                limit: hardwareBundle.limit,
                rows: state.runner.grip.flatMap((cardId) =>
                  [0, hardwareBundle.singleInstallDiscount].flatMap(
                    (discount) =>
                      buildRunnerGripHardwareInstallActions(
                        host,
                        cardId,
                        false,
                        "grip",
                        discount,
                      ).map((a) => ({
                        cardId,
                        discount: discount > 0,
                        cost: a.costs.reduce(
                          (sum, c) => sum + (c.credits ?? 0),
                          0,
                        ),
                      })),
                  ),
                ),
              }),
            }
          : {}),
        ...(refreshStealth
          ? {
              runnerStealthRefreshQuoteJson: JSON.stringify(
                quoteRunnerStartCreditRefresh(state, true)
                  .filter((entry) => entry.before !== entry.after)
                  .map(({ cardId, counterType, before, after }) => ({
                    cardId,
                    counterType,
                    before,
                    after,
                  })),
              ),
            }
          : {}),
        ...deterministicOnPlayResourcePayload(definition, "runner", state),
        ...(canPlayCardImplementation
          ? runnerFortIceTrashActionPayload(state, definition)
          : {}),
      };
      const eventCapabilityBinding = runnerEventCapabilityBinding(
        state,
        definition,
        id,
      );
      const eventAbilityMetadata = eventCapabilityBinding
        ? { abilityRef: eventCapabilityBinding.abilityRef }
        : {};
      const playEventClickCost = runnerEventClickCost(host, definition);
      const onPlaySourceDisposition = canPlayCardImplementation
        ? printedCostOnPlayImplementation(definition)?.sourceDisposition
        : undefined;
      if (state.runner.clicks < playEventClickCost) continue;
      const targetedEvent = cardImplementationForDefinitionId(
        definition.id,
      )?.runnerEventTargetedEffect;
      if (targetedEvent?.kind === "temporarily_derez_rezzed_ice_by_title") {
        for (const offer of namedIceDerezOffers(
          state,
          availableEventCredits() - eventPlayCost,
        )) {
          actions.push(
            action(
              state,
              "runner",
              "play_event",
              "Gleichnamige ICE derezzen",
              id,
              [
                { clicks: 1, credits: eventPlayCost },
                { credits: offer.rezCost },
              ],
              {
                cardId: id,
                targetCardId: offer.target,
                targetCardDefinitionId: offer.definitionId,
                targetServerId: offer.targetServerId,
                targetIcePosition: offer.targetIcePosition,
                namedIceDerezAdditionalCredits: offer.rezCost,
                namedIceDerezMatchingCount: offer.copies.length,
                ...eventCapabilityBinding?.payload,
              },
              eventAbilityMetadata,
            ),
          );
        }
        continue;
      }
      if (
        targetedEvent?.kind ===
          "return_installed_program_then_install_grip_program" ||
        targetedEvent?.kind === "return_and_reinstall_same_program"
      ) {
        actions.push(...buildRunnerProgramSwapActions(host, id, definition));
        continue;
      }
      if (
        targetedEvent?.kind === "add_strength_counter_to_installed_icebreaker"
      ) {
        for (const targetCardId of installedRunnerIcebreakerIds(state)) {
          if (
            targetedEvent.requireEmpty &&
            (!state.cardInstances[targetCardId]?.faceup ||
              cardCounter(state, targetCardId, targetedEvent.counterType) > 0)
          )
            continue;

          const targetDefinition = definitionFor(state, targetCardId);
          actions.push(
            action(
              state,
              "runner",
              "play_event",
              `${definition.title}: ${targetDefinition.title} verstärken`,
              id,
              [{ clicks: 1, credits: eventPlayCost }],
              {
                cardId: id,
                targetCardId,
                ...(targetedEvent.counterType === "hack"
                  ? {
                      runnerHackStrengthCounterPlacement: targetedEvent.amount,
                      targetCardDefinitionId: targetDefinition.id,
                      targetRunnerIcebreakerPosition:
                        state.runner.rig.programs.indexOf(targetCardId) + 1,
                    }
                  : {}),
                ...deterministicResourcePayload,
                ...eventCapabilityBinding?.payload,
              },
              eventAbilityMetadata,
            ),
          );
        }
        continue;
      }
      const resolver = cardImplementationRunnerEventResolver(definition);
      if (!resolver && !canPlayCardImplementation) continue;
      const resolverActionPayload = resolver?.actionPayload?.({
        state,
        cardId: id,
        definition,
      });
      const makeRunEffect = canPlayCardImplementation
        ? printedCostCardImplementationMakeRunEffect(definition)
        : undefined;
      if (!canStartRun && (resolver?.startsRun === true || makeRunEffect))
        continue;
      const startsMultiFortSequence =
        canPlayCardImplementation &&
        printedCostOnPlayImplementation(definition)?.effects.some(
          (effect) => effect.kind === "make_run_each_data_fort_sequence",
        );
      if (startsMultiFortSequence) {
        const [firstFort] = dataFortServerIds(state);
        if (firstFort && !evaluateRunStartEligibility(state, firstFort).allowed)
          continue;
      }
      if (resolver?.canPlay && !resolver.canPlay(state)) continue;
      if (resolver?.legalActions) {
        const resolverActions = resolver.legalActions({
          state,
          cardId: id,
          definition,
          buildAction: action,
          clickCost: playEventClickCost,
          creditCost: eventPlayCost,
        });
        actions.push(
          ...(resolver.startsRun === true
            ? resolverActions.filter((candidate: LegalAction) => {
                const serverId = candidate.payload?.serverId;
                if (typeof serverId !== "string") return false;
                const server = state.corp.servers.find(
                  (candidateServer) => candidateServer.id === serverId,
                );
                return (
                  server !== undefined &&
                  evaluateRunStartEligibility(state, server.id).allowed
                );
              })
            : resolverActions),
        );
        continue;
      }
      if (resolver?.requiresServer) {
        for (const server of state.corp.servers) {
          if (
            resolver.startsRun === true &&
            !evaluateRunStartEligibility(state, server.id).allowed
          )
            continue;
          if (
            resolver.canPlayForServer &&
            !resolver.canPlayForServer(state, server.id)
          )
            continue;
          actions.push(
            action(
              state,
              "runner",
              "play_event",
              `${definition.title} auf ${server.label}`,
              id,
              [{ clicks: 1, credits: eventPlayCost }],
              {
                cardId: id,
                serverId: server.id,
                ...(resolver.startsRun === true
                  ? { runnerEventRun: true }
                  : {}),
                ...deterministicResourcePayload,
                ...resolverActionPayload,
                ...eventCapabilityBinding?.payload,
              },
              eventAbilityMetadata,
            ),
          );
        }
      } else {
        if (makeRunEffect?.target.kind === "central_server") {
          const server = mustServer(state, makeRunEffect.target.server);
          if (!evaluateRunStartEligibility(state, server.id).allowed) continue;
          actions.push(
            action(
              state,
              "runner",
              "play_event",
              `${definition.title} auf ${server.label}`,
              id,
              [{ clicks: playEventClickCost, credits: eventPlayCost }],
              {
                cardId: id,
                serverId: server.id,
                runnerEventRun: true,
                ...deterministicResourcePayload,
                ...runnerSuccessfulRunFortIceTrashActionPayload(
                  state,
                  server.id,
                  makeRunEffect,
                ),
                ...eventCapabilityBinding?.payload,
              },
              eventAbilityMetadata,
            ),
          );
          continue;
        }
        if (makeRunEffect?.target.kind === "chosen_server") {
          for (const server of state.corp.servers) {
            if (makeRunEffect.target.remoteOnly && server.kind !== "remote")
              continue;
            if (
              makeRunEffect.target.allowedServers &&
              !makeRunEffect.target.allowedServers.some(
                (id) => id === server.id,
              )
            )
              continue;
            if (!evaluateRunStartEligibility(state, server.id).allowed)
              continue;
            if (makeRunEffect.lockChosenIceRezForRun) {
              for (const [targetIceIndex, iceId] of server.ice.entries()) {
                const ice = state.cardInstances[iceId];
                if (
                  !ice ||
                  ice.zone.side !== "corp" ||
                  ice.zone.zone !== "serverIce" ||
                  ice.zone.serverId !== server.id ||
                  ice.controller !== "corp"
                )
                  continue;
                actions.push(
                  action(
                    state,
                    "runner",
                    "play_event",
                    `${definition.title}: ICE ${targetIceIndex + 1} an ${server.label}`,
                    id,
                    [{ clicks: playEventClickCost, credits: eventPlayCost }],
                    {
                      cardId: id,
                      serverId: server.id,
                      runnerEventRun: true,
                      targetIceIndex,
                      runRezLockTargetPosition: targetIceIndex + 1,
                      ...deterministicResourcePayload,
                      ...eventCapabilityBinding?.payload,
                    },
                    {
                      ...eventAbilityMetadata,
                      executionParameters: { targetIceIndex },
                    },
                  ),
                );
              }
              continue;
            }
            actions.push(
              action(
                state,
                "runner",
                "play_event",
                `${definition.title} auf ${server.label}`,
                id,
                [{ clicks: playEventClickCost, credits: eventPlayCost }],
                {
                  cardId: id,
                  serverId: server.id,
                  runnerEventRun: true,
                  ...deterministicResourcePayload,
                  ...runnerSuccessfulRunFortIceTrashActionPayload(
                    state,
                    server.id,
                    makeRunEffect,
                  ),
                  ...eventCapabilityBinding?.payload,
                },
                eventAbilityMetadata,
              ),
            );
          }
          continue;
        }
        for (const selection of onPlayTagRemovalSelections(definition, state)) {
          const selectedTagPayload = selection.selected
            ? {
                removeTagAmount: selection.amount,
                cardImplementationTagAmount: selection.amount,
              }
            : {};
          const tagSelectionLabel = selection.selected
            ? ` (${selection.amount} ${selection.amount === 1 ? "Tag" : "Tags"} entfernen)`
            : "";
          actions.push(
            action(
              state,
              "runner",
              "play_event",
              `${definition.title} spielen${tagSelectionLabel}`,
              id,
              [{ clicks: playEventClickCost, credits: eventPlayCost }],
              {
                cardId: id,
                ...deterministicResourcePayload,
                ...resolverActionPayload,
                ...eventCapabilityBinding?.payload,
                ...selectedTagPayload,
              },
              eventAbilityMetadata,
            ),
          );
          if (
            !fromHeap &&
            onPlaySourceDisposition?.kind ===
              "return_to_grip_instead_of_trash" &&
            onPlaySourceDisposition.decisionTiming === "when_played" &&
            state.runner.credits +
              restrictedHostedCredits(state, "play_events") +
              availableCostPenaltyCredits() >=
              eventPlayCost + onPlaySourceDisposition.additionalCreditCost
          ) {
            actions.push(
              action(
                state,
                "runner",
                "play_event",
                `${definition.title} spielen und zurücknehmen${tagSelectionLabel}`,
                id,
                [
                  {
                    clicks: playEventClickCost,
                    credits:
                      eventPlayCost +
                      onPlaySourceDisposition.additionalCreditCost,
                  },
                ],
                {
                  cardId: id,
                  ...deterministicResourcePayload,
                  ...resolverActionPayload,
                  ...eventCapabilityBinding?.payload,
                  ...selectedTagPayload,
                  onPlaySourceDisposition: "return_to_grip_instead_of_trash",
                  decision: "return_to_grip_instead_of_trash",
                  additionalSourceDispositionCreditCost:
                    onPlaySourceDisposition.additionalCreditCost,
                },
                eventAbilityMetadata,
              ),
            );
          }
        }
      }
    }
  }
  if (heapPlay) {
    for (const a of actions) {
      if (
        (a.type === "install_card" || a.type === "play_event") &&
        a.source === heapPlay.cardId
      ) {
        a.payload = {
          ...a.payload,
          runnerHeapTopPlayGrantSourceId: heapPlay.source.instanceId,
          runnerHeapTopPlayGrantDefinitionId: heapPlay.source.definitionId,
        };
        a.targetRequirements = a.targetRequirements.map((target) =>
          target.kind === "card" &&
          target.zoneScope?.length === 1 &&
          target.zoneScope[0] === "runner.grip" &&
          (a.type === "install_card" || target.id === "sourceCard")
            ? { ...target, zoneScope: ["runner.heap"] }
            : target,
        );
      }
    }
  }
  if (hasClicks) {
    for (const cardId of [
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ]
      .slice()
      .sort()) {
      const definition = definitionFor(state, cardId);
      if (
        runnerUtilityLongtailKindForCard(state, cardId) ===
        "optional_extra_action_with_delayed_damage"
      ) {
        const limitKey = "optional_extra_action_with_delayed_damage";
        const used = new Set(
          flags?.abilityUsedSourceIdsByLimitKey?.[limitKey] ?? [],
        );
        if (!used.has(cardId)) {
          actions.push(
            action(
              state,
              "runner",
              "trigger_ability",
              `${definition.title}: Aktion gewinnen`,
              cardId,
              [],
              {
                cardId,
                runnerUtilityAbility:
                  "optional_extra_action_with_delayed_damage",
                gainedActions: 1,
                delayedDamageAmount: 1,
                delayedDamageType: "core",
                damageTiming: "end_of_turn",
                damagePreventable: false,
                abilityLimitKey: limitKey,
              },
            ),
          );
        }
      }
    }
    for (const resourceId of state.runner.rig.resources.slice().sort()) {
      const definition = definitionFor(state, resourceId);
      const uniqueDirectLongtail = uniqueDirectLongtailImplementationForCard(
        state,
        resourceId,
      );
      if (uniqueDirectLongtail?.kind === "agenda_point_for_credits_resource") {
        const spentAgendaId = pickRunnerAgendaForAgendaPointCost(state);
        if (spentAgendaId) {
          const agendaPointCost = uniqueDirectLongtail.agendaPointCost;
          const gainCreditsAmount = uniqueDirectLongtail.gainCredits;
          actions.push(
            action(
              state,
              "runner",
              "gain_credit",
              `${definition.title}: ${gainCreditsAmount} Credits (${agendaPointCost} Agenda-Punkt, trashen)`,
              resourceId,
              [{ clicks: 1 }],
              {
                cardId: resourceId,
                resourceAbility: "databroker",
                spentAgendaCardId: spentAgendaId,
                agendaPointCost,
                trashOnUse: true,
                gainCreditsAmount,
              },
            ),
          );
        }
      }
      if (
        cardImplementationForDefinitionId(definition.id)
          ?.hiddenReplacementLongtail?.kind ===
        "delayed_install_with_counter_countdown"
      ) {
        for (const targetCardId of delayedInstallPrepareTargetIds(state)) {
          const targetDefinition = definitionFor(state, targetCardId);
          const shellCounterAmount =
            delayedInstallCounterCost(targetDefinition);
          actions.push(
            buildRunnerDelayedInstallSetAsideAction(state, {
              sourceCardId: resourceId,
              sourceTitle: definition.title,
              sourceDefinitionId: definition.id,
              targetCardId,
              targetDefinition,
              shellCounterAmount,
            }),
          );
        }
        if (state.runner.credits + availableCostPenaltyCredits() >= 1) {
          for (const targetCardId of delayedInstallPreparedTargetIds(state)) {
            const remainingCounters = cardCounter(state, targetCardId, "shell");
            actions.push(
              buildRunnerDelayedInstallRemoveCounterAction(state, {
                sourceCardId: resourceId,
                sourceTitle: definition.title,
                sourceDefinitionId: definition.id,
                targetCardId,
                targetDefinitionId: definitionFor(state, targetCardId).id,
                remainingCountersBefore: remainingCounters,
              }),
            );
          }
        }
      }
    }
  }
  const {
    amount: runStartTaxCredits,
    sourceDefinitionIds: runStartTaxSources,
  } = runStartTaxForCorpRootAssets(state);
  const scoredToll = scoredRunStartTagTollTotal(state);
  // A safe upper bound, not a payment quote: count even restricted refresh pools
  // and ignore any later credit loss. An impossibility remains conclusive.
  const scoredTollFundingUpperBound =
    scoredToll > 0
      ? Math.max(0, availableRunCredits() - runStartTaxCredits) +
        Math.max(0, state.corp.badPublicity) +
        (quoteInstalledRunnerCreditAdvances(state)?.advance ?? 0) +
        [
          ...state.runner.rig.hardware,
          ...state.runner.rig.programs,
          ...state.runner.rig.resources,
        ].reduce(
          (sum, id) =>
            sum + (quoteRunStartHostedCredits(state, id)?.amount ?? 0),
          0,
        )
      : 0;
  if (!bodyweightExtraRunPending && !nextSequenceServerId)
    actions.push(
      ...strengthMarkerPreparationActions(state, action),
      ...resourceSacrificeRemoteRunPreparationActions(state, action),
      ...storedAccessTrashAbilities(state, action),
      ...hardwareTrashRunPreparationActions(state, action),
    );
  let bonusRunSourceDefinitionId: CardDefinitionId | undefined;
  for (const server of state.corp.servers) {
    const serverRunAllowed = evaluateRunStartEligibility(
      state,
      server.id,
    ).allowed;
    const runStartLoss = runStartCreditLossForServer(state, server.id);
    const runCosts = [
      {
        clicks: 1,
        ...(runStartTaxCredits > 0 ? { credits: runStartTaxCredits } : {}),
      },
    ];
    const runPayload = {
      serverId: server.id,
      ...(scoredToll > 0
        ? {
            scoredRunStartTollForecastCredits: scoredToll,
            scoredRunStartTollForecastUnpayable:
              scoredTollFundingUpperBound < scoredToll,
          }
        : {}),
      ...(runStartTaxCredits > 0
        ? {
            runStartTaxCredits,
            runStartTaxSourceDefinitionIds: runStartTaxSources.join(","),
          }
        : {}),
      ...(runStartLoss.amount > 0
        ? {
            runStartLossCredits: runStartLoss.amount,
            runStartLossSourceDefinitionIds:
              runStartLoss.sourceDefinitionIds.join(","),
          }
        : {}),
    };
    if (hasClicks && serverRunAllowed) {
      if (
        runStartTaxCredits === 0 ||
        availableRunCredits() >= runStartTaxCredits
      ) {
        actions.push(
          withRunnerPostBreakTrashQuote(
            state,
            action(
              state,
              "runner",
              "start_run",
              `Run auf ${server.label}`,
              "basic_action",
              runCosts,
              runPayload,
            ),
          ),
        );
      }
    }
    if (
      serverRunAllowed &&
      !bodyweightExtraRunPending &&
      !nextSequenceServerId &&
      (runStartTaxCredits === 0 || availableRunCredits() >= runStartTaxCredits)
    ) {
      actions.push(
        ...hardwareTrashRestrictedRunActions(
          state, action, server.id, `Run auf ${server.label}`, runStartTaxCredits, runPayload,
        ),
        ...strengthMarkerCentralRunActions(
          state,
          action,
          server.id,
          `Run auf ${server.label}`,
          runStartTaxCredits,
          runPayload,
        ),
        ...resourceSacrificeRemoteRunActions(
          state,
          action,
          server.id,
          `Run auf ${server.label}`,
          runStartTaxCredits,
          runPayload,
        ),
        ...storedAccessTrashRunOptions(
          state,
          action,
          server.id,
          `Run auf ${server.label}`,
          runStartTaxCredits,
          runPayload,
        ),
      );
    }
    for (const sourceCardId of unusedRunOnlyActionSourceIds) {
      const sourceDefinition = definitionFor(state, sourceCardId);
      if (
        serverRunAllowed &&
        (runStartTaxCredits === 0 ||
          availableRunCredits() >= runStartTaxCredits)
      ) {
        actions.push(
          action(
            state,
            "runner",
            "start_run",
            `${sourceDefinition.title}: Run auf ${server.label}`,
            sourceCardId,
            runCosts,
            {
              ...runPayload,
              cardId: sourceCardId,
              runnerAbility: "gain_run_only_action",
              sourceDefinitionId: sourceDefinition.id,
              gainActionsAmount: 1,
              actionCapacityTiming: "immediate",
              actionCapacityRestriction: "run_only",
              actionCapacityAllowedActionType: "start_run",
              actionCapacityReliability: "guaranteed",
              actionCapacityExpiresAt: "side_turn_end",
              actionCapacitySelfFinancing: true,
              restrictedActionGrantActionType: "start_run",
              restrictedActionGrantCostProfile: "extra_click",
              restrictedActionGrantRemainingActions: 1,
              runOnlyAction: true,
              runOnlyActionSourceCardId: sourceCardId,
              ...(mandatoryRunSources.includes(sourceCardId)
                ? {
                    mandatoryRunOnlyAction: true,
                    mandatoryRunSourceDefinitionId: sourceDefinition.id,
                  }
                : { runSpendingCap: 3 }),
            },
          ),
        );
      }
    }
    if (
      serverRunAllowed &&
      bonusRunPending &&
      (!nextSequenceServerId || nextSequenceServerId === server.id) &&
      (runStartTaxCredits === 0 || availableRunCredits() >= runStartTaxCredits)
    ) {
      actions.push(
        action(
          state,
          "runner",
          "start_run",
          `Bonus-Run auf ${server.label}`,
          "basic_action",
          runStartTaxCredits > 0 ? [{ credits: runStartTaxCredits }] : [],
          {
            ...runPayload,
            bonusRunNoClick: true,
            ...(optionalBonusRunPending ||
            (bodyweightExtraRunPending && nextSequenceServerId === undefined)
              ? { optionalBonusRun: true }
              : {}),
            bonusRunSource: (bonusRunSourceDefinitionId ??=
              flags?.successfulRunExtraRunPending === true
                ? uniqueInstalledSuccessfulRunFollowupOwner(state, host)
                    .definitionId
                : (flags?.maintenanceBonusRunSource ?? uniqueOptionalRunOnPlayOwnerDefinitionId(state, host))),
            restrictedActionGrantActionType: "start_run",
            restrictedActionGrantCostProfile: "no_click",
            restrictedActionGrantRemainingActions: 1,
            ...(nextSequenceServerId
              ? { multiServerSuccessSequenceRun: true }
              : {}),
          },
        ),
      );
    }
  }
  const runnerRunLockCreditCost = Math.max(
    0,
    Math.floor(state.runnerTurnFlags?.runnerRunLockCreditCost ?? 0),
  );
  if (
    hasClicks &&
    runnerRunLockCreditCost > 0 &&
    state.runner.credits >= runnerRunLockCreditCost
  ) {
    actions.push(
      action(
        state,
        "runner",
        "trigger_ability",
        `Run-Sperre für ${runnerRunLockCreditCost} Credits entfernen`,
        "game_rule",
        [{ clicks: 1, credits: runnerRunLockCreditCost }],
        {
          v1920RunnerRunLockAbility: "pay_to_remove_run_lock",
          runnerRunLockCreditCost,
          gainCreditsAmount: 0,
        },
      ),
    );
  }
  actions.push(...specialZoneHarnessActions(state, "runner"));
  // Do not open end-of-turn card actions while a legally fundable required
  // run is still an option. No legal path (e.g. a prohibited bound fort)
  // means the unspendable restricted capacity expires, rather than deadlocking.
  const mandatoryRunCanBeUsed = actions.some(
    (a) => a.payload?.mandatoryRunOnlyAction === true,
  );
  if (!mandatoryRunCanBeUsed) appendRunnerTurnEnd(host, actions);
  // Unpayable extra play costs must be gone before a forced action is checked.
  const eligibleActions = filterActionsForRestrictedExtraActions(
    state,
    "runner",
    bindOnPlayInstalledCardCostOffers(state, actions),
  );
  const filteredActions = eligibleActions.some(
    (offer) =>
      offer.type === "start_run" &&
      (offer.payload?.strengthMarkerStoredGrant === true ||
        offer.payload?.resourceSacrificeStoredGrant === true ||
        offer.payload?.runnerAbility === SPEND_STORED_ACCESS_TRASH_RUN ||
         offer.payload?.runnerAbility === SPEND_HARDWARE_TRASH_RUN),
  )
    ? eligibleActions.filter((offer) => offer.type !== "end_turn")
    : eligibleActions;
  if (!bodyweightExtraRunPending && !optionalBonusRunPending)
    return filteredActions;

  if (optionalBonusRunPending) {
    const immediateRunActions = filteredActions.filter(
      (candidate) =>
        candidate.type === "start_run" &&
        candidate.payload?.bonusRunNoClick === true &&
        candidate.payload?.optionalBonusRun === true,
    );
    immediateRunActions.push(
      action(
        state,
        "runner",
        "trigger_ability",
        "Keinen optionalen Bonus-Run starten",
        "game_rule",
        [],
        {
          runnerAbility: "decline_optional_bonus_run",
          optionalBonusRunDecision: "decline",
          ...(flags?.maintenanceBonusRunSource !== undefined ? { sourceDefinitionId: flags.maintenanceBonusRunSource } : {}),
        },
      ),
    );
    return immediateRunActions;
  }

  const successfulRunFollowupOwner = uniqueInstalledSuccessfulRunFollowupOwner(
    state,
    host,
  );
  const sourceCardId = successfulRunFollowupOwner.cardId;
  const sourceDefinitionId = successfulRunFollowupOwner.definitionId;
  const immediateRunActions = filteredActions.filter(
    (candidate) =>
      candidate.type === "start_run" &&
      candidate.payload?.bonusRunNoClick === true &&
      candidate.payload?.bonusRunSource === sourceDefinitionId,
  );
  immediateRunActions.push(
    action(
      state,
      "runner",
      "trigger_ability",
      "Bodyweight Data Crèche: keinen Bonus-Run starten",
      sourceCardId ?? "game_rule",
      [],
      {
        runnerAbility: "decline_successful_run_extra_run",
        ...(sourceCardId ? { cardId: sourceCardId } : {}),
        sourceDefinitionId,
        successfulRunExtraRunDecision: "decline",
      },
    ),
  );
  return immediateRunActions;
}

function uniqueInstalledSuccessfulRunFollowupOwner(
  state: GameState,
  host: RunnerMainActionGenerationHost,
): { cardId: CardInstanceId; definitionId: CardDefinitionId } {
  const owners = state.runner.rig.hardware
    .slice()
    .sort()
    .map((cardId) => ({
      cardId,
      definitionId: host.cards.definitionFor(state, cardId)
        .id as CardDefinitionId,
    }))
    .filter(({ definitionId }) =>
      host.cardImplementation
        .cardImplementationForDefinitionId(definitionId)
        ?.successfulRunFollowups?.some(
          (followup: { kind?: string }) =>
            followup.kind === "optional_make_run_after_successful_run",
        ),
    );
  if (owners.length !== 1)
    throw new Error(
      `Expected exactly one installed optional successful-run followup owner; received ${owners.length}.`,
    );
  return owners[0]!;
}

function uniqueOptionalRunOnPlayOwnerDefinitionId(
  state: GameState,
  host: RunnerMainActionGenerationHost,
): CardDefinitionId {
  const definitionIds = [
    ...new Set(
      [
        ...state.runner.heap,
        ...(state.specialZones?.removedFromGame ?? []).filter(
          (id) =>
            isPlayedRunnerPrepSource(state, id) &&
            state.cardInstances[id]?.playedFromHeapTurnSerial ===
              state.turnSerial,
        ),
      ]
        .map(
          (cardId) =>
            host.cards.definitionFor(state, cardId).id as CardDefinitionId,
        )
        .filter((definitionId) =>
          host.cardImplementation
            .cardImplementationForDefinitionId(definitionId)
            ?.abilities?.some(
              (ability) =>
                ability.kind === "on_play" &&
                ability.effects?.some(
                  (effect) =>
                    effect.kind === "make_run" &&
                    effect.followupRunOnEnd === "optional",
                ),
            ),
        ),
    ),
  ];
  if (definitionIds.length !== 1)
    throw new Error(
      `Expected exactly one optional on-play run owner in the Runner heap; received ${definitionIds.length}.`,
    );
  return definitionIds[0]!;
}

function nextMultiServerSuccessSequence(
  flags: GameState["runnerTurnFlags"],
): MultiServerSuccessSequenceState | undefined {
  return flags?.pendingSequences?.find(
    (sequence) =>
      sequence.kind === "multi_server_success_sequence" &&
      sequence.pendingServerIds.length > 0,
  );
}

function buildMultiServerSuccessSequenceForcedRunActions(
  host: RunnerMainActionGenerationHost,
  input: {
    pendingSequence: MultiServerSuccessSequenceState;
    nextSequenceServerId: string;
    runDurationPaymentHost: RunDurationPaymentHost;
  },
): LegalAction[] {
  const state = host.state;
  const server = state.corp.servers.find(
    (candidate) => candidate.id === input.nextSequenceServerId,
  );
  if (!server) return [];
  if (!evaluateRunStartEligibility(state, server.id).allowed) return [];
  const runStartLoss = host.run.runStartCreditLossForServer(state, server.id);
  const {
    amount: runStartTaxCredits,
    sourceDefinitionIds: runStartTaxSources,
  } = host.run.runStartTaxForCorpRootAssets(state);
  if (
    runStartTaxCredits > 0 &&
    host.runner.availableRunnerRunStartCredits(input.runDurationPaymentHost) <
      runStartTaxCredits
  )
    return [];
  const runPayload = {
    serverId: server.id,
    ...(runStartTaxCredits > 0
      ? {
          runStartTaxCredits,
          runStartTaxSourceDefinitionIds: runStartTaxSources.join(","),
        }
      : {}),
    ...(runStartLoss.amount > 0
      ? {
          runStartLossCredits: runStartLoss.amount,
          runStartLossSourceDefinitionIds:
            runStartLoss.sourceDefinitionIds.join(","),
        }
      : {}),
    bonusRunNoClick: true,
    bonusRunSource: input.pendingSequence.sourceDefinitionId,
    restrictedActionGrantActionType: "start_run",
    restrictedActionGrantCostProfile: "no_click",
    restrictedActionGrantRemainingActions: 1,
    multiServerSuccessSequenceRun: true,
  };
  return [
    host.actions.buildLegalAction(
      state,
      "runner",
      "start_run",
      `Sequenz-Run auf ${server.label}`,
      "game_rule",
      runStartTaxCredits > 0 ? [{ credits: runStartTaxCredits }] : [],
      runPayload,
    ),
  ];
}

function installedCorpIceTargetIds(state: GameState): string[] {
  const ids: string[] = [];
  for (const server of state.corp.servers) ids.push(...server.ice);
  return ids.filter((cardId) => state.cardInstances[cardId]).sort();
}

function installedRunnerIcebreakerIds(state: GameState): string[] {
  return state.runner.rig.programs
    .filter((cardId) => {
      const definitionId = state.cardInstances[cardId]?.definitionId;
      const definition = definitionId
        ? CARD_DEFINITIONS_BY_ID[definitionId]
        : undefined;
      return definition?.subtypes.includes("icebreaker") === true;
    })
    .sort();
}

function icebreakerSubtypeLabel(subtype: string): string {
  if (subtype === "code_gate") return "Code Gate";
  if (subtype === "sentry") return "Sentry";
  if (subtype === "wall") return "Wall";
  return subtype;
}
import type { RunnerTraceCounterEffect } from "../trace/runner-counter-effects";
