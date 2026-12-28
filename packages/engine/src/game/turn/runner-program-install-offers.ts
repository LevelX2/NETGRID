import {
  acceptsOrderedHostedProgram,
  prepareOrderedProgramInstallation,
} from "../../mechanics/ordered-program-host";
import { cloneGameStateForAction } from "../apply-action-state";
import { runnerHostTarget } from "./runner-hosted-install-actions";
import {
  programReserveReady,
  programReserveInstallPayload,
} from "../install/program-reserve-state";
import { reserveTradeInstallReady } from "../install/reserve-trade-state";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { buildLegalAction } from "./action-builders";
import type { buildRunnerProgramInstallAction } from "./runner-install-actions";
import type { buildRunnerProgramTrashBeforeInstallAction } from "./runner-program-trash-install-actions";
import type { buildRunnerHostedProgramInstallAction } from "./runner-hosted-install-actions";
import type { cardImplementationForDefinitionId } from "../../card-implementations/registry";
export type RunnerProgramInstallOfferHost = {
  state: GameState;
  cards: {
    definitionFor: (state: GameState, id: CardInstanceId) => CardDefinition;
    isUniqueCard: (definition: CardDefinition) => boolean;
    hasInstalledUniqueCardDefinition: (
      state: GameState,
      side: "runner" | "corp",
      id: number,
    ) => boolean;
  };
  actions: {
    buildLegalAction: typeof buildLegalAction;
    buildRunnerProgramInstallAction: typeof buildRunnerProgramInstallAction;
    buildRunnerProgramTrashBeforeInstallAction: typeof buildRunnerProgramTrashBeforeInstallAction;
    buildRunnerHostedProgramInstallAction: typeof buildRunnerHostedProgramInstallAction;
  };
  runner: {
    availableRunnerProgramInstallCredits: (state: GameState) => number;
    runnerCostPenaltySupportCreditCapacity: (state: GameState) => number;
  };
  memory: { runnerMemoryLimit: (state: GameState) => number };
  install: {
    shouldOfferRunnerProgramTrashBeforeInstall: (
      state: GameState,
      definition: CardDefinition,
    ) => boolean;
    canHostProgramOnDaemon: (
      state: GameState,
      id: CardInstanceId,
      definition: CardDefinition,
      programsToTrash?: readonly CardInstanceId[],
    ) => boolean;
  };
  cardImplementation: {
    cardImplementationForDefinitionId: typeof cardImplementationForDefinitionId;
  };
};
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { expandRunnerProgramInstallPaymentActions } from "../install/runner-program-install-payment";
import { quoteRunnerCostPenaltySupportOpening } from "../payment/runner-payment-support";

