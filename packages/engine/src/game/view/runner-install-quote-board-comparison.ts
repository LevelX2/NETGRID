import type { GameState, RunnerRunContinuationBoard } from "@netgrid/shared";

/** Compare only the already-derived views to current knowledge. The callers
 * retain their individual transition, target and completion conditions. */
export function preservesRunnerInstallQuoteBoard(
  state: GameState,
  beforeBoard: RunnerRunContinuationBoard,
  afterBoard: RunnerRunContinuationBoard,
): boolean {
  const geometry = (b: typeof beforeBoard) =>
    b.servers.map((s) => ({
      id: s.id,
      ice: s.ice.map((c) => c.instanceId),
      root: s.root.map((c) => c.instanceId),
    }));
  const knownCorp = new Map(
    beforeBoard.servers
      .flatMap((s) => [...s.ice, ...s.root])
      .filter((c) => c.known)
      .map((c) => [c.instanceId, c.definitionId]),
  );
  const knownRunner = new Map(
    [
      ...state.runner.grip,
      ...state.runner.heap,
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].map((id) => [id, state.cardInstances[id]!.definitionId]),
  );
  return !(
    JSON.stringify(geometry(beforeBoard)) !==
      JSON.stringify(geometry(afterBoard)) ||
    afterBoard.servers.some((s) =>
      [...s.ice, ...s.root].some(
        (c) => c.known && knownCorp.get(c.instanceId) !== c.definitionId,
      ),
    ) ||
    afterBoard.own.rig?.some(
      (c) => knownRunner.get(c.instanceId) !== c.definitionId,
    )
  );
}
