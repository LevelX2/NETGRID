import type { CardInstanceId, GameState } from "@netgrid/shared";

export function isRunnerAccessTrashCounterTarget(
  state: GameState,
  targetId: CardInstanceId,
  requirement: { counterType: "rip"; minimum: number },
): boolean {
  const instance = state.cardInstances[targetId];
  return (
    instance?.faceup === true &&
    instance.controller === "runner" &&
    state.runner.rig.programs.includes(targetId) &&
    (instance.counters?.[requirement.counterType] ?? 0) >= requirement.minimum
  );
}
