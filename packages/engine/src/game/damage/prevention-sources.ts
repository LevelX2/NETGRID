import { runnerAlreadyTookDamageTypeThisTurn } from "./known-damage-point-order";
import { runnerCorpTrashProhibition } from "../install/runner-corp-trash-prohibition";
import { cloneGameStateForAction } from "../apply-action-state";
import type {
  CardDefinition,
  CardInstanceId,
  CardType,
  ChoiceOption,
  EventModificationCandidate,
  EventModificationWindow,
  GameState,
  ImminentEvent,
  LegalAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import type {
  CardDamagePreventionSourceImplementation,
  CardTagPreventionSourceImplementation,
  CardTrashPreventionSourceImplementation,
} from "../../ability-engine/definition-types";
import {
  addRunnerFutureActionDebt,
  cardCounter,
  cardHasSubtype,
  corpAgendaPointTotal,
  definitionFor,
  ensureRunnerTurnFlags,
  hiddenRunnerResourceRevealPayload,
  mustInstance,
  numberPayload,
  runnerInstalledCardIds,
  sanitizeId,
  spendCardCounter,
  spendCredits,
  trashRunnerInstalledCardToHeap,
  returnRunnerInstalledCardToGrip,
  damageTypePayload,
} from "./damage-runtime-context";
import { trashTargetIdsFromEvent } from "./damage-event-resolution";
import { damagePreventionUsedThisTurn } from "../state/turn-flags-counters";
import { installedMicrotechBackupDriveIds } from "../state/microtech-backup";
import {
  availableRunnerRunCredits,
  availableRunnerRunCreditsWithoutSupport,
  spendRunnerRunCredits,
} from "../run/run-duration-payment";
import { runnerCostPenaltySupportCreditCapacity } from "../payment/runner-payment-support";

import { automaticTagAvoidanceCandidate } from "./automatic-tag-avoidance";

export function cybertechThinkTankBoostCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  if (
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    damageTypePayload(event) !== "meat"
  )
    return [];
  const candidates: EventModificationCandidate[] = [];
  for (const server of state.corp.servers
    .slice()
    .sort((left, right) => left.id.localeCompare(right.id))) {
    for (const cardId of server.root.slice().sort() as CardInstanceId[]) {
      const instance = state.cardInstances[cardId];
      const implementation = instance
        ? cardImplementationForDefinitionId(instance.definitionId)
        : undefined;
      const sourceText = String(event.payload.source ?? "");
      if (
        !instance?.rezzed ||
        instance.controller !== "corp" ||
        implementation?.corpUtility?.kind !== "meat_damage_boost" ||
        Math.floor(instance.advancementCounters ?? 0) <= 0 ||
        sourceText.includes(cardId) ||
        sourceText.split(/[:.]/).includes(String(instance.definitionId))
      )
        continue;
      candidates.push({
        candidateId: `cybertech_meat_damage_boost_${cardId}`,
        eventId: event.eventId,
        kind: "increase",
        controller: "corp",
        sourceRef: {
          kind: "card",
          instanceId: cardId,
          definitionId: instance.definitionId,
          label: "Meat-Damage-Boost",
        },
        priority: 80,
        visibility: "public",
        optional: true,
        increaseAmount: 1,
      });
    }
  }
  return candidates;
}

export function collectEventModificationCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  if (event.eventType === "damage") {
    const cybertech = cybertechThinkTankBoostCandidates(state, event);
    if (cybertech.length > 0) return cybertech;
    return collectDamagePreventionCandidates(state, event);
  }
  if (event.eventType === "add_tag") {
    const automatic = automaticTagAvoidanceCandidate(state, event);
    return automatic
      ? [automatic]
      : collectRuntimeTagPreventionCandidates(state, event);
  }
  if (event.eventType === "runner_installed_trash")
    return collectRuntimeTrashPreventionCandidates(state, event);
  return [];
}

// The boost stage is over, including when the Corp passed. A partial
// payment can offer more prevention, but cannot open another boost.
export function collectDamagePreventionCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  if (event.payload.cannotBePrevented === true) return [];
  const surcharge = event.payload.damagePreventionSurcharge;
  const paymentState =
    surcharge === undefined ? state : cloneGameStateForAction(state);
  if (surcharge !== undefined) {
    if (
      typeof surcharge !== "number" ||
      !Number.isSafeInteger(surcharge) ||
      surcharge <= 0
    )
      throw Error("damage_prevention_surcharge_quote_invalid");
    if (availableRunnerRunCreditsWithoutSupport({ state }) < surcharge)
      return [];
    spendRunnerRunCredits({ state: paymentState }, surcharge);
  }
  const runtime = collectRuntimeDamagePreventionCandidates(
    paymentState,
    event,
  );
  const harness = collectHarnessDamagePreventionCandidates(
    paymentState,
    event,
  );
  return [...runtime, ...harness].map((candidate) =>
    typeof surcharge === "number" &&
    candidate.kind === "prevent" &&
    candidate.controller === "runner"
      ? { ...candidate, damagePreventionSurcharge: surcharge }
      : candidate,
  );
}

export function collectRuntimeDamagePreventionCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  const amount = numberPayload(event, "amount");
  if (amount <= 0 || event.affectedSide !== "runner") return [];
  const installed = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ];
  const candidates: EventModificationCandidate[] = [];
  const runPool = state.run?.damagePreventionPool;
  if (runPool && runPool.remaining > 0) {
    const preventAmount = Math.min(
      amount,
      Math.max(0, Math.floor(runPool.remaining)),
    );
    if (preventAmount > 0) {
      candidates.push({
        candidateId: `run_damage_prevent_${runPool.sourceDefinitionId}_${preventAmount}`,
        eventId: event.eventId,
        kind: "prevent",
        controller: "runner",
        sourceRef: { kind: "game_rule", label: "Run damage prevention" },
        priority: 145,
        visibility: "hidden_info_barrier",
        optional: true,
        preventAmount,
        selectablePreventAmount: true,
      });
    }
  }
  for (const cardId of installed) {
    if (
      state.cancelledDamagePreventionSourceIdsUntilEndOfTurn?.includes(cardId)
    )
      continue;
    const definition = definitionFor(state, cardId);
    const cardImplementationPreventionSources =
      damagePreventionSourcesForDefinition(definition);
    if (cardImplementationPreventionSources.length > 0) {
      candidates.push(
        ...cardImplementationDamagePreventionCandidates(
          state,
          event,
          cardId,
          definition,
          cardImplementationPreventionSources,
        ),
      );
      continue;
    }
  }
  return candidates;
}

