import { archiveServiceMarkerCount, ARCHIVE_SERVICE_REMOVAL, assertArchiveServiceRule } from "../state/archive-service";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  CorpServer,
  CounterType,
  GameState,
  LegalAction,
  ServerId,
  Side,
} from "@netgrid/shared";
import type { ActiveNewDataFortCreationLock } from "../turn/corp-data-fort-lock";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import type { CardRunnerUtilityLongtailImplementation } from "../../ability-engine/definition-types";
import { persistentFortCounterExpose } from "../mechanics/fort-counter-exposure";
import {
  appendCounterThresholdVisibilityEnded,
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { counterThresholdDeactivated } from "../counters/counter-thresholds";

export type CounterUtilityTriggerExecutionHost = {
  state: GameState;
  actions: {
    spendClick: (state: GameState, side: Side) => void;
    spendClicks: (state: GameState, side: Side, amount: number) => void;
  };
  cards: {
    definitionFor: (state: GameState, cardId: CardInstanceId) => CardDefinition;
    runnerUtilityLongtailKindForCard: (
      state: GameState,
      cardId: CardInstanceId,
    ) => string | undefined;
    runnerUtilityLongtailImplementationForCard: (
      state: GameState,
      cardId: CardInstanceId,
    ) => CardRunnerUtilityLongtailImplementation | undefined;
  };
  credits: {
    spend: (state: GameState, side: Side, amount: number) => void;
  };
  counters: {
    cardCounter: (
      state: GameState,
      cardId: CardInstanceId,
      counterType: CounterType,
    ) => number;
    spendCardCounter: (
      state: GameState,
      cardId: CardInstanceId,
      counterType: CounterType,
      amount: number,
    ) => void;
    spyCountersForServer: (
      state: GameState,
      serverId: Exclude<ServerId, "new_remote">,
    ) => number;
    traceCounterEffectDefinitionFor: (counterType: unknown) =>
      | {
          counterType: CounterType;
          removeCost?: number;
          sourceDefinitionId: CardDefinitionId;
        }
      | undefined;
  };
  runner: {
    ensureTurnFlags: (
      state: GameState,
    ) => NonNullable<GameState["runnerTurnFlags"]>;
    trashInstalledCardToHeap: (
      state: GameState,
      cardId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
  };
  servers: {
    mustServer: (state: GameState, serverId: string) => CorpServer;
    publicServerLabel: (
      state: GameState,
      serverId: Exclude<ServerId, "new_remote">,
    ) => string | undefined;
  };
  dataFort: {
    newDataFortCreationLockForSource: (
      state: GameState,
      cardId: CardInstanceId,
    ) => ActiveNewDataFortCreationLock | undefined;
  };
};

export type CounterUtilityTriggerExecutionResult = {
  handled: boolean;
  actionType?: LegalAction["type"];
};

export function handleCounterUtilityTriggerExecution(
  host: CounterUtilityTriggerExecutionHost,
  legalAction: LegalAction,
): CounterUtilityTriggerExecutionResult {
  if (legalAction.type !== "trigger_ability") return { handled: false };

  if (
    legalAction.payload?.corpAbility ===
    "trash_new_data_fort_creation_lock_source"
  ) {
    resolveCorpTrashNewDataFortCreationLockSource(host, legalAction);
    return handled(legalAction);
  }
  if (
    legalAction.payload?.runnerUtilityAbility ===
    "optional_extra_action_with_delayed_damage"
  ) {
    resolveOptionalExtraActionWithDelayedDamage(host, legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.corpAbility === ARCHIVE_SERVICE_REMOVAL) {
    const { state } = host;
    const service = state.archiveService;
    const markers = archiveServiceMarkerCount(state);
    if (!service || !markers || legalAction.side !== "corp" || legalAction.source !== "game_rule" ||
        state.timingPoint !== "corp_action.main" || state.activeSide !== "corp" ||
        legalAction.payload.serverId !== "archives" ||
        legalAction.payload.archiveServiceMarkersBefore !== markers ||
        legalAction.payload.sourceDefinitionId !== service.sourceDefinitionId ||
        legalAction.costs.length !== 1 ||
        legalAction.costs[0]?.clicks !== service.rule.corpRemovalClicks ||
        legalAction.costs[0]?.credits !== service.rule.corpRemovalCredits ||
        state.corp.clicks < service.rule.corpRemovalClicks ||
        corpGeneralCreditAvailability(state) < service.rule.corpRemovalCredits)
      throw Error("archive_service_remove_unbound");
    assertArchiveServiceRule(service.rule);
    host.actions.spendClicks(state,"corp",service.rule.corpRemovalClicks);
    host.credits.spend(state,"corp",service.rule.corpRemovalCredits);
    if (markers === 1) delete state.archiveService;
    else service.markers--;
    return handled(legalAction);
  }
  if (legalAction.payload?.corpAbility === "remove_spy_counter") {
    resolveCorpRemoveSpyCounter(host, legalAction);
    return handled(legalAction);
  }
  if (legalAction.payload?.runnerAbility === "remove_runner_trace_counter") {
    resolveRemoveRunnerTraceCounter(host, legalAction);
    return handled(legalAction);
  }

  return { handled: false };
}

function resolveOptionalExtraActionWithDelayedDamage(
  host: CounterUtilityTriggerExecutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf diese Zusatzaktion nutzen.");
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  if (!state.runner.rig.resources.includes(sourceCardId))
    throw new Error("Die Quelle der Zusatzaktion ist nicht installiert.");
  const implementation = host.cards.runnerUtilityLongtailImplementationForCard(
    state,
    sourceCardId,
  );
  if (implementation?.kind !== "optional_extra_action_with_delayed_damage")
    throw new Error("Die Zusatzaktion passt nicht zur Quelle.");
  if (
    implementation.extraActions <= 0 ||
    implementation.damageAmount <= 0 ||
    implementation.damageTiming !== "end_of_turn" ||
    implementation.limit !== "once_per_turn_per_source"
  )
    throw new Error("Die Zusatzaktions-Parameter sind ungueltig.");
  const flags = host.runner.ensureTurnFlags(state);
  const limitKey = implementation.kind;
  const used = flags.abilityUsedSourceIdsByLimitKey?.[limitKey] ?? [];
  if (used.includes(sourceCardId))
    throw new Error("Diese Zusatzaktion wurde in diesem Zug bereits genutzt.");
  state.runner.clicks += implementation.extraActions;
  flags.abilityUsedSourceIdsByLimitKey = {
    ...(flags.abilityUsedSourceIdsByLimitKey ?? {}),
    [limitKey]: [...used, sourceCardId].sort(),
  };
  flags.delayedEndTurnEffects = [
    ...(flags.delayedEndTurnEffects ?? []),
    {
      sourceCardInstanceId: sourceCardId,
      sourceDefinitionId: host.cards.definitionFor(state, sourceCardId).id,
      abilityKey: implementation.kind,
      kind: "damage" as const,
      damageType: implementation.damageType,
      amount: implementation.damageAmount,
      preventable: implementation.preventable,
    },
  ].sort((a, b) =>
    `${a.abilityKey}:${a.sourceCardInstanceId}`.localeCompare(
      `${b.abilityKey}:${b.sourceCardInstanceId}`,
    ),
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: host.cards.definitionFor(state, sourceCardId).id,
    gainedActions: implementation.extraActions,
    runnerClicksAfter: state.runner.clicks,
    delayedDamageDueAtEndOfTurn: true,
    damageCannotBePrevented: implementation.preventable === false,
    damageType: implementation.damageType,
    damageAmount: implementation.damageAmount,
    abilityLimitKey: limitKey,
  };
}

function resolveCorpRemoveSpyCounter(
  host: CounterUtilityTriggerExecutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf Spy-Counter entfernen.");
  const serverId = String(legalAction.payload?.serverId ?? "") as Exclude<
    ServerId,
    "new_remote"
  >;
  const server = host.servers.mustServer(state, serverId);
  const implementation = persistentFortCounterExpose;
  if (host.counters.spyCountersForServer(state, server.id) <= 0)
    throw new Error("In diesem Fort liegt kein Spy-Counter.");
  if (
    clickCostForAction(legalAction) !==
      implementation.corpRemoveAbility.clicks ||
    creditCostForAction(legalAction) !==
      implementation.corpRemoveAbility.credits
  )
    throw new Error(
      "Spy-Counter entfernen hat nicht mehr die festgelegten Kosten.",
    );
  if (
    corpGeneralCreditAvailability(state) <
    implementation.corpRemoveAbility.credits
  )
    throw new Error(
      "Spy-Counter entfernen benötigt ausreichend nicht zweckgebundene Credits.",
    );
  host.actions.spendClicks(
    state,
    "corp",
    implementation.corpRemoveAbility.clicks,
  );
  host.credits.spend(state, "corp", implementation.corpRemoveAbility.credits);
  const countersBefore = host.counters.spyCountersForServer(state, server.id);
  state.spyCountersByServer = {
    ...(state.spyCountersByServer ?? {}),
    [server.id]: Math.max(
      0,
      countersBefore - implementation.corpRemoveAbility.amount,
    ),
  };
  const countersAfter = host.counters.spyCountersForServer(state, server.id);
  appendPublicCounterMutation(
    legalAction,
    publicCounterMutation({
      operation: "remove",
      counterType: implementation.counter.type,
      scope: { kind: "server", serverId: server.id },
      before: countersBefore,
      after: countersAfter,
    }),
  );
  if (
    counterThresholdDeactivated(
      countersBefore,
      countersAfter,
      implementation.exposure.threshold,
    )
  ) {
    appendCounterThresholdVisibilityEnded(legalAction, {
      counterType: implementation.counter.type,
      scope: { kind: "server", serverId: server.id },
      activeAtOrAbove: implementation.exposure.threshold,
      before: countersBefore,
      after: countersAfter,
      cards: [
        ...server.root.map((cardId, index) => ({
          definitionId: host.cards.definitionFor(state, cardId).id,
          serverId: server.id,
          area: "root" as const,
          positionKey: `root:${index}`,
        })),
        ...server.ice.map((cardId, index) => ({
          definitionId: host.cards.definitionFor(state, cardId).id,
          serverId: server.id,
          area: "ice" as const,
          positionKey: `ice:${index}`,
        })),
      ],
    });
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    serverId: server.id,
    serverLabel: host.servers.publicServerLabel(state, server.id) ?? server.id,
    counterType: implementation.counter.type,
    removedCounterAmount: implementation.corpRemoveAbility.amount,
    remainingCounters: countersAfter,
    removedSpyCounter: true,
    corpCreditsAfter: state.corp.credits,
  };
}

function resolveCorpTrashNewDataFortCreationLockSource(
  host: CounterUtilityTriggerExecutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf diese Lock-Quelle trashen.");
  const sourceCardId = String(
    legalAction.payload?.cardId ?? "",
  ) as CardInstanceId;
  if (!state.runner.rig.resources.includes(sourceCardId))
    throw new Error(
      "Die Lock-Quelle ist nicht als Runner-Resource installiert.",
    );
  const lock = host.dataFort.newDataFortCreationLockForSource(
    state,
    sourceCardId,
  );
  if (!lock)
    throw new Error(
      "Diese Resource erzeugt aktuell keinen Data-Fort-Creation-Lock.",
    );
  const cost = lock.modifier.corpTrashSourceCost;
  if (lock.modifier.corpTrashSourceCannotBePrevented !== true)
    throw Error("corp_lock_trash_prevention_contract_missing");
  if (
    clickCostForAction(legalAction) !== cost.clicks ||
    creditCostForAction(legalAction) !== cost.credits
  )
    throw new Error("Die Lock-Quelle hat nicht die erwarteten Trash-Kosten.");
  if (
    state.corp.clicks < cost.clicks ||
    corpGeneralCreditAvailability(state) < cost.credits
  )
    throw new Error("Die Korp kann die Trash-Kosten nicht bezahlen.");
  host.actions.spendClicks(state, "corp", cost.clicks);
  host.credits.spend(state, "corp", cost.credits);
  host.runner.trashInstalledCardToHeap(state, sourceCardId, legalAction);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: lock.sourceDefinitionId,
    trashedCardDefinitionId: lock.sourceDefinitionId,
    trashCostPaid: cost.credits,
    newDataFortCreationLockRemoved: true,
    trashCannotBePrevented: true,
    corpCreditsAfter: state.corp.credits,
  };
}

function resolveRemoveRunnerTraceCounter(
  host: CounterUtilityTriggerExecutionHost,
  legalAction: LegalAction,
): void {
  const { state } = host;
  if (legalAction.side !== "runner")
    throw new Error("Nur der Runner darf Runner-Trace-Counter entfernen.");
  if (legalAction.payload?.cardId !== state.runner.identity)
    throw new Error("Trace-Counter liegen auf der Runner-Identitaet.");
  const counterType = legalAction.payload?.counterType;
  const counterEffect =
    host.counters.traceCounterEffectDefinitionFor(counterType);
  if (!counterEffect || counterEffect.removeCost === undefined)
    throw new Error("Dieser Runner-Trace-Counter ist nicht entfernbar.");
  const removeAmount = Number(legalAction.payload?.removeCounterAmount ?? 0);
  if (!Number.isInteger(removeAmount) || removeAmount !== 1)
    throw new Error("Es kann genau ein Runner-Trace-Counter entfernt werden.");
  const cost = Number(legalAction.payload?.counterRemoveCreditCost ?? 0);
  if (!Number.isInteger(cost) || cost !== counterEffect.removeCost)
    throw new Error("Der Counter verlangt den aktuellen Entfernen-Betrag.");
  if (
    host.counters.cardCounter(
      state,
      state.runner.identity,
      counterEffect.counterType,
    ) < 1
  )
    throw new Error("Es ist kein passender Counter vorhanden.");
  const countersBefore = host.counters.cardCounter(
    state,
    state.runner.identity,
    counterEffect.counterType,
  );
  host.actions.spendClick(state, "runner");
  host.credits.spend(state, "runner", counterEffect.removeCost);
  host.counters.spendCardCounter(
    state,
    state.runner.identity,
    counterEffect.counterType,
    1,
  );
  const countersAfter = host.counters.cardCounter(
    state,
    state.runner.identity,
    counterEffect.counterType,
  );
  appendPublicCounterMutation(
    legalAction,
    publicCounterMutation({
      operation: "remove",
      counterType: counterEffect.counterType,
      scope: {
        kind: "public_card",
        side: "runner",
        cardInstanceId: state.runner.identity,
      },
      before: countersBefore,
      after: countersAfter,
    }),
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    sourceDefinitionId: counterEffect.sourceDefinitionId,
    counterType: counterEffect.counterType,
    paidCredits: cost,
    removedCounterAmount: 1,
    remainingCounters: countersAfter,
    runnerCreditsAfter: state.runner.credits,
  };
}

function clickCostForAction(legalAction: LegalAction): number {
  return legalAction.costs.reduce(
    (sum, cost) =>
      sum + (Number.isInteger(cost.clicks) && cost.clicks ? cost.clicks : 0),
    0,
  );
}

function creditCostForAction(legalAction: LegalAction): number {
  return legalAction.costs.reduce(
    (sum, cost) =>
      sum + (Number.isInteger(cost.credits) && cost.credits ? cost.credits : 0),
    0,
  );
}

function handled(
  legalAction: LegalAction,
): CounterUtilityTriggerExecutionResult {
  return { handled: true, actionType: legalAction.type };
}
