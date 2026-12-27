import { bindChoiceSource, readChoiceBindings } from "@netgrid/shared";
import { applyRunnerScoreLicense } from "../install/runner-agenda-score-license";
import type { DistributeAdvancementCountersEffectImplementation } from "../../ability-engine/definition-types";
import { quoteAdvancementDistribution } from "../../mechanics/advancement-distribution";
import { placeAdvancementCounters } from "../counters/place-advancement-counters";
import { assertAdvancementDistributionBinding } from "../choices/advancement-distribution-binding";
import {
  advancementTargetIds,
  isInstalledCorpCardAdvanceable,
} from "../../mechanics/corp-development";
import type {
  RuntimeDeps,
  GameState,
  LegalAction,
  PlayerAction,
  ChoiceRequest,
  CardDefinitionId,
  CardInstanceId,
} from "./runtime-shared";

export function createTurnCorpRuntime(
  deps: RuntimeDeps,
): import("./turn-corp-runtime-port").TurnCorpRuntimePort {
  const advanceableInstalledCardTargets = advancementTargetIds;

  type AdvancementDistributionOption = {
    id: string;
    label: string;
    publicLabel: string;
    value: string;
    metadata: NonNullable<ChoiceRequest["options"][number]["metadata"]>;
  };
  function advancementPlacementMetadata(
    state: GameState,
    targetId: CardInstanceId,
    amount: number,
  ) {
    const server = state.corp.servers.find((s) => s.root.includes(targetId));
    if (!server) throw Error("advancement_placement_location_missing");
    const definition = deps.definitionFor(state, targetId);
    return {
      definitionId: definition.id,
      title: definition.title,
      amount,
      serverId: server.id,
      rootPosition: server.root.indexOf(targetId) + 1,
    };
  }

  function advancementDistributionOptions(
    state: GameState,
    effect: DistributeAdvancementCountersEffectImplementation,
    sourceServerId?: Exclude<import("@netgrid/shared").ServerId, "new_remote">,
  ) {
    return quoteAdvancementDistribution(
      state,
      effect,
      sourceServerId ? { sourceServerId } : {},
    ).placements.map((placements) => {
      const label = placements.length
        ? placements
            .map(([id, n]) => `${n} auf ${deps.definitionFor(state, id).title}`)
            .join(", ")
        : "Keine Advancement-Counter legen";
      return {
        id: placements.length
          ? `placement_${placements.map(([id, n]) => `${deps.sanitizeId(id)}_${n}`).join("_")}`
          : "placement_none",
        label,
        publicLabel: label,
        value: placements.length
          ? placements.map(([id, n]) => `${id}:${n}`).join("|")
          : "none",
        metadata: {
          ...(placements.length === 1
            ? {
                targetServerId: advancementPlacementMetadata(
                  state,
                  placements[0]![0],
                  placements[0]![1],
                ).serverId,
              }
            : {}),
          placements: placements.map(([id, n]) =>
            advancementPlacementMetadata(state, id, n),
          ),
        },
      };
    });
  }

  function startCardImplementationAdvancementDistributionChoice(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    effect: DistributeAdvancementCountersEffectImplementation,
    sourceAbilityId: number,
    effectIndex: number,
    sourceServerId?: Exclude<import("@netgrid/shared").ServerId, "new_remote">,
  ): { publicPayload?: Record<string, string | number | boolean> } {
    const options = advancementDistributionOptions(
      state,
      effect,
      sourceServerId,
    );
    if (!options.length || state.pendingChoice)
      throw Error("advancement_distribution_unavailable");
    state.pendingChoice = {
      choiceId: `advancement_distribution_${state.stateVersion + 1}`,
      side: "corp",
      source: bindChoiceSource("p3_34.distribute_advancement", {
        sourceDefinitionId,
        sourceCardId,
      }),
      prompt: "Advancement-Counter legen",
      presentationKey: "advancement_placement",
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: sourceDefinitionId,
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "private_to_side",
      continuation: {
        family: "corp_advancement_counter",
        mode: "place",
        sourceCapabilityId: sourceAbilityId,
        originActionId: legalAction.actionId,
        createdAtStateVersion: state.stateVersion + 1,
        ...(sourceServerId ? { sourceServerId } : {}),
      },
      advancementDistribution: {
        originActionId: legalAction.actionId,
        sourceAbilityId,
        effectIndex,
        ...(sourceServerId ? { sourceServerId } : {}),
        effect: {
          amount: effect.amount,
          distribution: effect.distribution,
          ...(effect.sameServerAsSource ? { sameServerAsSource: true } : {}),
          ...(effect.installedSinceTurnStart
            ? { installedSinceTurnStart: true }
            : {}),
        },
      },
    };
    assertAdvancementDistributionBinding(state, state.pendingChoice);
    legalAction.payload = {
      ...legalAction.payload,
      sourceDefinitionId,
      advancementCounterChoiceOpened: true,
      advancementCounterChoiceMode: effect.distribution,
      advancementCounterAmount: effect.amount,
      eligiblePlacementCount: options.length,
    };
    return { publicPayload: legalAction.payload };
  }

  function parseAdvancementDistributionValue(
    value: string,
  ): Array<[CardInstanceId, number]> {
    if (value === "none") return [];
    if (!value) throw Error("advancement_distribution_value_missing");
    return value.split("|").map((entry) => {
      const parts = entry.split(":");
      const amount = Number(parts[1]);
      if (
        parts.length !== 2 ||
        !parts[0] ||
        !Number.isSafeInteger(amount) ||
        amount <= 0
      )
        throw Error("advancement_distribution_value_invalid");
      return [parts[0] as CardInstanceId, amount];
    });
  }

  function resolveCardImplementationAdvancementDistributionChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      choice.side !== "corp" ||
      legalAction.side !== "corp" ||
      choice.stateVersion !== state.stateVersion ||
      legalAction.payload?.choiceId !== choice.choiceId
    )
      throw Error("advancement_distribution_choice_binding_invalid");
    const effect = assertAdvancementDistributionBinding(state, choice);
    const selected = deps.selectedChoiceIds(playerAction.selectedChoices);
    const option = choice.options.find(
      (o) => o.id === selected[0] && o.selectable !== false,
    );
    if (selected.length !== 1 || !option || typeof option.value !== "string")
      throw Error("advancement_distribution_selection_invalid");
    const placements = parseAdvancementDistributionValue(option.value);
    const sourceCardId = choice.sourceCardInstanceId!;
    const sourceDefinitionId = choice.sourceCardDefinitionId!;
    placeAdvancementCounters(
      state,
      legalAction,
      {
        sourceCardId,
        sourceDefinitionId,
        ...(choice.advancementDistribution?.sourceServerId
          ? { sourceServerId: choice.advancementDistribution.sourceServerId }
          : {}),
      },
      effect,
      placements,
    );
    legalAction.payload = {
      ...legalAction.payload,
      sourceDefinitionId,
      cardId: sourceCardId,
      v1919OperationAbility: "add_advancement_counters",
      advancementCounterChoiceResolved: true,
      advancementCounterChoiceMode: effect.distribution,
      advancementCountersAdded: placements.reduce((sum, [, n]) => sum + n, 0),
      addedAdvancementCounters: placements.reduce((sum, [, n]) => sum + n, 0),
      targetCount: placements.length,
      advancementCounterTargetCardIds: placements.map(([id]) => id).join(","),
      targetCardDefinitionIds: placements
        .map(([id]) => deps.definitionFor(state, id).id)
        .join(","),
      advancementCounterDistribution: placements
        .map(([id, n]) => `${deps.sanitizeId(id)}:${n}`)
        .join(","),
    };
    delete state.pendingChoice;
  }

  function movableAdvancementSourceIds(state: GameState): CardInstanceId[] {
    return state.corp.servers
      .slice()
      .sort((left, right) => left.id.localeCompare(right.id))
      .flatMap((server) =>
        server.root
          .slice()
          .sort()
          .filter((cardId) => {
            const instance = state.cardInstances[cardId];
            return Boolean(instance && instance.advancementCounters > 0);
          }),
      );
  }

  function moveAdvancementOptions(
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceMode: "chosen_card" | "source_card",
    maxAmount: number | "all",
    minimumAmount: 0 | 1 = 1,
  ): AdvancementDistributionOption[] {
    const sourceIds =
      sourceMode === "source_card"
        ? [sourceCardId]
        : movableAdvancementSourceIds(state);
    const targetIds = advanceableInstalledCardTargets(state);
    const options: AdvancementDistributionOption[] =
      minimumAmount === 0
        ? [
            {
              id: "move_no_advancement_counters",
              label: "Keine Advancement-Counter bewegen",
              publicLabel: "Keine Advancement-Counter bewegen",
              value: "none|none|0",
              metadata: { placements: [] },
            },
          ]
        : [];
    for (const fromId of sourceIds) {
      const fromInstance = state.cardInstances[fromId];
      if (!fromInstance || fromInstance.advancementCounters <= 0) continue;
      const cappedAmount =
        maxAmount === "all"
          ? Math.floor(fromInstance.advancementCounters)
          : Math.min(Math.floor(fromInstance.advancementCounters), maxAmount);
      if (cappedAmount <= 0) continue;
      for (const toId of targetIds) {
        if (toId === fromId) continue;
        for (let amount = 1; amount <= cappedAmount; amount += 1) {
          const fromTitle = deps.definitionFor(state, fromId).title;
          const toTitle = deps.definitionFor(state, toId).title;
          const label = `${amount} Advancement-Counter von ${fromTitle} auf ${toTitle} bewegen`;
          options.push({
            id: `move_${deps.sanitizeId(fromId)}_${deps.sanitizeId(toId)}_${amount}`,
            label,
            publicLabel: label,
            value: `${fromId}|${toId}|${amount}`,
            metadata: {
              sourceTitle: fromTitle,
              sourceDefinitionId: deps.definitionFor(state, fromId).id,
              targetTitle: toTitle,
              targetDefinitionId: deps.definitionFor(state, toId).id,
              amount,
              placements: [],
            },
          });
        }
      }
    }
    return options;
  }

  function startCardImplementationMoveAdvancementChoice(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    sourceMode: "chosen_card" | "source_card",
    maxAmount: number | "all",
    minimumAmount: 0 | 1 = 1,
  ): { publicPayload?: Record<string, string | number | boolean> } {
    const options = moveAdvancementOptions(
      state,
      sourceCardId,
      sourceMode,
      maxAmount,
      minimumAmount,
    );
    if (options.length === 0)
      throw new Error("Die Karte findet keine bewegbaren Advancement-Counter.");
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    state.pendingChoice = {
      choiceId: `p3_34_move_advancement_${state.stateVersion + 1}`,
      side: "corp",
      source: bindChoiceSource("p3_34.move_advancement", {
        sourceDefinitionId,
        sourceCardId,
        sourceMode,
        maxAmount,
        minimumAmount,
        stateVersion: state.stateVersion + 1,
      }),
      prompt: `${deps.definitionFor(state, sourceCardId).title}: Advancement-Counter bewegen`,
      presentationKey: "advancement_move",
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: sourceDefinitionId,
      continuation: {
        family: "corp_advancement_counter",
        mode: "move",
        originActionId: legalAction.actionId,
        createdAtStateVersion: state.stateVersion + 1,
      },
      kind: "select_option",
      options,
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId,
      advancementCounterMoveChoiceOpened: true,
      eligibleMoveCount: options.length,
    };
    return { publicPayload: legalAction.payload };
  }

  function resolveCardImplementationMoveAdvancementChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    const bindings = readChoiceBindings(
      choice?.source,
      "p3_34.move_advancement",
    );
    if (!choice || !bindings)
      throw new Error("Es ist keine Advancement-Move-Choice offen.");
    const selectedOptionId = deps.selectedChoiceIds(
      playerAction.selectedChoices,
    )[0];
    const selectedOption = choice.options.find(
      (option) => option.id === selectedOptionId,
    );
    if (!selectedOption || typeof selectedOption.value !== "string")
      throw new Error("Die Advancement-Move-Choice braucht eine Auswahl.");
    const {
      sourceDefinitionId,
      sourceCardId,
      sourceMode,
      maxAmount,
      minimumAmount,
    } = bindings;
    const [fromId, toId, rawAmount] = selectedOption.value.split("|");
    const amount = Number(rawAmount);

    if (
      sourceDefinitionId &&
      amount === 0 &&
      fromId === "none" &&
      toId === "none" &&
      minimumAmount === 0
    ) {
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        sourceDefinitionId,
        v1919OperationAbility: "move_advancement_counters",
        advancementCountersMoved: 0,
        movedAdvancementCounters: 0,
      };
      delete state.pendingChoice;
      return;
    }
    if (
      !sourceDefinitionId ||
      !sourceCardId ||
      !sourceMode ||
      maxAmount === undefined ||
      !fromId ||
      !toId ||
      !Number.isInteger(amount) ||
      amount <= 0
    )
      throw new Error("Die Advancement-Move-Choice ist ungueltig.");
    if (maxAmount !== "all" && amount > maxAmount)
      throw new Error("Die Advancement-Move-Choice bewegt zu viele Counter.");
    if (sourceMode === "source_card" && fromId !== sourceCardId)
      throw new Error(
        "Diese Karte darf nur eigene Advancement-Counter bewegen.",
      );
    if (fromId === toId)
      throw new Error(
        "Advancement-Counter muessen auf eine andere Karte wechseln.",
      );
    const fromInstance = state.cardInstances[fromId];
    if (!fromInstance || fromInstance.advancementCounters < amount)
      throw new Error("Die Quellkarte hat nicht genug Advancement-Counter.");
    if (!isInstalledCorpCardAdvanceable(state, toId as CardInstanceId))
      throw new Error("Das Ziel ist nicht advancebar installiert.");
    fromInstance.advancementCounters -= amount;
    const toInstance = deps.mustInstance(
      state.cardInstances,
      toId as CardInstanceId,
    );
    toInstance.advancementCounters += amount;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      sourceDefinitionId: sourceDefinitionId as CardDefinitionId,
      v1919OperationAbility: "move_advancement_counters",
      advancementCountersMoved: amount,
      movedAdvancementCounters: amount,
      advancementCounterSourceCardId: fromId,
      advancementCounterSourceDefinitionId: deps.definitionFor(
        state,
        fromId as CardInstanceId,
      ).id,
      advancementCounterTargetCardId: toId,
      advancementCounterTargetDefinitionId: deps.definitionFor(
        state,
        toId as CardInstanceId,
      ).id,
      advancementCounterSourceAfter: fromInstance.advancementCounters,
      advancementCounterTargetAfter: toInstance.advancementCounters,
    };
    delete state.pendingChoice;
  }

  function resolveCorpOperationAddAdvancementCounters(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const targets = advanceableInstalledCardTargets(state);
    if (targets.length === 0)
      throw new Error("Management Shake-Up findet keine advancebare Karte.");
    const placements: Record<CardInstanceId, number> = {};
    for (let index = 0; index < 3; index += 1) {
      const targetId = deps.mustArrayValue(
        targets,
        index % targets.length,
        "Management-Shake-Up-Ziel fehlt.",
      );
      placements[targetId] = (placements[targetId] ?? 0) + 1;
    }
    for (const [targetId, amount] of Object.entries(placements)) {
      deps.mustInstance(state.cardInstances, targetId).advancementCounters +=
        amount;
    }
    const targetCount = Object.keys(placements).length;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1919OperationAbility: "add_advancement_counters",
      addedAdvancementCounters: 3,
      targetCount,
      advancementCounterTargetCardIds: Object.keys(placements).join(","),
      advancementCounterDistribution: Object.entries(placements)
        .map(([targetId, amount]) => `${deps.sanitizeId(targetId)}:${amount}`)
        .join(","),
    };
  }

  function awardRunnerEventAgendaPoint(
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinitionId,
    sequenceCardId?: CardInstanceId,
  ): void {
    const cardId = sequenceCardId ?? String(legalAction.payload?.cardId ?? "");
    if (!cardId || !state.cardInstances[cardId])
      throw new Error("Die Event-Karte fuer Agenda-Punkt-Gewinn fehlt.");
    deps.removeFromAllZones(state, cardId);
    state.runner.scoreArea.push(cardId);
    state.cardInstances[cardId] = {
      ...deps.mustInstance(state.cardInstances, cardId),
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "scoreArea" },
    };
    deps.setCardCounter(state, cardId, "agenda", 1);
    applyRunnerScoreLicense(state, cardId, legalAction);
    // Sequence scoring is additional to the action that finished the run.
    // Its receipt must not replace the accessed agenda or its source.
    if (sequenceCardId !== undefined) return;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      scoredAsAgenda: true,
      sourceDefinitionId,
      gainedAgendaPoints: 1,
    };
  }

  return {
    advanceableInstalledCardTargets,
    isInstalledCorpCardAdvanceable,
    advancementDistributionOptions,
    startCardImplementationAdvancementDistributionChoice,
    parseAdvancementDistributionValue,
    resolveCardImplementationAdvancementDistributionChoice,
    movableAdvancementSourceIds,
    moveAdvancementOptions,
    startCardImplementationMoveAdvancementChoice,
    resolveCardImplementationMoveAdvancementChoice,
    resolveCorpOperationAddAdvancementCounters,
    awardRunnerEventAgendaPoint,
  };
}