export function damagePreventionSourcesForDefinition(
  definition: CardDefinition,
): readonly CardDamagePreventionSourceImplementation[] {
  return (
    cardImplementationForDefinitionId(definition.id)?.damagePreventionSources ??
    []
  );
}

/** Exact current optional prices for maintenance modes and paid avoidance draws. */
export function currentMaintenancePreventionMetadata(
  state: GameState,
  candidate: EventModificationCandidate,
): ChoiceOption["metadata"] {
  const id = candidate.sourceRef.instanceId;
  if (!id || candidate.sourceRef.kind !== "card") return;
  const definition = definitionFor(state, id);
  const damage = cardImplementationDamagePreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (
    damage &&
    damagePreventionSourcesForDefinition(definition).some(
      (s) => s.additionalCost?.kind === "enter_maintenance",
    )
  ) {
    if (damage.cost.kind !== "credit")
      throw Error("maintenance_prevention_quote_cost_unsupported");
    return {
      sourceCardInstanceId: id,
      preventionSourceIndex: candidate.preventionSourceIndex!,
      creditCost: damage.cost.amount,
      ...(damage.additionalCost ? { maintenanceSourceCardId: id } : {}),
    };
  }
  const trash = cardImplementationTrashPreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (trash?.cost.kind === "credit") {
    return {
      sourceCardInstanceId: id,
      preventionSourceIndex: candidate.trashPreventionSourceIndex!,
      creditCost: trash.cost.amount,
      preventionPoolCreditCost:
        !state.runnerCostPenaltySupportWindow &&
        runnerCostPenaltySupportCreditCapacity(state) > 0
          ? 0
          : Math.max(
              0,
              trash.cost.amount -
                (availableRunnerRunCreditsWithoutSupport({ state }, id) -
                  state.runner.credits),
            ),
      ...(trash.additionalCost ? { maintenanceSourceCardId: id } : {}),
    };
  }
  if (trash?.cost.kind === "remove_source_counter" && trash.endRunOnPrevent) {
    return {
      sourceCardInstanceId: id,
      preventionSourceIndex: candidate.trashPreventionSourceIndex!,
      creditCost: 0,
      preventionPoolCreditCost: 0,
    };
  }
  const tag = cardImplementationTagPreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (tag?.onAvoid) {
    if (tag.cost.kind !== "trash_source")
      throw Error("tag_avoidance_followup_quote_cost_unsupported");
    return {
      sourceCardInstanceId: id,
      preventionSourceIndex: candidate.tagPreventionSourceIndex!,
      creditCost: 0,
      ...(tag.onAvoid.kind === "draw_cards"
        ? { tagAvoidanceDrawAmount: tag.onAvoid.amount }
        : { tagAvoidanceEndsRun: true as const }),
    };
  }
}

export function tagPreventionSourcesForDefinition(
  definition: CardDefinition,
): readonly CardTagPreventionSourceImplementation[] {
  return (
    cardImplementationForDefinitionId(definition.id)?.tagPreventionSources ?? []
  );
}

export function trashPreventionSourcesForDefinition(
  definition: CardDefinition,
): readonly CardTrashPreventionSourceImplementation[] {
  return (
    cardImplementationForDefinitionId(definition.id)?.trashPreventionSources ??
    []
  );
}

export function isRunnerHardwareDeckDefinition(
  definition: CardDefinition,
): boolean {
  return (
    definition.type === "hardware" &&
    (cardHasSubtype(definition, "deck") ||
      cardImplementationForDefinitionId(definition.id)?.hardwareDeck === true)
  );
}

function installedConnectionCosts(
  state: GameState,
  source: CardInstanceId,
): CardInstanceId[] {
  return state.runner.rig.resources.filter((id) => {
    const instance = state.cardInstances[id];
    return (
      id !== source &&
      instance?.controller === "runner" &&
      instance.faceup === true &&
      cardHasSubtype(definitionFor(state, id), "connection")
    );
  });
}

export function damagePreventionConnectionChoiceMetadata(
  state: GameState,
  candidate: EventModificationCandidate,
): NonNullable<ChoiceOption["metadata"]> {
  const id = candidate.damagePreventionTrashTargetId;
  if (!id) return {};
  const position = candidate.damagePreventionTrashTargetPosition;
  if (position === undefined)
    throw Error("damage_prevention_connection_cost_position_missing");
  return {
    targetCardInstanceId: id,
    targetDefinitionId: definitionFor(state, id).id,
    damagePreventionCostSourceDefinitionId: candidate.sourceRef.definitionId!,
    damagePreventionCostTargetPosition: position,
    damagePreventionTapsSource: true,
  };
}