/** Same admission, target, host, MU replacement and payment routes in main phase and granted install windows. */
export function buildRunnerGripProgramInstallActions(
  host: RunnerProgramInstallOfferHost,
  id: CardInstanceId,
  options: {
    spendAction: boolean;
    /** Only set by an Engine-bound incoming free installation. */
    freeInstall?: boolean;
    from?: "grip" | "program_reserve" | "heap";
    heapDiscount?: number;
    effectCreditDiscount?: number;
    availableProgramCredits?: number;
    availableCostPenaltyCredits?: number;
  },
): LegalAction[] {
  const { state } = host;
  const instance = state.cardInstances[id];
  if (
    !instance ||
    instance.owner !== "runner" ||
    instance.controller !== "runner" ||
    (options.from === "heap"
      ? !instance.faceup ||
        instance.zone.side !== "runner" ||
        instance.zone.zone !== "heap" ||
        !state.runner.heap.includes(id)
      : options.from === "program_reserve"
        ? (!options.spendAction && !reserveTradeInstallReady(state, id)) ||
          !programReserveReady(state, id)
        : instance.zone.side !== "runner" ||
          instance.zone.zone !== "grip" ||
          !state.runner.grip.includes(id))
  )
    return [];
  const definitionFor = host.cards.definitionFor;
  const definition = definitionFor(state, id);
  if (
    definition.type !== "program" ||
    !runnerInstallCapabilitiesMet(state, definition)
  )
    return [];
  const price = () =>
    options.freeInstall
      ? 0
      : Math.max(
          0,
          runnerInstallCreditCost(state, id, definition) -
            (options.heapDiscount ?? 0) -
            (options.effectCreditDiscount ?? 0),
        );
  const hasClicks = !options.spendAction || state.runner.clicks > 0;
  const availableProgramCredits = () =>
    options.availableProgramCredits ??
    host.runner.availableRunnerProgramInstallCredits(state);
  const availableCostPenaltyCredits = () =>
    options.availableCostPenaltyCredits ??
    host.runner.runnerCostPenaltySupportCreditCapacity(state);
  const runnerMemoryLimit = host.memory.runnerMemoryLimit;
  const cardImplementationForDefinitionId =
    host.cardImplementation.cardImplementationForDefinitionId;
  const shouldOfferRunnerProgramTrashBeforeInstall =
    host.install.shouldOfferRunnerProgramTrashBeforeInstall;
  const canHostProgramOnDaemon = host.install.canHostProgramOnDaemon;
  const action = host.actions.buildLegalAction;
  const buildRunnerProgramInstallAction =
    host.actions.buildRunnerProgramInstallAction;
  const buildRunnerProgramTrashBeforeInstallAction =
    host.actions.buildRunnerProgramTrashBeforeInstallAction;
  const buildRunnerHostedProgramInstallAction =
    host.actions.buildRunnerHostedProgramInstallAction;
  const installedCorpIceTargetIds = (current: typeof state) =>
    current.corp.servers
      .flatMap((server) => server.ice)
      .filter((cardId) => current.cardInstances[cardId])
      .sort();
  const icebreakerSubtypeLabel = (subtype: string) =>
    subtype === "code_gate"
      ? "Code Gate"
      : subtype === "sentry"
        ? "Sentry"
        : subtype === "wall"
          ? "Wall"
          : subtype;
  const actions: LegalAction[] = [];
  const pushRunnerProgramInstallAction = (
    installAction: LegalAction,
    targetDefinition: CardDefinition,
  ) => {
    if (options.from === "program_reserve")
      installAction.payload = {
        ...installAction.payload,
        ...programReserveInstallPayload(state, id),
      };
    const selectedIce = installAction.payload?.selectedCardId;
    if (typeof selectedIce === "string") {
      const fort = state.corp.servers.find((s) => s.ice.includes(selectedIce));
      if (!fort) throw Error("runner_install_selected_ice_position_missing");
      installAction.payload = {
        ...installAction.payload,
        selectedTargetServerId: fort.id,
        selectedTargetIcePosition: fort.ice.indexOf(selectedIce) + 1,
      };
    }
    const installCost = price();
    installAction.costs = installAction.costs.map((cost) => ({
      ...cost,
      ...(cost.credits !== undefined ? { credits: installCost } : {}),
      ...(options.spendAction ? {} : { clicks: 0 }),
    }));
    const paymentActions = expandRunnerProgramInstallPaymentActions(
      state,
      installAction,
      {
        installCost,
        availableProgramInstallCredits: availableProgramCredits(),
      },
    );
    const opening =
      paymentActions.length === 1 &&
      paymentActions[0] === installAction &&
      installCost > availableProgramCredits() &&
      installAction.payload?.runnerProgramTrashBeforeInstall !== true
        ? quoteRunnerCostPenaltySupportOpening(state, installAction, {
            amount: installCost,
            availableWithoutSupport: availableProgramCredits(),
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
  if (
    hasClicks &&
    definition.type === "program" &&
    availableProgramCredits() + availableCostPenaltyCredits() >= price() &&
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
            [{ clicks: 1, credits: price() }],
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
            [{ clicks: 1, credits: price() }],
            { cardId: id, selectedSubtype: subtype },
            { executionParameters: { selectedSubtype: subtype } },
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
    options.spendAction &&
    !options.freeInstall &&
    options.from !== "heap" &&
    options.from !== "program_reserve" &&
    state.activeSide === "runner" &&
    state.timingPoint === "runner_action.main" &&
    !state.run &&
    !state.pendingChoice &&
    availableProgramCredits() + availableCostPenaltyCredits() >= price()
  ) {
    for (const hostId of state.runner.rig.hardware) {
      if (!acceptsOrderedHostedProgram(state, hostId, definition)) continue;
      const after = cloneGameStateForAction(state);
      prepareOrderedProgramInstallation(after, hostId);
      if (
        after.runner.memoryUsed + (definition.memoryCost ?? 0) >
        runnerMemoryLimit(after)
      )
        continue;
      const binding = cardImplementationForDefinitionId(
        definition.id,
      )?.installTargetBinding;
      const targets =
        binding?.kind === "choose_installed_ice_on_install"
          ? installedCorpIceTargetIds(state)
          : [undefined];
      for (const target of targets) {
        pushRunnerProgramInstallAction(
          action(
            state,
            "runner",
            "install_card",
            `${definition.title} oben auf ${definitionFor(state, hostId).title} installieren`,
            id,
            [{ clicks: 1, credits: price() }],
            {
              cardId: id,
              hostOnCardId: hostId,
              orderedProgramHostInstall: true,
              ...(target ? { selectedCardId: target } : {}),
            },
            {
              targetRequirements: [
                runnerHostTarget(state, hostId),
                ...(target
                  ? [
                      {
                        id: "targetIce",
                        kind: "card" as const,
                        side: "corp" as const,
                        zoneScope: ["corp.servers.ice"],
                        visibility: "public" as const,
                        targetCardRef: target,
                      },
                    ]
                  : []),
              ],
            },
          ),
          definition,
        );
      }
    }
  }
  const pushTrashOffers = (hostOnCardId?: CardInstanceId) => {
    const installBinding = cardImplementationForDefinitionId(
      definition.id,
    )?.installTargetBinding;
    if (installBinding?.kind === "choose_installed_ice_on_install") {
      for (const targetIceId of installedCorpIceTargetIds(state)) {
        pushRunnerProgramInstallAction(
          buildRunnerProgramTrashBeforeInstallAction(
            state,
            id,
            definition,
            {
              kind: "installed_ice",
              selectedCardId: targetIceId,
            },
            hostOnCardId,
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
          buildRunnerProgramTrashBeforeInstallAction(
            state,
            id,
            definition,
            {
              kind: "icebreaker_subtype",
              selectedSubtype: subtype,
            },
            hostOnCardId,
          ),
          definition,
        );
      }
    } else {
      pushRunnerProgramInstallAction(
        buildRunnerProgramTrashBeforeInstallAction(
          state,
          id,
          definition,
          undefined,
          hostOnCardId,
        ),
        definition,
      );
    }
  };
  if (
    hasClicks &&
    definition.type === "program" &&
    availableProgramCredits() >= price()
  ) {
    if (shouldOfferRunnerProgramTrashBeforeInstall(state, definition))
      pushTrashOffers();
    for (const hostId of [
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
    ]) {
      if (!canHostProgramOnDaemon(state, hostId, definition)) {
        if (!state.runner.rig.programs.includes(hostId)) continue;
        const guests = state.runner.rig.programs.filter(
          (guest) => state.cardInstances[guest]?.hostedOn === hostId,
        );
        if (
          guests.length &&
          canHostProgramOnDaemon(state, hostId, definition, guests)
        )
          pushTrashOffers(hostId);
        continue;
      }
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
  return actions;
}
