import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { runnerInstalledCardIds } from "../state/card-server-lookup";

export function activeProgramReserveRule(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  if (
    !source ||
    source.controller !== "runner" ||
    !source.faceup ||
    source.maintenance ||
    !runnerInstalledCardIds(state).includes(sourceId)
  )
    return;
  return cardImplementationForDefinitionId(source.definitionId)
    ?.runnerProgramReserve;
}

/** The same source/zone binding supplies offers, prices and paid continuations. */
export function programReserveBinding(
  state: GameState,
  targetId: CardInstanceId,
) {
  const target = state.cardInstances[targetId];
  const binding = target?.programReserve;
  if (!binding) return;
  const source = state.cardInstances[binding.sourceCardId];
  const rule =
    source &&
    cardImplementationForDefinitionId(source.definitionId)
      ?.runnerProgramReserve;
  if (
    !source ||
    !rule ||
    !runnerInstalledCardIds(state).includes(binding.sourceCardId) ||
    source.controller !== "runner" ||
    target.controller !== "runner" ||
    target.zone.side !== "special" ||
    target.zone.zone !== "set_aside" ||
    target.zone.visibility !== "public" ||
    !target.faceup ||
    !state.specialZones?.setAside.includes(targetId) ||
    !Number.isSafeInteger(binding.preparedTurnSerial) ||
    binding.preparedTurnSerial < 0 ||
    !Number.isSafeInteger(rule.installDiscount) ||
    rule.installDiscount < 0 ||
    !Number.isSafeInteger(state.turnSerial) ||
    binding.preparedTurnSerial > state.turnSerial!
  )
    throw Error("program_reserve_binding_invalid");
  return {
    ...binding,
    sourceDefinitionId: source.definitionId,
    installDiscount: rule.installDiscount,
  };
}

export function programReserveReady(
  state: GameState,
  targetId: CardInstanceId,
): boolean {
  const binding = programReserveBinding(state, targetId);
  return (
    !!binding &&
    !!activeProgramReserveRule(state, binding.sourceCardId) &&
    binding.preparedTurnSerial < state.turnSerial! &&
    state.activeSide === "runner" &&
    state.phase === "runner_action_phase" &&
    !state.run
  );
}

export function programReserveInstallPayload(
  state: GameState,
  targetId: CardInstanceId,
) {
  const b = programReserveBinding(state, targetId);
  if (!b || !programReserveReady(state, targetId))
    throw Error("program_reserve_install_not_ready");
  return {
    programReserveSourceId: b.sourceCardId,
    programReserveSourceDefinitionId: b.sourceDefinitionId,
    programReservePreparedTurnSerial: b.preparedTurnSerial,
    programReserveInstallDiscount: b.installDiscount,
  };
}

export function assertProgramReserveInstall(
  state: GameState,
  action: LegalAction,
): void {
  const targetId = String(action.payload?.cardId ?? "");
  if (
    !state.cardInstances[targetId]?.programReserve &&
    action.payload?.programReserveSourceId === undefined
  )
    return;
  const expected = programReserveInstallPayload(state, targetId);
  for (const [key, value] of Object.entries(expected))
    if (action.payload?.[key] !== value)
      throw Error("program_reserve_install_binding_changed");
}