export function cardImplementationDamagePreventionCandidates(
  state: GameState,
  event: ImminentEvent,
  cardId: CardInstanceId,
  definition: CardDefinition,
  sources: readonly CardDamagePreventionSourceImplementation[],
): EventModificationCandidate[] {
  const amount = numberPayload(event, "amount");
  const damageType = damageTypePayload(event);
  const candidates: EventModificationCandidate[] = [];
  sources.forEach((source, sourceIndex) => {
    if (
      source.kind !== "damage_prevention" ||
      source.application === "automatic" ||
      source.visibility !== "public" ||
      !source.damageTypes.includes(damageType)
    )
      return;
    if (!cardImplementationDamagePreventionSourceCanPay(state, cardId, source))
      return;
    const sourceAmount = source.amount === "all" ? amount : source.amount;
    const preventAmount =
      source.limit?.kind === "per_turn"
        ? Math.min(
            amount,
            Math.max(
              0,
              source.limit.amount - damagePreventionUsedThisTurn(state, cardId),
            ),
          )
        : Math.min(amount, sourceAmount);
    if (preventAmount <= 0) return;
    const costTargets =
      source.cost.kind === "trash_connection_and_tap_source"
        ? installedConnectionCosts(state, cardId)
        : [undefined];
    for (const costTarget of costTargets)
      candidates.push({
        candidateId: `card_implementation_damage_prevent_${sanitizeId(cardId)}_${sourceIndex}_${preventAmount}${costTarget ? `_${sanitizeId(costTarget)}` : ""}`,
        ...(costTarget
          ? {
              damagePreventionTrashTargetId: costTarget,
              damagePreventionTrashTargetPosition:
                state.runner.rig.resources.indexOf(costTarget) + 1,
            }
          : {}),
        eventId: event.eventId,
        kind: "prevent",
        controller: source.corpMayPayToBypass
          ? "corp"
          : source.corpMayCancelUntilEndOfTurn &&
              corpAgendaPointTotal(state) >=
                source.corpMayCancelUntilEndOfTurn.agendaPointCost
            ? "corp"
            : "runner",
        sourceRef: {
          kind: "card",
          instanceId: cardId,
          definitionId: definition.id,
          label: definition.title,
        },
        priority: source.priority,
        visibility: "hidden_info_barrier",
        optional: true,
        preventAmount,
        ...(source.amountMode === "up_to"
          ? { selectablePreventAmount: true }
          : {}),
        preventionSourceIndex: sourceIndex,
        ...(source.corpMayPayToBypass
          ? {
              bypassCostPerDamage: source.corpMayPayToBypass.costPerDamage,
              bypassPaymentSide: "corp" as const,
            }
          : {}),
      });
  });
  return candidates;
}

export function hasAutomaticDamagePrevention(
  state: GameState,
  event: ImminentEvent,
): boolean {
  if (
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    event.payload.cannotBePrevented === true ||
    numberPayload(event, "amount") <= 0
  )
    return false;
  const type = damageTypePayload(event);
  return runnerInstalledCardIds(state).some(
    (id) =>
      state.cardInstances[id]?.faceup &&
      damagePreventionSourcesForDefinition(definitionFor(state, id)).some(
        (source) =>
          source.application === "automatic" &&
          source.damageTypes.includes(type),
      ),
  );
}

/** Applies public passive shields without opening a prevent/pass window.
 * Per-definition budget keeps a replacement copy from shielding twice in one turn.
 * Both turn boundaries already clear the authoritative prevention usage map. */
export function applyAutomaticDamagePrevention(
  state: GameState,
  event: ImminentEvent,
  action?: LegalAction,
): void {
  if (
    event.eventType !== "damage" ||
    event.affectedSide !== "runner" ||
    event.payload.cannotBePrevented === true
  )
    return;
  const damageType = damageTypePayload(event);
  const shields = runnerInstalledCardIds(state)
    .slice()
    .sort()
    .flatMap((cardId) => {
      const card = state.cardInstances[cardId];
      if (!card?.faceup) return [];
      const definition = definitionFor(state, cardId);
      return damagePreventionSourcesForDefinition(definition).map(
        (source, index) => ({
          definition,
          source,
          index,
          card,
        }),
      );
    })
    .sort(
      (a, b) =>
        Number(a.source.leaveFirstDamagePointEachTurn === true) -
        Number(b.source.leaveFirstDamagePointEachTurn === true),
    );
  for (const { definition, source, index, card } of shields) {
    const incoming = numberPayload(event, "amount");
    if (incoming <= 0) return;
    if (
      source.application !== "automatic" ||
      !source.damageTypes.includes(damageType) ||
      (source.leaveFirstDamagePointEachTurn === true && card.maintenance)
    )
      continue;
    if (
      source.limit?.kind !== "per_turn" ||
      !Number.isSafeInteger(source.limit.amount) ||
      source.limit.amount <= 0 ||
      source.amount !== source.limit.amount ||
      source.cost.kind !== "none" ||
      source.visibility !== "public" ||
      source.amountMode ||
      source.activeOnlyDuring ||
      source.additionalCost ||
      source.corpMayPayToBypass ||
      source.corpMayCancelUntilEndOfTurn
    )
      throw Error("automatic_damage_prevention_source_invalid");
    const slot = `automatic.damage_prevention:${definition.id}:${index}`;
    const used = damagePreventionUsedThisTurn(state, slot);
    const firstPoint =
      source.leaveFirstDamagePointEachTurn === true &&
      !runnerAlreadyTookDamageTypeThisTurn(state, damageType)
        ? 1
        : 0;
    const prevented = Math.min(
      Math.max(0, incoming - firstPoint),
      Math.max(0, source.limit.amount - used),
    );
    if (!prevented) continue;
    const usage = (ensureRunnerTurnFlags(state).damagePreventionUsage ??= {});
    usage[slot] = used + prevented;
    event.payload = { ...event.payload, amount: incoming - prevented };
    if (action) {
      const payload = (action.payload ??= {});
      const entries =
        typeof payload.automaticDamagePrevention === "string"
          ? payload.automaticDamagePrevention
          : "";
      const receipt = [
        definition.id,
        damageType,
        prevented,
        source.limit.amount - usage[slot],
        incoming - prevented,
      ].join(":");
      payload.automaticDamagePrevention = entries
        ? `${entries},${receipt}`
        : receipt;
    }
  }
}

export function cardImplementationDamagePreventionSourceCanPay(
  state: GameState,
  cardId: CardInstanceId,
  source: CardDamagePreventionSourceImplementation,
): boolean {
  if (
    !runnerInstalledCardIds(state).includes(cardId) ||
    state.cardInstances[cardId]?.maintenance
  )
    return false;
  if (
    source.activeOnlyDuring === "own_run" &&
    (!state.run || state.activeSide !== "runner")
  )
    return false;
  if (
    source.additionalCost &&
    (source.additionalCost.kind !== "enter_maintenance" ||
      source.additionalCost.amount !== 1 ||
      !canPayMaintenanceEntryCost(state, cardId))
  )
    return false;
  if (source.cost.kind === "none") return true;
  if (source.cost.kind === "trash_source") return true;
  if (source.cost.kind === "tap_source")
    return state.cardInstances[cardId]?.tapped !== true;
  if (source.cost.kind === "trash_connection_and_tap_source")
    return (
      state.cardInstances[cardId]?.tapped !== true &&
      installedConnectionCosts(state, cardId).length > 0
    );
  if (source.cost.kind === "credit_and_tap_source")
    return (
      state.runner.credits >= source.cost.amount &&
      state.cardInstances[cardId]?.tapped !== true
    );
  if (source.cost.kind === "credit")
    return state.runner.credits >= source.cost.amount;
  return (
    cardCounter(state, cardId, source.cost.counterType) >= source.cost.amount
  );
}

export function collectRuntimeTagPreventionCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  const amount = numberPayload(event, "amount");
  if (amount <= 0 || event.affectedSide !== "runner") return [];
  const candidates: EventModificationCandidate[] = [];
  for (const cardId of runnerInstalledCardIds(state)) {
    const definition = definitionFor(state, cardId);
    const sources = tagPreventionSourcesForDefinition(definition);
    sources.forEach((source, sourceIndex) => {
      if (
        source.kind !== "avoid_tag" ||
        source.visibility !== "public" ||
        !cardImplementationTagPreventionSourceCanPay(state, cardId, source)
      )
        return;
      candidates.push({
        candidateId: `card_implementation_avoid_tag_${sanitizeId(cardId)}_${sourceIndex}`,
        eventId: event.eventId,
        kind: "avoid",
        controller: "runner",
        sourceRef: {
          kind: "card",
          instanceId: cardId,
          definitionId: definition.id,
          label: definition.title,
        },
        priority: source.priority,
        visibility: "hidden_info_barrier",
        optional: true,
        preventedTags: Math.min(amount, source.amount),
        tagPreventionSourceIndex: sourceIndex,
      });
    });
  }
  return candidates;
}

export function collectRuntimeTrashPreventionCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  const targetIds = trashTargetIdsFromEvent(event).filter(
    (id) => !runnerCorpTrashProhibition(state, id, event.controller),
  );
  if (targetIds.length === 0 || event.affectedSide !== "runner") return [];
  const candidates: EventModificationCandidate[] = [];
  const programTargets = targetIds.filter(
    (targetId) =>
      state.runner.rig.programs.includes(targetId) &&
      definitionFor(state, targetId).type === "program",
  );
  for (const sourceCardId of installedMicrotechBackupDriveIds(state)) {
    if (programTargets.length === 0) break;
    const definition = definitionFor(state, sourceCardId);
    candidates.push({
      candidateId: `microtech_backup_drive_${sanitizeId(sourceCardId)}`,
      eventId: event.eventId,
      kind: "interrupt",
      controller: "runner",
      sourceRef: {
        kind: "card",
        instanceId: sourceCardId,
        definitionId: definition.id,
        label: definition.title,
      },
      priority: 117,
      visibility: "hidden_info_barrier",
      optional: true,
      microtechBackupTargetIds: programTargets,
    });
  }
  for (const cardId of runnerInstalledCardIds(state)) {
    const definition = definitionFor(state, cardId);
    const sources = trashPreventionSourcesForDefinition(definition);
    sources.forEach((source, sourceIndex) => {
      if (
        source.kind !== "prevent_installed_card_trash" ||
        source.visibility !== "public" ||
        !trashPreventionMatchesEvent(state, source, event) ||
        !cardImplementationTrashPreventionSourceCanPay(state, cardId, source)
      )
        return;
      const protectedTargets = targetIds.filter((targetId) =>
        cardImplementationTrashPreventionProtectsTarget(
          state,
          cardId,
          source,
          targetId,
        ),
      );
      const preventedTrashTargetIds = protectedTargets;
      if (preventedTrashTargetIds.length === 0) return;
      candidates.push({
        candidateId: `card_implementation_prevent_trash_${sanitizeId(cardId)}_${sourceIndex}_${preventedTrashTargetIds.length}`,
        eventId: event.eventId,
        kind: "prevent",
        controller: "runner",
        sourceRef: {
          kind: "card",
          instanceId: cardId,
          definitionId: definition.id,
          label: definition.title,
        },
        priority: source.priority,
        visibility: "hidden_info_barrier",
        optional: true,
        preventedTrashTargetIds,
        selectablePreventTrashTargets:
          source.mode === "one_card" ||
          source.mode === "one_or_more_simultaneous",
        ...(source.mode === "one_card" ? { maxPreventedTrashTargets: 1 } : {}),
        trashPreventionSourceIndex: sourceIndex,
      });
    });
  }
  return candidates;
}

export function cardImplementationTagPreventionSourceCanPay(
  state: GameState,
  cardId: CardInstanceId,
  source: CardTagPreventionSourceImplementation,
): boolean {
  if (
    !runnerInstalledCardIds(state).includes(cardId) ||
    state.cardInstances[cardId]?.maintenance
  )
    return false;
  if (
    (source.activeOnlyDuring === "own_run" &&
      (!state.run || state.activeSide !== "runner")) ||
    (source.activeOnlyDuring === "during_run" && !state.run)
  )
    return false;
  if (source.cost.kind === "trash_source") return true;
  if (source.cost.kind === "credit_and_trash_source")
    return state.runner.credits >= source.cost.amount;
  if (source.cost.kind === "credit_and_tap_source")
    return (
      state.runner.credits >= source.cost.amount &&
      state.cardInstances[cardId]?.tapped !== true
    );
  if (source.cost.kind === "credit_and_forgo_next_action")
    return state.runner.credits >= source.cost.amount;
  return state.runner.credits >= source.cost.amount;
}

export function cardImplementationTrashPreventionSourceCanPay(
  state: GameState,
  cardId: CardInstanceId,
  source: CardTrashPreventionSourceImplementation,
): boolean {
  if (
    !runnerInstalledCardIds(state).includes(cardId) ||
    state.cardInstances[cardId]?.maintenance ||
    (source.additionalCost && !canPayMaintenanceEntryCost(state, cardId))
  )
    return false;
  if (source.cost.kind === "credit")
    return (
      !!state.run &&
      availableRunnerRunCredits({ state }, cardId) >= source.cost.amount
    );
  if (source.cost.kind === "remove_source_counter")
    return (
      Number.isSafeInteger(source.cost.amount) &&
      source.cost.amount > 0 &&
      cardCounter(state, cardId, source.cost.counterType) >= source.cost.amount
    );
  if (source.cost.kind === "trash_source") return true;
  if (source.cost.kind === "tap_source")
    return state.cardInstances[cardId]?.tapped !== true;
  return state.runner.credits >= source.cost.amount;
}

