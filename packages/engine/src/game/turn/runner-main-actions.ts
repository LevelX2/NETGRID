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
import { expandRunnerProgramInstallPaymentActions } from "../install/runner-program-install-payment";
import { onPlayTagRemovalSelections } from "../../ability-engine/card-implementation-tag-selection";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { quoteRunnerCostPenaltySupportOpening } from "../payment/runner-payment-support";
import { restrictedHostedCredits } from "../run/run-duration-payment";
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
    shouldOfferRunnerProgramTrashBeforeInstall: (
      state: GameState,
      definition: CardDefinition,
    ) => boolean;
    canHostProgramOnDaemon: (
      state: GameState,
      hostId: CardInstanceId,
      definition: CardDefinition,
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

function runnerInstallCapabilitiesMet(
  host: RunnerMainActionGenerationHost,
  definition: CardDefinition,
): boolean {
  const installCapabilities =
    host.cardImplementation.cardImplementationForDefinitionId(definition.id)
      ?.installCapabilities ?? [];
  for (const capability of installCapabilities) {
    if (capability.kind !== "runner_made_successful_run_on_server_this_turn")
      continue;
    const flags = host.state.runnerTurnFlags;
    if (capability.server === "hq" && flags?.successfulHqRunThisTurn !== true)
      return false;
    if (capability.server === "rd" && flags?.successfulRdRunThisTurn !== true)
      return false;
    if (
      capability.server === "any_data_fort" &&
      flags?.successfulRunThisTurn !== true
    )
      return false;
  }
  return true;
}

function runnerEventClickCost(
  host: RunnerMainActionGenerationHost,
  definition: CardDefinition,
): number {
  const ability = host.cardImplementation
    .cardImplementationForDefinitionId(definition.id)
    ?.abilities?.find(isPrintedCostOnPlayAbility);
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
  const capability = ability ?? implementation?.hiddenReplacementLongtail;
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

export function buildRunnerMainActions(
  host: RunnerMainActionGenerationHost,
): LegalAction[] {
  const state = host.state;
  const action = host.actions.buildLegalAction;
  const buildRunnerEndTurnAction = host.actions.buildRunnerEndTurnAction;
  const buildRunnerGainCreditAction = host.actions.buildRunnerGainCreditAction;
  const buildRunnerRemoveTagAction = host.actions.buildRunnerRemoveTagAction;
  const buildRunnerDrawCardActions = host.actions.buildRunnerDrawCardActions;
  const buildRunnerProgramInstallAction =
    host.actions.buildRunnerProgramInstallAction;
  const buildRunnerProgramTrashBeforeInstallAction =
    host.actions.buildRunnerProgramTrashBeforeInstallAction;
  const buildRunnerHostedProgramInstallAction =
    host.actions.buildRunnerHostedProgramInstallAction;
  const buildRunnerAgendaPointInstallAction =
    host.actions.buildRunnerAgendaPointInstallAction;
  const buildRunnerHardwareInstallAction =
    host.actions.buildRunnerHardwareInstallAction;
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
  const runnerMemoryLimit = host.memory.runnerMemoryLimit;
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
  const shouldOfferRunnerProgramTrashBeforeInstall =
    host.install.shouldOfferRunnerProgramTrashBeforeInstall;
  const canHostProgramOnDaemon = host.install.canHostProgramOnDaemon;
  const cardImplementationAgendaPointInstallCost =
    host.install.cardImplementationAgendaPointInstallCost;
  const pickRunnerAgendaForAgendaPointCost =
    host.install.pickRunnerAgendaForAgendaPointCost;
  const requiresDataFortInstallTarget =
    host.install.requiresDataFortInstallTarget;
  const pushCardImplementationEndOfRunnerTurnActions =
    host.cardImplementation.pushEndOfRunnerTurnActions;
  const canPlayPrintedCostOnPlayImplementation =
    host.cardImplementation.canPlayPrintedCostOnPlayImplementation;
  const cardImplementationRunnerEventResolver =
    host.cardImplementation.runnerEventResolver;
  const printedCostCardImplementationMakeRunEffect =
    host.cardImplementation.printedCostMakeRunEffect;
  const pushActivatedCardImplementationActions =
    host.cardImplementation.pushActivatedActions;
  const runnerDrawActionContext = host.runner.runnerDrawActionContext;
  const runnerUtilityLongtailKindForCard =
    host.runner.runnerUtilityLongtailKindForCard;
  const uniqueDirectLongtailImplementationForCard =
    host.runner.uniqueDirectLongtailImplementationForCard;

  const actions: LegalAction[] = [...maintenanceRepairActions(state)];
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
  const pushRunnerProgramInstallAction = (
    installAction: LegalAction,
    definition: CardDefinition,
  ) => {
    const installCost = runnerInstallCreditCost(state, installAction.source, definition);
    // All normal, hosted and trash-before-install program offers share the
    // same current price before the payment owner enumerates funding routes.
    installAction.costs = installAction.costs.map((cost) =>
      cost.credits === undefined ? cost : { ...cost, credits: installCost },
    );
    const availableProgramInstallCredits =
      availableProgramCredits();
    const paymentActions = expandRunnerProgramInstallPaymentActions(
      state,
      installAction,
      {
        installCost,
        availableProgramInstallCredits,
      },
    );
    const opening =
      paymentActions.length === 1 &&
      paymentActions[0] === installAction &&
      installCost > availableProgramInstallCredits &&
      installAction.payload?.runnerProgramTrashBeforeInstall !== true &&
      installAction.payload?.v1922ValuPakInstallAction !== true
        ? quoteRunnerCostPenaltySupportOpening(state, installAction, {
            amount: installCost,
            availableWithoutSupport: availableProgramInstallCredits,
            context: "runner_program_install",
          })
        : undefined;
    actions.push(
      ...(opening
        ? [
            {
              ...installAction,
              payload: {
                ...installAction.payload,
                runnerCostPenaltySupportOpeningCreditAmount: opening.amountDue,
              },
            },
          ]
        : paymentActions),
    );
  };
  const flags = state.runnerTurnFlags;
  const canStartRun = runnerCanStartRun(state);
  const hasClicks = state.runner.clicks > 0;
  const unusedRunOnlyActionSourceIds = activeRunActionSpendingCapSourceIds(
    runnerRunPayment,
  ).filter(
    (sourceCardId) =>
      !flags?.runOnlyActionUsedSourceIdsThisTurn?.includes(sourceCardId),
  );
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
  for (const cardId of [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]
    .slice()
    .sort()) {
    pushActivatedCardImplementationActions(
      state,
      actions,
      "runner",
      cardId,
      definitionFor(state, cardId),
      { canStartRun },
    );
  }
  if (
    !hasClicks &&
    !bonusRunPending &&
    unusedRunOnlyActionSourceIds.length === 0
  ) {
    pushCardImplementationEndOfRunnerTurnActions(state, actions);
    actions.push(buildRunnerEndTurnAction(state));
    return actions;
  }
  const valuPakRestrictedActionsRemaining =
    valuPakProgramInstallActionsRemaining(state);
  if (valuPakRestrictedActionsRemaining > 0) {
    for (const id of runnerInstallableProgramIdsForValuPak(state)) {
      const definition = definitionFor(state, id);
      pushRunnerProgramInstallAction(
        buildRunnerValuPakInstallAction(state, {
          cardId: id,
          definition,
          remainingActions: valuPakRestrictedActionsRemaining,
          runnerProgramTrashBeforeInstall:
            state.runner.memoryUsed + (definition.memoryCost ?? 0) >
            runnerMemoryLimit(state),
        }),
        definition,
      );
    }
    pushCardImplementationEndOfRunnerTurnActions(state, actions);
    actions.push(
      buildRunnerValuPakSequenceEndAction(
        state,
        valuPakRestrictedActionsRemaining,
      ),
    );
    return actions;
  }
  if (hasClicks) {
    actions.push(buildRunnerGainCreditAction(state));
    if (state.runner.stack.length > 0)
      actions.push(
        ...buildRunnerDrawCardActions(state, runnerDrawActionContext(state)),
      );
    if (state.runner.tags > 0 && availableRunnerTagRemovalCredits(state) >= 2) {
      actions.push(buildRunnerRemoveTagAction(state));
    }
    if (
      cardCounter(state, state.runner.identity, "crying") > 0 &&
      state.runner.credits + availableCostPenaltyCredits() >= 2
    ) {
      actions.push(
        action(
          state,
          "runner",
          "gain_credit",
          "Crying-Counter entfernen",
          state.runner.identity,
          [{ clicks: 1, credits: 2 }],
          {
            runnerAbility: "remove_crying_counter",
            cardId: state.runner.identity,
            counterType: "crying",
            removeCounterAmount: 1,
            counterRemoveCreditCost: 2,
            gainCreditsAmount: 0,
          },
        ),
      );
    }
    for (const counterEffect of runnerTraceCounterEffectDefinitions()) {
      if (counterEffect.counterType === "crying") continue;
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
  for (const id of state.runner.grip) {
    const definition = definitionFor(state, id);
    const uniqueBlocked =
      isUniqueCard(definition) &&
      hasInstalledUniqueCardDefinition(state, "runner", definition.id);
    if (
      hasClicks &&
      definition.type === "program" &&
      !uniqueBlocked &&
      availableProgramCredits() + availableCostPenaltyCredits() >=
        runnerInstallCreditCost(state, id) &&
      state.runner.memoryUsed + (definition.memoryCost ?? 0) <=
        runnerMemoryLimit(state)
    ) {
      const installBinding = cardImplementationForDefinitionId(
        definition.id,
      )?.installTargetBinding;
      if (installBinding?.kind === "choose_installed_ice_on_install") {
        for (const targetIceId of installedCorpIceTargetIds(state)) {
          pushRunnerProgramInstallAction(
            action(
              state,
              "runner",
              "install_card",
              `${definition.title}: installiertes ICE wählen`,
              id,
              [{ clicks: 1, credits: runnerInstallCreditCost(state, id) }],
              { cardId: id, selectedCardId: targetIceId },
              {
                targetRequirements: [
                  {
                    id: "targetIce",
                    kind: "card",
                    side: "corp",
                    zoneScope: ["corp.servers.ice"],
                    visibility: "public",
                  },
                ],
              },
            ),
            definition,
          );
        }
      } else if (
        installBinding?.kind === "choose_icebreaker_subtype_on_install"
      ) {
        for (const subtype of installBinding.choices ?? [
          "code_gate",
          "sentry",
          "wall",
        ]) {
          pushRunnerProgramInstallAction(
            action(
              state,
              "runner",
              "install_card",
              `${definition.title}: ${icebreakerSubtypeLabel(subtype)} wählen`,
              id,
              [{ clicks: 1, credits: runnerInstallCreditCost(state, id) }],
              { cardId: id, selectedSubtype: subtype },
            ),
            definition,
          );
        }
      } else {
        pushRunnerProgramInstallAction(
          buildRunnerProgramInstallAction(state, id, definition),
          definition,
        );
      }
    }
    if (
      hasClicks &&
      definition.type === "program" &&
      !uniqueBlocked &&
      availableProgramCredits() >= runnerInstallCreditCost(state, id) &&
      shouldOfferRunnerProgramTrashBeforeInstall(state, definition)
    ) {
      const installBinding = cardImplementationForDefinitionId(
        definition.id,
      )?.installTargetBinding;
      if (installBinding?.kind === "choose_installed_ice_on_install") {
        for (const targetIceId of installedCorpIceTargetIds(state)) {
          pushRunnerProgramInstallAction(
            buildRunnerProgramTrashBeforeInstallAction(state, id, definition, {
              kind: "installed_ice",
              selectedCardId: targetIceId,
            }),
            definition,
          );
        }
      } else if (
        installBinding?.kind === "choose_icebreaker_subtype_on_install"
      ) {
        for (const subtype of installBinding.choices ?? [
          "code_gate",
          "sentry",
          "wall",
        ]) {
          pushRunnerProgramInstallAction(
            buildRunnerProgramTrashBeforeInstallAction(state, id, definition, {
              kind: "icebreaker_subtype",
              selectedSubtype: subtype,
            }),
            definition,
          );
        }
      } else {
        pushRunnerProgramInstallAction(
          buildRunnerProgramTrashBeforeInstallAction(state, id, definition),
          definition,
        );
      }
    }
    if (
      hasClicks &&
      definition.type === "program" &&
      !uniqueBlocked &&
      availableProgramCredits() >= runnerInstallCreditCost(state, id)
    ) {
      for (const hostId of [
        ...state.runner.rig.programs,
        ...state.runner.rig.hardware,
      ]) {
        if (!canHostProgramOnDaemon(state, hostId, definition)) continue;
        const hostDefinition = definitionFor(state, hostId);
        pushRunnerProgramInstallAction(
          buildRunnerHostedProgramInstallAction(state, {
            cardId: id,
            definition,
            hostCardId: hostId,
            hostTitle: hostDefinition.title,
          }),
          definition,
        );
      }
    }
    if (
      hasClicks &&
      definition.type === "hardware" &&
      !uniqueBlocked &&
      state.runner.credits + availableCostPenaltyCredits() >=
        runnerInstallCreditCost(state, id)
    ) {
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
            targetRequirementId: "hardwareCard",
          }),
        );
        continue;
      }
      actions.push(buildRunnerHardwareInstallAction(state, id, definition));
    }
    if (
      hasClicks &&
      definition.type === "resource" &&
      !uniqueBlocked &&
      state.runner.credits + availableCostPenaltyCredits() >=
        runnerInstallCreditCost(state, id)
    ) {
      if (!runnerInstallCapabilitiesMet(host, definition)) continue;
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
      const deterministicResourcePayload = {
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
      const playEventClickCost = canPlayCardImplementation
        ? runnerEventClickCost(host, definition)
        : 1;
      const onPlaySourceDisposition = canPlayCardImplementation
        ? printedCostOnPlayImplementation(definition)?.sourceDisposition
        : undefined;
      if (state.runner.clicks < playEventClickCost) continue;
      const targetedEvent = cardImplementationForDefinitionId(
        definition.id,
      )?.runnerEventTargetedEffect;
      if (
        targetedEvent?.kind === "add_strength_counter_to_installed_icebreaker"
      ) {
        for (const targetCardId of installedRunnerIcebreakerIds(state)) {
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
            if (!evaluateRunStartEligibility(state, server.id).allowed)
              continue;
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
              runSpendingCap: 3,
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
                : uniqueOptionalRunOnPlayOwnerDefinitionId(state, host)),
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
  pushCardImplementationEndOfRunnerTurnActions(state, actions);
  actions.push(buildRunnerEndTurnAction(state));
  const filteredActions = filterActionsForRestrictedExtraActions(
    state,
    "runner",
    actions,
  );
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
      state.runner.heap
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
