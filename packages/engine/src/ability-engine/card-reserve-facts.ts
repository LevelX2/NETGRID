import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { cardDefinitionForInstance as definitionFor } from "./card-implementation-modifiers";
import { runnerInstalledCardIds } from "../mechanics/runner-installed-cards";

/** Shared placement/lifecycle contract, independent of trigger and reserve payoff. */
export function cardReserveRule(state: GameState, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  const impl = source && cardImplementationForDefinitionId(source.definitionId);
  const rules = [
    impl?.runnerProgramReserve,
    impl?.runnerSparePartMemory,
    impl?.runnerReserveTrade,
  ].filter(Boolean);
  if (rules.length > 1) throw Error("card_reserve_source_ambiguous");
  return (
    impl?.runnerProgramReserve ??
    impl?.runnerSparePartMemory ??
    impl?.runnerReserveTrade
  );
}

export function activeCardReserveRule(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !source.faceup ||
    source.maintenance ||
    !runnerInstalledCardIds(state).includes(sourceId)
  )
    return;
  return cardReserveRule(state, sourceId);
}

export function cardReserveEmpty(state: GameState, sourceId: CardInstanceId) {
  return !Object.values(state.cardInstances).some(
    (c) => c.programReserve?.sourceCardId === sourceId,
  );
}

export function cardReserveTargets(state: GameState, sourceId: CardInstanceId) {
  const rule = activeCardReserveRule(state, sourceId);
  if (!rule || !cardReserveEmpty(state, sourceId)) return [];
  return state.runner[rule.fromZone]
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.owner === "runner" &&
        card.controller === "runner" &&
        card.zone.side === "runner" &&
        card.zone.zone === rule.fromZone &&
        (typeof rule.target === "string" ? [rule.target] : rule.target).some(
          (type) => type === definitionFor(state, id).type,
        )
      );
    })
    .sort();
}

export function cardReserveBinding(state: GameState, targetId: CardInstanceId) {
  const target = state.cardInstances[targetId];
  const binding = target?.programReserve;
  if (!binding) return;
  const source = state.cardInstances[binding.sourceCardId];
  const rule = source && cardReserveRule(state, binding.sourceCardId);
  if (
    !source ||
    !rule ||
    !runnerInstalledCardIds(state).includes(binding.sourceCardId) ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    !(typeof rule.target === "string" ? [rule.target] : rule.target).some(
      (type) => type === definitionFor(state, targetId).type,
    ) ||
    target.zone.side !== "special" ||
    target.zone.zone !== "set_aside" ||
    target.zone.visibility !== "public" ||
    !target.faceup ||
    target.rezzed ||
    target.hostedOn ||
    !state.specialZones?.setAside.includes(targetId) ||
    !Number.isSafeInteger(binding.preparedTurnSerial) ||
    binding.preparedTurnSerial < 0 ||
    !Number.isSafeInteger(state.turnSerial) ||
    binding.preparedTurnSerial > state.turnSerial!
  )
    throw Error("card_reserve_binding_invalid");
  return { ...binding, sourceDefinitionId: source.definitionId, rule };
}

export function sparePartMemoryBonus(state: GameState): number {
  return (state.specialZones?.setAside ?? []).reduce((sum, id) => {
    const binding = cardReserveBinding(state, id);
    if (
      !binding ||
      !activeCardReserveRule(state, binding.sourceCardId) ||
      !("memoryBonus" in binding.rule)
    )
      return sum;
    return sum + binding.rule.memoryBonus;
  }, 0);
}