function trashPreventionMatchesEvent(
  state: GameState,
  source: CardTrashPreventionSourceImplementation,
  event: ImminentEvent,
): boolean {
  if (
    source.activeOnlyDuring === "corp_turn" &&
    !["corp_draw_phase", "corp_action_phase", "corp_discard_phase"].includes(
      state.phase,
    )
  )
    return false;
  // Reaction priority may belong to the Corp while it chooses the threatened program.
  if (
    source.activeOnlyDuring === "own_run" &&
    (!state.run || state.phase !== "run")
  )
    return false;
  if (
    source.activeOnlyDuring === "ice_encounter" &&
    (state.run?.phase !== "encounter_ice" || !state.run.encounteredIceId)
  )
    return false;
  if (source.eventSourceType === "ice") {
    const id = event.source.instanceId;
    if (
      event.source.kind !== "card" ||
      !id ||
      !state.cardInstances[id] ||
      definitionFor(state, id).id !== event.source.definitionId ||
      definitionFor(state, id).type !== "ice"
    )
      return false;
  }
  return true;
}

export function cardImplementationTrashPreventionProtectsTarget(
  state: GameState,
  sourceCardId: CardInstanceId,
  source: CardTrashPreventionSourceImplementation,
  targetCardId: CardInstanceId,
): boolean {
  if (source.excludesSelf === true && sourceCardId === targetCardId)
    return false;
  if (
    !runnerInstalledCardIds(state).includes(targetCardId) ||
    state.cardInstances[targetCardId]?.owner !== "runner" ||
    state.cardInstances[targetCardId]?.controller !== "runner"
  )
    return false;
  const targetDefinition = definitionFor(state, targetCardId);
  if (
    source.protectsProgramSubtype &&
    (targetDefinition.type !== "program" ||
      !cardHasSubtype(targetDefinition, source.protectsProgramSubtype))
  )
    return false;
  return source.protectsCardTypes.includes(
    targetDefinition.type as Extract<
      CardType,
      "program" | "hardware" | "resource"
    >,
  );
}

export function collectHarnessDamagePreventionCandidates(
  state: GameState,
  event: ImminentEvent,
): EventModificationCandidate[] {
  const harness = state.eventModificationHarness?.damagePrevention;
  const amount = numberPayload(event, "amount");
  if (!harness || amount <= 0) return [];
  const preventAmount = Math.min(harness.preventAmount, amount);
  if (!Number.isInteger(preventAmount) || preventAmount <= 0) return [];
  return [
    {
      candidateId: `v120_damage_prevent_${sanitizeId(String(harness.sourceLabel ?? "test_harness"))}_${preventAmount}`,
      eventId: event.eventId,
      kind: "prevent",
      controller: harness.side,
      sourceRef: {
        kind: "test_harness",
        label: harness.sourceLabel ?? "Test-only Damage Prevention",
      },
      priority: 100,
      visibility: harness.visibility ?? "hidden_info_barrier",
      optional: harness.optional ?? true,
      preventAmount,
    },
  ];
}

export function registerDamagePreventionUsage(
  state: GameState,
  candidate: EventModificationCandidate,
  preventedAmount: number,
): void {
  if (
    preventedAmount <= 0 ||
    candidate.sourceRef.kind !== "card" ||
    !candidate.sourceRef.instanceId
  )
    return;
  const flags = ensureRunnerTurnFlags(state);
  const usage = (flags.damagePreventionUsage ??= {});
  usage[candidate.sourceRef.instanceId] =
    (usage[candidate.sourceRef.instanceId] ?? 0) + preventedAmount;
}

/** Full payment and per-turn/run consumption, shared by execution and quotes. */
export function payDamagePreventionCandidate(
  state: GameState,
  candidate: EventModificationCandidate,
  amount: number,
): Record<string, unknown> {
  const surcharge = candidate.damagePreventionSurcharge;
  if (surcharge !== undefined) {
    if (
      !Number.isSafeInteger(surcharge) ||
      surcharge <= 0 ||
      amount <= 0 ||
      candidate.kind !== "prevent" ||
      candidate.controller !== "runner" ||
      availableRunnerRunCreditsWithoutSupport({ state }) < surcharge
    )
      throw Error("damage_prevention_surcharge_payment_invalid");
    const paid = spendRunnerRunCredits({ state }, surcharge);
    if (!paid.paid) throw Error("damage_prevention_surcharge_not_paid");
  }
  revalidateDamagePreventionCandidateSource(state, candidate);
  registerDamagePreventionUsage(state, candidate, amount);
  if (
    candidate.candidateId.startsWith("run_damage_prevent_") &&
    state.run?.damagePreventionPool
  )
    state.run.damagePreventionPool.remaining = Math.max(
      0,
      state.run.damagePreventionPool.remaining - amount,
    );
  const result = applyRuntimeDamagePreventionCost(state, candidate, amount);
  if (surcharge === undefined) return result;
  return {
    ...result,
    paidCredits: surcharge + Number(result.paidCredits ?? 0),
    damagePreventionSurchargePaid: surcharge,
    runnerCreditsAfter: state.runner.credits,
  };
}

