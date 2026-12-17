import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { DamageType, GameState } from "@netgrid/shared";

export function runnerAlreadyTookDamageTypeThisTurn(
  state: GameState,
  type: DamageType,
): boolean {
  return (
    state.runnerFirstTakenDamagePoints?.turnSerial === state.turnSerial &&
    (state.runnerFirstTakenDamagePoints?.types.includes(type) ?? false)
  );
}

type TrackerScope = "match" | "public_installed";

export function runnerDamagePointNeedsTracking(
  state: GameState,
  type: DamageType,
  scope: TrackerScope = "match",
): boolean {
  if (
    !Number.isSafeInteger(state.turnSerial) ||
    runnerAlreadyTookDamageTypeThisTurn(state, type)
  )
    return false;
  const eligible =
    scope === "match"
      ? Object.values(state.cardInstances)
      : [
          ...state.runner.rig.hardware,
          ...state.runner.rig.resources,
          ...state.runner.rig.programs,
        ].flatMap((id) => {
          const card = state.cardInstances[id];
          return card?.faceup && !card.maintenance ? [card] : [];
        });
  return eligible.some(
    (card) =>
      card.owner === "runner" &&
      engineCardByDefinitionId(
        card.definitionId,
      )?.engine.damagePreventionSources?.some(
        (source) =>
          source.leaveFirstDamagePointEachTurn === true &&
          source.damageTypes.includes(type),
      ),
  );
}

/** Record only actual positive damage when a matching rule is part of the match,
 * including copies not installed yet. Don't expose the tracker in a view. */
export function recordRunnerTakenDamagePoint(
  state: GameState,
  type: DamageType,
  scope: TrackerScope = "match",
): void {
  if (!runnerDamagePointNeedsTracking(state, type, scope)) return;
  const serial = state.turnSerial!;
  const previous =
    state.runnerFirstTakenDamagePoints?.turnSerial === serial
      ? state.runnerFirstTakenDamagePoints.types
      : [];
  state.runnerFirstTakenDamagePoints = {
    turnSerial: serial,
    types: [...previous, type].sort(),
  };
}
