import { cardCounter, setCardCounter } from "../game/state/turn-flags-counters";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import {
  activeCardImplementationModifiersForCorpRoot,
  cardDefinitionForInstance,
} from "../ability-engine/card-implementation-modifiers";

export function beginCorpDevelopmentTurn(state: GameState): void {
  if (!Number.isSafeInteger(state.turnSerial))
    throw Error("corp_development_turn_serial_missing");
  state.corpDevelopment = {
    turnSerial: state.turnSerial!,
    basicAdvanceCount: 0,
    continuouslyInstalledCardIds: state.corp.servers
      .flatMap((server) => [...server.root, ...server.ice])
      .sort(),
  };
}

export function requireCorpDevelopment(state: GameState) {
  const record = state.corpDevelopment;
  if (
    !record ||
    record.turnSerial !== state.turnSerial ||
    !Number.isSafeInteger(record.basicAdvanceCount) ||
    record.basicAdvanceCount < 0 ||
    !Array.isArray(record.continuouslyInstalledCardIds)
  )
    throw Error("corp_development_turn_record_invalid");
  return record;
}

export function isInstalledCorpCardAdvanceable(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const instance = state.cardInstances[cardId];
  if (
    !instance ||
    instance.controller !== "corp" ||
    instance.zone.side !== "corp" ||
    instance.zone.zone !== "serverRoot" ||
    !state.corp.servers.some((server) => server.root.includes(cardId))
  )
    return false;
  const definition = cardDefinitionForInstance(state, cardId);
  const window = cardImplementationForDefinitionId(definition.id)?.advanceable
    ?.while;
  return (
    definition.type === "agenda" ||
    window === "installed_before_and_after_rez" ||
    (window === "installed_and_rezzed" && instance.rezzed)
  );
}

export function advancementTargetIds(
  state: GameState,
  installedSinceTurnStart = false,
): CardInstanceId[] {
  const eligibleSinceStart = installedSinceTurnStart
    ? requireCorpDevelopment(state).continuouslyInstalledCardIds
    : undefined;
  return state.corp.servers
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((server) => server.root.slice().sort())
    .filter(
      (id) =>
        isInstalledCorpCardAdvanceable(state, id) &&
        (!eligibleSinceStart || eligibleSinceStart.includes(id)),
    );
}

export function refillBasicAdvanceCreditBank(
  state: GameState,
  id: CardInstanceId,
): { addedCounterAmount: number; remainingCounters: number } | undefined {
  const instance = state.cardInstances[id];
  if (
    !instance?.rezzed ||
    instance.maintenance ||
    instance.controller !== "corp" ||
    !state.corp.servers.some((s) => s.root.includes(id))
  )
    return;
  const capacity = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.modifiers?.find(
    (modifier) =>
      modifier.kind === "basic_advance_cost" &&
      modifier.hostedCreditCapacity !== undefined,
  );
  if (capacity?.kind !== "basic_advance_cost") return;
  const limit = capacity.hostedCreditCapacity!;
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw Error("basic_advance_credit_bank_invalid");
  const delta = Math.max(0, limit - cardCounter(state, id, "bit"));
  if (!delta) return;
  setCardCounter(state, id, "bit", limit);
  return { addedCounterAmount: delta, remainingCounters: limit };
}

export function basicAdvanceQuote(state: GameState, futureActionOffset = 0) {
  if (!Number.isSafeInteger(futureActionOffset) || futureActionOffset < 0)
    throw Error("basic_advance_quote_offset_invalid");
  const record = requireCorpDevelopment(state);
  const active = activeCardImplementationModifiersForCorpRoot(
    state,
    "basic_advance_cost",
  );
  for (const { modifier } of active)
    if (
      !Number.isSafeInteger(modifier.amount) ||
      modifier.amount < 0 ||
      !Number.isSafeInteger(modifier.firstActionsPerTurn) ||
      modifier.firstActionsPerTurn < 1
    )
      throw Error("basic_advance_cost_modifier_invalid");
  let futureHostedSpend = futureActionOffset;
  const sources = active.filter(({ sourceCardInstanceId, modifier }) => {
    if (
      state.activeSide !== "corp" ||
      state.cardInstances[sourceCardInstanceId]?.controller !== "corp"
    )
      return false;
    if (modifier.hostedCreditCapacity !== undefined) {
      const remaining = cardCounter(state, sourceCardInstanceId, "bit");
      if (remaining <= futureHostedSpend) {
        futureHostedSpend -= remaining;
        return false;
      }
      return true;
    }
    return (
      record.basicAdvanceCount + futureActionOffset <
      modifier.firstActionsPerTurn
    );
  });
  const hostedCreditSource = sources.find(
    (s) => s.modifier.hostedCreditCapacity !== undefined,
  );
  const passiveSaves = sources.some(
    (s) =>
      s.modifier.hostedCreditCapacity === undefined && s.modifier.amount >= 1,
  );
  const credits = Math.max(
    0,
    1 - sources.reduce((sum, source) => sum + source.modifier.amount, 0),
  );
  return {
    credits,
    hostedCreditSourceId: passiveSaves
      ? undefined
      : hostedCreditSource?.sourceCardInstanceId,
    payload: {
      basicAdvanceOrdinal: record.basicAdvanceCount + 1,
      basicAdvanceCreditCost: credits,
      basicAdvanceDiscount: 1 - credits,
      ...(sources.length
        ? {
            basicAdvanceDiscountSourceDefinitionIds: sources
              .map((s) => s.sourceDefinitionId)
              .join(","),
            basicAdvanceDiscountSourceCardIds: sources
              .map((s) => s.sourceCardInstanceId)
              .join(","),
          }
        : {}),
    },
  };
}