export function applyRuntimeDamagePreventionCost(
  state: GameState,
  candidate: EventModificationCandidate,
  preventedAmount: number,
): Record<string, unknown> {
  if (
    preventedAmount <= 0 ||
    candidate.sourceRef.kind !== "card" ||
    !candidate.sourceRef.instanceId
  ) {
    return {};
  }
  const sourceCardId = candidate.sourceRef.instanceId;
  const definition = definitionFor(state, sourceCardId);
  const implementationSource =
    cardImplementationDamagePreventionSourceForCandidate(definition, candidate);
  if (implementationSource) {
    if (
      !cardImplementationDamagePreventionSourceCanPay(
        state,
        sourceCardId,
        implementationSource,
      )
    )
      throw Error("damage_prevention_full_cost_unavailable");
    if (implementationSource.additionalCost) {
      // This source cost is paid before prevention; the bound current packet still resolves.
      if (implementationSource.cost.kind !== "credit")
        throw Error("damage_prevention_maintenance_cost_contract_invalid");
      spendCredits(state, "runner", implementationSource.cost.amount);
      payMaintenanceEntryCost(state, sourceCardId);
      return {
        paidCredits: implementationSource.cost.amount,
        runnerCreditsAfter: state.runner.credits,
        enteredMaintenance: true,
        maintenanceSourceCardId: sourceCardId,
      };
    }
    if (implementationSource.cost.kind === "none") return {};
    if (implementationSource.cost.kind === "trash_source") {
      const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
        state,
        sourceCardId,
      );
      trashRunnerInstalledCardToHeap(state, sourceCardId, undefined, "runner");
      return {
        ...hiddenRevealPayload,
        sourceTrashed: true,
        trashedCardDefinitionId: definition.id,
      };
    }
    if (implementationSource.cost.kind === "credit") {
      const afterUse = implementationSource.onRunEndAfterUse;
      if (
        afterUse &&
        (!state.run ||
          implementationSource.activeOnlyDuring !== "own_run" ||
          !cardHasSubtype(definition, "icebreaker") ||
          !Number.isSafeInteger(afterUse.amount) ||
          afterUse.amount <= 0)
      )
        throw Error("run_end_breaker_damage_prevention_cost_invalid");
      spendCredits(state, "runner", implementationSource.cost.amount);
      if (afterUse && state.run) {
        const ledger = (state.run.damagePreventionRunEndBreakerPenalties ??=
          {});
        const previous = ledger[sourceCardId];
        if (previous !== undefined && previous !== afterUse.amount)
          throw Error("run_end_breaker_damage_prevention_cost_conflict");
        ledger[sourceCardId] = afterUse.amount;
      }
      return {
        paidCredits: implementationSource.cost.amount,
        runnerCreditsAfter: state.runner.credits,
      };
    }
    if (implementationSource.cost.kind === "trash_connection_and_tap_source") {
      const target = candidate.damagePreventionTrashTargetId;
      if (
        !target ||
        !installedConnectionCosts(state, sourceCardId).includes(target) ||
        candidate.damagePreventionTrashTargetPosition !==
          state.runner.rig.resources.indexOf(target) + 1
      )
        throw Error("damage_prevention_connection_cost_target_invalid");
      const targetDefinitionId = definitionFor(state, target).id;
      const sourceInstance = mustInstance(state.cardInstances, sourceCardId);
      if (sourceInstance.tapped || !sourceInstance.faceup)
        throw Error("damage_prevention_tap_cost_source_invalid");
      sourceInstance.tapped = true;
      trashRunnerInstalledCardToHeap(state, target, undefined, "runner");
      if (state.runner.rig.resources.includes(target))
        throw Error("damage_prevention_connection_cost_not_trashed");
      return {
        sourceTapped: true,
        damagePreventionCostSourceDefinitionId: definition.id,
        damagePreventionCostTargetDefinitionId: targetDefinitionId,
        damagePreventionCostTargetPosition:
          candidate.damagePreventionTrashTargetPosition,
        damagePreventionCostPrevented: preventedAmount,
      };
    }
    if (implementationSource.cost.kind === "tap_source") {
      const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
        state,
        sourceCardId,
      );
      const sourceInstance = mustInstance(state.cardInstances, sourceCardId);
      if (sourceInstance.tapped)
        throw new Error("Die Prevention-Quelle ist bereits getappt.");
      sourceInstance.faceup = true;
      sourceInstance.rezzed = true;
      sourceInstance.tapped = true;
      return {
        ...hiddenRevealPayload,
        sourceTapped: true,
      };
    }
    if (implementationSource.cost.kind === "credit_and_tap_source") {
      const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
        state,
        sourceCardId,
      );
      const sourceInstance = mustInstance(state.cardInstances, sourceCardId);
      if (sourceInstance.tapped)
        throw new Error("Die Prevention-Quelle ist bereits getappt.");
      spendCredits(state, "runner", implementationSource.cost.amount);
      sourceInstance.faceup = true;
      sourceInstance.rezzed = true;
      sourceInstance.tapped = true;
      return {
        ...hiddenRevealPayload,
        paidCredits: implementationSource.cost.amount,
        runnerCreditsAfter: state.runner.credits,
        sourceTapped: true,
      };
    }
    const { counterType, amount, trashSourceWhenEmpty } =
      implementationSource.cost;
    if (cardCounter(state, sourceCardId, counterType) < amount)
      throw new Error("Die Prevention-Quelle hat nicht genug Counter.");
    spendCardCounter(state, sourceCardId, counterType, amount);
    const remainingCounters = cardCounter(state, sourceCardId, counterType);
    const sourceTrashed =
      trashSourceWhenEmpty === true && remainingCounters <= 0;
    if (sourceTrashed)
      trashRunnerInstalledCardToHeap(state, sourceCardId, undefined, "runner");
    return {
      counterType,
      removedCounterAmount: amount,
      remainingCounters,
      sourceTrashed,
      ...(sourceTrashed ? { trashedCardDefinitionId: definition.id } : {}),
    };
  }
  return {};
}

export function tagAvoidanceSpendsMeatProtectionWhileTagged(
  state: GameState,
  window: EventModificationWindow,
  candidate: EventModificationCandidate,
  incomingTags: number,
): boolean {
  const cardId = candidate.sourceRef.instanceId;
  if (
    !cardId ||
    candidate.sourceRef.kind !== "card" ||
    state.cancelledDamagePreventionSourceIdsUntilEndOfTurn?.includes(cardId)
  ) {
    return false;
  }
  const definition = definitionFor(state, cardId);
  const tagSource = cardImplementationTagPreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (
    tagSource?.cost.kind !== "trash_source" &&
    tagSource?.cost.kind !== "credit_and_trash_source"
  ) {
    return false;
  }
  // If another source survives the payment, its subsequent window may remove
  // the rest. Certify only when the remaining tag is already unavoidable.
  if (
    state.runner.tags === 0 &&
    (incomingTags <= (candidate.preventedTags ?? 0) ||
      window.candidates.some((other) => other.sourceRef.instanceId !== cardId))
  ) {
    return false;
  }
  return damagePreventionSourcesForDefinition(definition).some(
    (source) =>
      source.kind === "damage_prevention" &&
      source.visibility === "public" &&
      source.damageTypes.includes("meat") &&
      (source.amount === "all" || source.amount > 0) &&
      (source.limit?.kind !== "per_turn" ||
        damagePreventionUsedThisTurn(state, cardId) < source.limit.amount) &&
      cardImplementationDamagePreventionSourceCanPay(state, cardId, source),
  );
}

