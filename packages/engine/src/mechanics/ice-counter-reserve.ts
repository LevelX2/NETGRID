import {
  RandomPurposeCode,
  type CardDefinition,
  type CardDefinitionId,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type RandomPurpose,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { cardCounter, setCardCounter } from "../game/state/turn-flags-counters";
import { installedCorpPosition } from "./installed-corp-position";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "./public-counter-mutations";
import { isCurrentTemporaryIceEncounter } from "./temporary-ice-encounter";

type RuleTrash = (id: CardInstanceId, action?: LegalAction) => void;

/** Installed encounters of this family require an actual paid-X rez receipt.
 * A free-rez operation that does not bind this value cannot target it. */
export function requiresPaidCounterReserveRezReceipt(
  definitionId: CardDefinitionId,
): boolean {
  return (
    cardImplementationForDefinitionId(definitionId)?.iceEncounter?.kind ===
    "roll_paid_rez_value_dice_to_end_run"
  );
}

export function loadCounterReserveOnRez(
  state: GameState,
  iceId: CardInstanceId,
  definition: CardDefinition,
  counterType: CounterType,
  count: number,
  action?: LegalAction,
): void {
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    state.cardInstances[iceId]?.definitionId !== definition.id ||
    state.cardInstances[iceId]?.rezzed !== true
  )
    throw Error("ice_reserve_rez_binding_invalid");
  if (count === 0) return;
  const before = cardCounter(state, iceId, counterType);
  const position = installedCorpPosition(state, iceId);
  if (
    !position ||
    position.kind !== "installed_corp_card" ||
    position.area !== "ice"
  )
    throw Error("ice_reserve_rez_position_missing");
  setCardCounter(state, iceId, counterType, before + count);
  if (action)
    appendPublicCounterMutation(
      action,
      publicCounterMutation({
        operation: "add",
        counterType,
        scope: position,
        before,
        after: before + count,
      }),
    );
}

/** Freeze the paid X from the rez receipt, not the decaying marker stock. */
export function startCounterReserveEncounter(
  state: GameState,
  iceId: CardInstanceId,
  definition: CardDefinition,
  rollDie: ((purpose: RandomPurpose) => number) | undefined,
  action?: LegalAction,
): boolean {
  const rule = cardImplementationForDefinitionId(definition.id)?.iceEncounter;
  if (rule?.kind !== "roll_paid_rez_value_dice_to_end_run") return false;
  const run = state.run;
  const instance = state.cardInstances[iceId];
  const temporary = isCurrentTemporaryIceEncounter(state, iceId);
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== iceId ||
    !instance ||
    instance.definitionId !== definition.id ||
    (!temporary && instance.rezzed !== true) ||
    run.encounterReserveDecay
  )
    throw Error("ice_reserve_encounter_binding_invalid");
  const rez = instance.variableIceState;
  if (!temporary && rez?.family !== "x_counters")
    throw Error("ice_reserve_paid_value_missing");
  // A temporary Dr. Dreff encounter does not rez the card or choose X.
  const rollCount = temporary ? 0 : rez!.value;
  if (
    !Number.isSafeInteger(rollCount) ||
    rollCount < 0 ||
    (rollCount && !rollDie)
  )
    throw Error("ice_reserve_dice_receipt_invalid");
  run.encounterReserveDecay = {
    sourceId: iceId,
    definitionId: definition.id,
    temporary,
  };
  const rolls = Array.from({ length: rollCount }, (_, index) =>
    rollDie!([
      RandomPurposeCode.PaidRezEncounterRunEndDie,
      definition.id,
      run.runId,
      iceId,
      index,
    ]),
  );
  const endsRun = rolls.some((die) => rule.runEndingResults.includes(die));
  if (action)
    action.payload = {
      ...action.payload,
      counterReserveEncounterDefinitionId: definition.id,
      counterReserveDiceCount: rolls.length,
      counterReserveDiceResults: rolls.join(","),
      counterReserveDiceEndedRun: endsRun,
    };
  return endsRun;
}

/** Detach the receipt before executing mandatory rule trash, which is not an
 * optional player trash and must not invoke prevention or Runner rewards. */
export function finishCounterReserveEncounter(
  state: GameState,
  action: LegalAction | undefined,
  trashInstalled: RuleTrash | undefined,
  trashTemporary: RuleTrash | undefined,
): void {
  const run = state.run;
  const binding = run?.encounterReserveDecay;
  if (!binding) return;
  if (
    run!.phase !== "encounter_ice" ||
    run!.encounteredIceId !== binding.sourceId
  )
    throw Error("ice_reserve_encounter_end_stale");
  const instance = state.cardInstances[binding.sourceId];
  const rule = cardImplementationForDefinitionId(
    binding.definitionId,
  )?.iceEncounter;
  if (
    !instance ||
    instance.definitionId !== binding.definitionId ||
    rule?.kind !== "roll_paid_rez_value_dice_to_end_run"
  )
    throw Error("ice_reserve_encounter_end_unbound");
  delete run!.encounterReserveDecay;
  // A separate effect can already have removed the very same ICE.
  if (
    instance.zone.side === "corp" &&
    state.corp.archives.includes(binding.sourceId)
  )
    return;
  const scope = binding.temporary
    ? isCurrentTemporaryIceEncounter(state, binding.sourceId)
      ? {
          kind: "public_card" as const,
          side: "corp" as const,
          cardInstanceId: binding.sourceId,
        }
      : undefined
    : installedCorpPosition(state, binding.sourceId);
  if (!scope) return; // A removed card no longer carries an installed/public stock.
  const { counterType, amount } = rule.afterEncounter;
  const before = cardCounter(state, binding.sourceId, counterType);
  const trashed = before < amount;
  if (trashed) {
    const trash = binding.temporary ? trashTemporary : trashInstalled;
    if (!trash) throw Error("ice_reserve_rule_trash_port_missing");
    trash(binding.sourceId, action);
    if (!state.corp.archives.includes(binding.sourceId))
      throw Error("ice_reserve_rule_trash_failed");
  } else {
    setCardCounter(state, binding.sourceId, counterType, before - amount);
    if (action)
      appendPublicCounterMutation(
        action,
        publicCounterMutation({
          operation: "remove",
          counterType,
          scope,
          before,
          after: before - amount,
        }),
      );
  }
  if (action)
    action.payload = {
      ...action.payload,
      counterReserveDecayDefinitionId: binding.definitionId,
      counterReserveDecayRemoved: trashed ? 0 : amount,
      counterReserveDecayRemaining: trashed ? 0 : before - amount,
      counterReserveDecayTrashed: trashed,
    };
}
