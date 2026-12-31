import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import {
  programInstallTargets,
  assertProgramInstallSelection,
  type InstallSelection,
} from "../install/runner-program-install-targets";
import { bindChoiceSource } from "@netgrid/shared";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { queueFoundGripInstall } from "../install/runner-draw-install-state";
import { captureRunnerInstallationOrigin } from "../install/runner-installation-origin";
import { recordRunnerReinstallation } from "../../mechanics/runner-installation-history";
import type { RandomPurpose } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  HiddenZoneSearchActivationHandlerHost,
  HiddenZoneSearchChoiceHandlerHost,
  LegalAction,
  PlayerAction,
  RuntimeDeps,
} from "./runtime-shared";
import { completeRunnerProgramRigInstall } from "../install/runner-rig-install-finalization";
import {
  runnerInstalledProgramMemoryCost,
  runnerProgramInstallMemoryReachable,
} from "../install/runner-program-install-memory";
import {
  createRunnerInstalledTrashImminentEvent,
  openRunnerInstalledTrashPreventionWindow,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-core";

export function createHiddenZoneSearchRuntime(
  deps: RuntimeDeps,
): import("./hidden-zone-search-runtime-port").HiddenZoneSearchRuntimePort {
  function hiddenZoneSearchHandlerHostBase(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): HiddenZoneSearchActivationHandlerHost {
    return {
      state,
      legalAction,
      cards: {
        definitionFor: (cardId) => deps.definitionFor(state, cardId),
        isUniqueRunnerDefinitionInstalled: (definition) =>
          deps.isUniqueCard(definition) &&
          deps.hasInstalledUniqueCardDefinition(state, "runner", definition.id),
        runnerProgramUsesMemory: (cardId) =>
          deps.runnerProgramUsesMemory(state, cardId),
      },
      zones: {
        removeFromAllZones: (cardId) => deps.removeFromAllZones(state, cardId),
        addToGrip: (cardId) => state.runner.grip.push(cardId),
        trashRunnerInstalledCardToHeap: (cardId) =>
          deps.trashRunnerInstalledCardToHeap(state, cardId),
      },
      queueFoundGripInstall: (sourceCardId, targetCardIds, filter, chronicle) =>
        queueFoundGripInstall(
          state,
          legalAction,
          sourceCardId,
          targetCardIds,
          filter,
          chronicle,
        ),
      shuffleRunnerStack: (purpose) => shuffleRunnerStack(state, purpose),
      trashRunnerInstalledCardWithPrevention: (cardId, sourceDefinitionId) => {
        if (
          openRunnerInstalledTrashPreventionWindow(
            state,
            legalAction,
            [cardId],
            sourceDefinitionId,
          )
        )
          return true;
        resolveRunnerInstalledTrashImminentEvent(
          state,
          createRunnerInstalledTrashImminentEvent(
            state,
            [cardId],
            String(sourceDefinitionId),
          ),
          legalAction,
          [],
        );
        return false;
      },
      spendRunnerCredits: (amount) =>
        deps.spendCredits(state, "runner", amount),
      installRunnerProgramFromStackWithoutClick: (cardId) =>
        installRunnerProgramFromStackWithoutClick(state, cardId, legalAction, output),
      startRunnerProgramFreeMemoryChoice: (cardId, sourceCardId) =>
        startRunnerProgramFreeMemoryChoice(state, cardId, sourceCardId),
      availableRunnerProgramInstallCredits: () =>
        deps.availableRunnerProgramInstallCredits(state),
      runnerMemoryLimit: () => deps.runnerMemoryLimit(state),
      install: {
        quoteDirectStackInstallPrice:(cardId:CardInstanceId,kind:"normal"|"two_reserved_credits")=>kind==="normal"?(deps.definitionFor(state,cardId).installCost??0):runnerInstallCreditCost(state,cardId,deps.definitionFor(state,cardId)),
        canInstallRunnerProgramFromZone: (cardId, sourceZone, installCost) =>
          canInstallRunnerProgramFromZone(
            state,
            cardId,
            sourceZone,
            installCost,
          ),
        installRunnerProgramFromZoneWithoutClick: (
          cardId,
          sourceZone,
          installCost,
          selection,
        ) =>
          installRunnerProgramFromZoneWithoutClick(
            state,
            cardId,
            sourceZone,
            installCost,
            legalAction,
            selection,
            output,
          ),
        installRunnerProgramForFree: (cardId, options) =>
          installRunnerProgramForFree(state, cardId, legalAction, options, output),
        searchStackInstallTargets: (filter, installCost) =>
          deps.searchStackInstallTargets(
            hiddenZoneSearchActivationTargetHost(state),
            filter,
            installCost,
          ),
        temporaryProgramInstallableProgramIds: (sourceZone) =>
          deps.temporaryProgramInstallableProgramIds(
            hiddenZoneSearchActivationTargetHost(state),
            sourceZone,
          ),
        lookTopStackShowToCorpThenInstallMatchingTargets: (
          count,
          allowedTypes,
          installCost,
        ) =>
          deps.lookTopStackShowToCorpThenInstallMatchingTargets(
            hiddenZoneSearchActivationTargetHost(state),
            count,
            allowedTypes,
            installCost,
          ),
      },
    };
  }

  function hiddenZoneSearchActivationTargetHost(state: GameState) {
    return {
      state,
      cards: {
        definitionFor: (cardId: CardInstanceId) =>
          deps.definitionFor(state, cardId),
        isUniqueRunnerDefinitionInstalled: (definition: CardDefinition) =>
          deps.isUniqueCard(definition) &&
          deps.hasInstalledUniqueCardDefinition(state, "runner", definition.id),
      },
      install: {
        canInstallRunnerProgramFromZone: (
          cardId: CardInstanceId,
          sourceZone: "heap" | "stack",
          installCost: "normal" | "free" | "two_reserved_credits",
        ) =>
          canInstallRunnerProgramFromZone(
            state,
            cardId,
            sourceZone,
            installCost,
          ),
      },
      runnerMemoryLimit: () => deps.runnerMemoryLimit(state),
      shuffleRunnerStack: (purpose: RandomPurpose) =>
        shuffleRunnerStack(state, purpose),
    };
  }

  function hiddenZoneSearchChoiceHandlerHost(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): HiddenZoneSearchChoiceHandlerHost {
    if (!state.pendingChoice) throw new Error("Diese Choice ist nicht offen.");
    return {
      ...hiddenZoneSearchHandlerHostBase(state, legalAction, output),
      ...(output ? {output} : {}),
      choice: state.pendingChoice,
      playerAction,
    };
  }

  function hiddenZoneSearchActivationHandlerHost(
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): HiddenZoneSearchActivationHandlerHost {
    return hiddenZoneSearchHandlerHostBase(state, legalAction, output);
  }

  function completeHiddenZoneRunnerProgramInstall(
    state: GameState,
    cardId: CardInstanceId,
    definition: CardDefinition,
    instancePatch?: InstallSelection,
  ): void {
    const origin = captureRunnerInstallationOrigin(state, cardId);
    deps.removeFromAllZones(state, cardId);
    completeRunnerProgramRigInstall({
      state,
      cardId,
      definition,
      ...(instancePatch && { instancePatch }),
      usesMemory: true,
      mustInstance: (targetCardId) =>
        deps.mustInstance(state.cardInstances, targetCardId),
      setCardCounter: (targetCardId, counterType, amount) =>
        deps.setCardCounter(state, targetCardId, counterType, amount),
      addCardCounter: (targetCardId, counterType, amount) =>
        deps.addCardCounter(state, targetCardId, counterType, amount),
      shouldLoadLegacyRecurringCredits: deps.shouldLoadLegacyRecurringCredits,
    });
    recordRunnerReinstallation(state, cardId, definition, origin);
  }

  function installRunnerProgramFromStackWithoutClick(
    state: GameState,
    cardId: CardInstanceId,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ): boolean {
    if (!state.runner.stack.includes(cardId)) return false;
    const definition = deps.definitionFor(state, cardId);
    if (definition.type !== "program") return false;

    if (
      deps.availableRunnerProgramInstallCredits(state) <
      (definition.installCost ?? 0)
    )
      return false;
    if (
      state.runner.memoryUsed + (definition.memoryCost ?? 0) >
      deps.runnerMemoryLimit(state)
    )
      return false;

    deps.spendRunnerInstallCredits(
      state,
      definition.installCost ?? 0,
      "program",
    );
    completeHiddenZoneRunnerProgramInstall(state, cardId, definition);
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_install",
      undefined,
      undefined,
      output,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      installedProgramDefinitionId: definition.id,
      installCostPaid: definition.installCost ?? 0,
      runnerCreditsAfter: state.runner.credits,
    };
    return true;
  }

  function canInstallRunnerProgramFromZone(
    state: GameState,
    cardId: CardInstanceId,
    zone: "heap" | "stack",
    installCost: "normal" | "free" | "two_reserved_credits",
  ): boolean {
    const zoneIds = zone === "heap" ? state.runner.heap : state.runner.stack;
    if (!zoneIds.includes(cardId)) return false;
    const definition = deps.definitionFor(state, cardId);
    if (
      definition.type !== "program" ||
      programInstallTargets(state, definition).length === 0
    )
      return false;

    if (
      installCost !== "free" &&
      deps.availableRunnerProgramInstallCredits(state) <
        (installCost === "two_reserved_credits"
          ? Math.max(0, runnerInstallCreditCost(state, cardId, definition) - 2)
          : (definition.installCost ?? 0))
    )
      return false;
    return runnerProgramInstallMemoryReachable({
      memoryUsed: state.runner.memoryUsed,
      targetMemoryCost: definition.memoryCost ?? 0,
      memoryLimit: deps.runnerMemoryLimit(state),
      trashableMemoryCosts: state.runner.rig.programs.map((installedCardId) =>
        deps.runnerProgramUsesMemory(state, installedCardId)
          ? runnerInstalledProgramMemoryCost(
              state.cardInstances[installedCardId],
              deps.definitionFor(state, installedCardId),
            )
          : 0,
      ),
    });
  }

  function installRunnerProgramFromZoneWithoutClick(
    state: GameState,
    cardId: CardInstanceId,
    zone: "heap" | "stack",
    installCost: "normal" | "free" | "two_reserved_credits",
    legalAction: LegalAction,
    selection?: InstallSelection,
    output?: ChronicleOutputContext,
  ): boolean {
    if (!canInstallRunnerProgramFromZone(state, cardId, zone, installCost))
      return false;
    const definition = deps.definitionFor(state, cardId);
    if (selection || installCost === "two_reserved_credits")
      assertProgramInstallSelection(state, definition, selection ?? {});
    const fullCost =
      installCost === "two_reserved_credits"
        ? runnerInstallCreditCost(state, cardId, definition)
        : (definition.installCost ?? 0);
    const reservedPaid =
      installCost === "two_reserved_credits" ? Math.min(fullCost, 2) : 0;
    const costPaid = installCost === "free" ? 0 : fullCost - reservedPaid;
    if (costPaid > 0)
      deps.spendRunnerInstallCredits(state, costPaid, "program");
    completeHiddenZoneRunnerProgramInstall(
      state,
      cardId,
      definition,
      selection,
    );
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_install",
      undefined,
      undefined,
      output,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      installedProgramDefinitionId: definition.id,
      installedCardDefinitionId: definition.id,
      installedFromZone: zone === "heap" ? "runner_heap" : "runner_stack",
      installCostPaid: costPaid,
      ...(installCost === "two_reserved_credits"
        ? {
            runnerRecombinedReserveSpent: reservedPaid,
            runnerRecombinedReserveReturned: 2 - reservedPaid,
          }
        : {}),
      runnerCreditsAfter: state.runner.credits,
    };
    return true;
  }

  function startRunnerProgramFreeMemoryChoice(
    state: GameState,
    selectedProgramId: CardInstanceId,
    sourceCardId: CardInstanceId,
  ): boolean {
    const options = state.runner.rig.programs
      .filter((cardId) => deps.runnerProgramUsesMemory(state, cardId))
      .sort()
      .map((cardId) => {
        const definition = deps.definitionFor(state, cardId);
        return { id: `card_${cardId}`, label: definition.title, value: cardId };
      });
    if (options.length === 0) return false;
    state.pendingChoice = {
      choiceId: `runner_program_free_memory_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("runner.program_free_memory", {
        targetCardId: selectedProgramId,
        sourceCardId,
        stateVersion: state.stateVersion + 1,
      }),
      prompt: "MU freimachen",
      kind: "select_cards",
      options,
      minSelections: 1,
      maxSelections: options.length,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    return true;
  }

  function installRunnerProgramForFree(
    state: GameState,
    cardId: CardInstanceId,
    legalAction: LegalAction,
    options: {
      checkUnique?: boolean;
      typeError?: string;
      memoryError?: string;
    } = {},
    output?: ChronicleOutputContext,
  ): CardInstanceId {
    const definition = deps.definitionFor(state, cardId);
    if (definition.type !== "program")
      throw new Error(
        options.typeError ??
          "Die temporaere Programminstallation darf nur Programme installieren.",
      );

    if (
      state.runner.memoryUsed + (definition.memoryCost ?? 0) >
      deps.runnerMemoryLimit(state)
    )
      throw new Error(
        options.memoryError ??
          "Nicht genug Memory fuer die temporaere Programminstallation.",
      );
    completeHiddenZoneRunnerProgramInstall(state, cardId, definition);
    deps.executeCardImplementationLifecycleEffects(
      deps.cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      cardId,
      "on_install",
      undefined,
      undefined,
      output,
    );
    return cardId;
  }

  function shuffleRunnerStack(state: GameState, purpose: RandomPurpose): void {
    const result = deps.shuffleRunnerStackAndRefreshZones({
      stack: state.runner.stack,
      cardInstances: state.cardInstances,
      shuffle: (stack) => deps.shuffleStateIds(state, stack, purpose),
    });
    state.runner.stack = result.shuffledStack;
  }

  function revealCorpRdTop(state: GameState, legalAction: LegalAction): void {
    const cardId = state.corp.rd[0];
    if (!cardId) throw new Error("R&D ist leer.");
    const definition = deps.definitionFor(state, cardId);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      hiddenZoneAction: "v1911_corp_reveal_rd_top",
      publicRevealKind: "reveal",
      publicRevealDefinitionId: definition.id,
    };
  }

  return {
    canInstallRunnerProgramFromZone,
    hiddenZoneSearchActivationHandlerHost,
    hiddenZoneSearchActivationTargetHost,
    hiddenZoneSearchChoiceHandlerHost,
    hiddenZoneSearchHandlerHostBase,
    installRunnerProgramForFree,
    installRunnerProgramFromStackWithoutClick,
    installRunnerProgramFromZoneWithoutClick,
    revealCorpRdTop,
    shuffleRunnerStack,
    startRunnerProgramFreeMemoryChoice,
  };
}