export function applyRuntimeTagPreventionCost(
  state: GameState,
  candidate: EventModificationCandidate,
  preventedAmount: number,
): Record<string, string | number | boolean> {
  if (
    preventedAmount <= 0 ||
    candidate.sourceRef.kind !== "card" ||
    !candidate.sourceRef.instanceId
  )
    return {};
  const sourceCardId = candidate.sourceRef.instanceId;
  const definition = definitionFor(state, sourceCardId);
  const source = cardImplementationTagPreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (!source) return {};
  if (source.cost.kind === "trash_source") {
    const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
      state,
      sourceCardId,
    );
    trashRunnerInstalledCardToHeap(state, sourceCardId, undefined, "runner");
    return {
      ...hiddenRevealPayload,
      sourceTrashed: true,
      trashedCardDefinitionId: definition.id,
    };
  }
  if (source.cost.kind === "credit_and_trash_source") {
    const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
      state,
      sourceCardId,
    );
    spendCredits(state, "runner", source.cost.amount);
    trashRunnerInstalledCardToHeap(state, sourceCardId, undefined, "runner");
    return {
      ...hiddenRevealPayload,
      paidCredits: source.cost.amount,
      runnerCreditsAfter: state.runner.credits,
      sourceTrashed: true,
      trashedCardDefinitionId: definition.id,
    };
  }
  if (source.cost.kind === "credit_and_tap_source") {
    const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
      state,
      sourceCardId,
    );
    const sourceInstance = mustInstance(state.cardInstances, sourceCardId);
    if (sourceInstance.tapped)
      throw new Error("Die Tag-Prevention-Quelle ist bereits getappt.");
    spendCredits(state, "runner", source.cost.amount);
    sourceInstance.faceup = true;
    sourceInstance.rezzed = true;
    sourceInstance.tapped = true;
    return {
      ...hiddenRevealPayload,
      paidCredits: source.cost.amount,
      runnerCreditsAfter: state.runner.credits,
      sourceTapped: true,
    };
  }
  if (source.cost.kind === "credit_and_forgo_next_action") {
    spendCredits(state, "runner", source.cost.amount);
    addRunnerFutureActionDebt(state, 1);
    return {
      paidCredits: source.cost.amount,
      runnerCreditsAfter: state.runner.credits,
      runnerForgoNextActions: 1,
    };
  }
  spendCredits(state, "runner", source.cost.amount);
  return {
    paidCredits: source.cost.amount,
    runnerCreditsAfter: state.runner.credits,
  };
}

export function applyRuntimeTrashPreventionCost(
  state: GameState,
  candidate: EventModificationCandidate,
  preventedCount: number,
  legalAction: import("@netgrid/shared").LegalAction,
): Record<string, unknown> | undefined {
  if (
    preventedCount <= 0 ||
    candidate.sourceRef.kind !== "card" ||
    !candidate.sourceRef.instanceId
  )
    return {};
  const sourceCardId = candidate.sourceRef.instanceId;
  const definition = definitionFor(state, sourceCardId);
  const source = cardImplementationTrashPreventionSourceForCandidate(
    definition,
    candidate,
  );
  if (!source) throw new Error("trash_prevention_source_missing");
  if (source.cost.kind === "credit") {
    const payment = spendRunnerRunCredits(
      { state },
      source.cost.amount,
      sourceCardId,
      legalAction,
    );
    if (payment.handled && !payment.paid) {
      const choice = state.pendingChoice;
      if (!choice) throw new Error("trash_prevention_payment_choice_missing");
      state.pendingChoice = {
        ...choice,
        stateVersion: state.stateVersion + 1,
        options: choice.options.map((option) => ({
          ...option,
          metadata: {
            ...option.metadata,
            ...currentMaintenancePreventionMetadata(state, candidate),
          },
        })),
      };
      return undefined;
    }
    if (source.additionalCost) payMaintenanceEntryCost(state, sourceCardId);
    return {
      paidCredits: source.cost.amount,
      ...(source.additionalCost
        ? { enteredMaintenance: true, maintenanceSourceCardId: sourceCardId }
        : {}),
      runnerCreditsAfter: state.runner.credits,
    };
  }
  if (source.cost.kind === "remove_source_counter") {
    if (
      !cardImplementationTrashPreventionSourceCanPay(
        state,
        sourceCardId,
        source,
      )
    )
      throw Error("trash_prevention_counter_unaffordable");
    const { counterType, amount } = source.cost;
    spendCardCounter(state, sourceCardId, counterType, amount);
    return {
      counterType,
      removedCounterAmount: amount,
      remainingCounters: cardCounter(state, sourceCardId, counterType),
    };
  }
  if (source.cost.kind === "trash_source") {
    const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
      state,
      sourceCardId,
    );
    trashRunnerInstalledCardToHeap(state, sourceCardId, undefined, "runner");
    return {
      ...hiddenRevealPayload,
      sourceTrashed: true,
      trashedCardDefinitionId: definition.id,
    };
  }
  if (source.cost.kind === "tap_source") {
    const hiddenRevealPayload = hiddenRunnerResourceRevealPayload(
      state,
      sourceCardId,
    );
    const sourceInstance = mustInstance(state.cardInstances, sourceCardId);
    if (sourceInstance.tapped)
      throw new Error("Die Trash-Prevention-Quelle ist bereits getappt.");
    sourceInstance.faceup = true;
    sourceInstance.rezzed = true;
    sourceInstance.tapped = true;
    return {
      ...hiddenRevealPayload,
      sourceTapped: true,
    };
  }
  spendCredits(state, "runner", source.cost.amount);
  returnRunnerInstalledCardToGrip(state, sourceCardId);
  return {
    paidCredits: source.cost.amount,
    returnedSourceToGrip: true,
    runnerCreditsAfter: state.runner.credits,
  };
}

export function cardImplementationDamagePreventionSourceForCandidate(
  definition: CardDefinition,
  candidate: EventModificationCandidate,
): CardDamagePreventionSourceImplementation | undefined {
  const sourceIndex = candidate.preventionSourceIndex;
  if (
    typeof sourceIndex !== "number" ||
    !Number.isInteger(sourceIndex) ||
    sourceIndex < 0
  )
    return undefined;
  return damagePreventionSourcesForDefinition(definition)[sourceIndex];
}

export function cardImplementationTagPreventionSourceForCandidate(
  definition: CardDefinition,
  candidate: EventModificationCandidate,
): CardTagPreventionSourceImplementation | undefined {
  const sourceIndex = candidate.tagPreventionSourceIndex;
  if (
    typeof sourceIndex !== "number" ||
    !Number.isInteger(sourceIndex) ||
    sourceIndex < 0
  )
    return undefined;
  return tagPreventionSourcesForDefinition(definition)[sourceIndex];
}

export function cardImplementationTrashPreventionSourceForCandidate(
  definition: CardDefinition,
  candidate: EventModificationCandidate,
): CardTrashPreventionSourceImplementation | undefined {
  const sourceIndex = candidate.trashPreventionSourceIndex;
  if (
    typeof sourceIndex !== "number" ||
    !Number.isInteger(sourceIndex) ||
    sourceIndex < 0
  )
    return undefined;
  return trashPreventionSourcesForDefinition(definition)[sourceIndex];
}

export function revalidateDamagePreventionCandidateSource(
  state: GameState,
  candidate: EventModificationCandidate,
): void {
  if (candidate.sourceRef.kind !== "card" || !candidate.sourceRef.instanceId)
    return;
  const sourceCardId = candidate.sourceRef.instanceId;
  const expectedDefinitionId = candidate.sourceRef.definitionId;
  if (!runnerInstalledCardIds(state).includes(sourceCardId))
    throw new Error("Die Prevention-Quelle ist nicht mehr installiert.");
  if (
    expectedDefinitionId &&
    definitionFor(state, sourceCardId).id !== expectedDefinitionId
  ) {
    throw new Error("Die Prevention-Quelle passt nicht mehr zur Karte.");
  }
  const implementationSource =
    cardImplementationDamagePreventionSourceForCandidate(
      definitionFor(state, sourceCardId),
      candidate,
    );
  if (
    implementationSource &&
    !cardImplementationDamagePreventionSourceCanPay(
      state,
      sourceCardId,
      implementationSource,
    )
  )
    throw new Error("Die Prevention-Quelle kann die Kosten nicht mehr zahlen.");
}

export function revalidateTagPreventionCandidateSource(
  state: GameState,
  candidate: EventModificationCandidate,
): void {
  if (candidate.sourceRef.kind !== "card" || !candidate.sourceRef.instanceId)
    throw new Error("Die Tag-Prevention-Quelle fehlt.");
  const sourceCardId = candidate.sourceRef.instanceId;
  if (!runnerInstalledCardIds(state).includes(sourceCardId))
    throw new Error("Die Tag-Prevention-Quelle ist nicht mehr installiert.");
  if (
    candidate.sourceRef.definitionId &&
    definitionFor(state, sourceCardId).id !== candidate.sourceRef.definitionId
  )
    throw new Error("Die Tag-Prevention-Quelle passt nicht mehr.");
  const source = cardImplementationTagPreventionSourceForCandidate(
    definitionFor(state, sourceCardId),
    candidate,
  );
  if (
    !source ||
    !cardImplementationTagPreventionSourceCanPay(state, sourceCardId, source)
  )
    throw new Error("Die Tag-Prevention-Quelle kann nicht mehr zahlen.");
}

export function revalidateTrashPreventionCandidateSource(
  state: GameState,
  candidate: EventModificationCandidate,
  event: ImminentEvent,
): void {
  if (candidate.sourceRef.kind !== "card" || !candidate.sourceRef.instanceId)
    throw new Error("Die Trash-Prevention-Quelle fehlt.");
  const sourceCardId = candidate.sourceRef.instanceId;
  if (!runnerInstalledCardIds(state).includes(sourceCardId))
    throw new Error("Die Trash-Prevention-Quelle ist nicht mehr installiert.");
  if (
    candidate.sourceRef.definitionId &&
    definitionFor(state, sourceCardId).id !== candidate.sourceRef.definitionId
  )
    throw new Error("Die Trash-Prevention-Quelle passt nicht mehr.");
  const source = cardImplementationTrashPreventionSourceForCandidate(
    definitionFor(state, sourceCardId),
    candidate,
  );
  if (source && !trashPreventionMatchesEvent(state, source, event))
    throw new Error(
      "Die Trash-Prevention passt nicht zum aktuellen Ereignis oder Timing.",
    );
  if (
    !source ||
    !cardImplementationTrashPreventionSourceCanPay(state, sourceCardId, source)
  )
    throw new Error("Die Trash-Prevention-Quelle kann nicht mehr zahlen.");
  const legalTargets = new Set(trashTargetIdsFromEvent(event));
  const protectedIds = candidate.preventedTrashTargetIds ?? [];
  if (
    protectedIds.length === 0 ||
    protectedIds.some(
      (targetId) =>
        !legalTargets.has(targetId) ||
        !cardImplementationTrashPreventionProtectsTarget(
          state,
          sourceCardId,
          source,
          targetId,
        ),
    )
  )
    throw new Error("Die Trash-Prevention-Ziele sind nicht mehr gueltig.");
}

export function damagePreventionSourceForEventCandidate(
  state: GameState,
  candidate: EventModificationCandidate,
): CardDamagePreventionSourceImplementation | undefined {
  const sourceCardId = candidate.sourceRef.instanceId;
  if (!sourceCardId || !state.cardInstances[sourceCardId]) return undefined;
  return cardImplementationDamagePreventionSourceForCandidate(
    definitionFor(state, sourceCardId),
    candidate,
  );
}
