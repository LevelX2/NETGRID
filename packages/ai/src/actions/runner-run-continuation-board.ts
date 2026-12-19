import type {
  AiDecisionInput,
  RunnerRunContinuationBoard,
} from "@netgrid/shared";
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
export function validRunnerRunContinuationBoard(
  b: RunnerRunContinuationBoard,
  expectedFrameVersion?: number,
) {
  return (
    b &&
    Object.keys(b).every((k) =>
      ["own", "servers", "corpCredits"].includes(k),
    ) &&
    integer(b.corpCredits) &&
    b.own &&
    integer(b.own.credits) &&
    integer(b.own.memoryUsed) &&
    integer(b.own.memoryLimit) &&
    integer(b.own.maxHandSize) &&
    Object.keys(b.own).every((k) =>
      [
        "credits",
        "rig",
        "memoryUsed",
        "memoryLimit",
        "maxHandSize",
        "freeNetOrCoreDamagePreventionRemaining",
        "runnerTraceSupportQuote",
      ].includes(k),
    ) &&
    Array.isArray(b.own.rig) &&
    b.own.rig.every((c) => c.known && c.controller === "runner") &&
    new Set(b.own.rig.map((c) => c.instanceId)).size === b.own.rig.length &&
    Array.isArray(b.servers) &&
    new Set(b.servers.map((s) => s.id)).size === b.servers.length &&
    b.servers.every(
      (s) =>
        (expectedFrameVersion === undefined ||
          s.runnerAgendaStealCostQuote?.stateVersion ===
            expectedFrameVersion) &&
        Array.isArray(s.ice) &&
        Array.isArray(s.root) &&
        (s.archivesInstalledRoot === undefined ||
          (s.id === "archives" && Array.isArray(s.archivesInstalledRoot))) &&
        s.ice.every(
          (c) =>
            !c.known ||
            !c.rezzed ||
            (c.effectiveRunQuote?.iceInstanceId === c.instanceId &&
              c.effectiveRunQuote.iceDefinitionId === c.definitionId &&
              Number.isSafeInteger(c.effectiveRunQuote.effectiveStrength)),
        ),
    )
  );
}
/** An assessment input only. These facts carry no projected legal offers. */
export function inputWithRunContinuationBoard(
  input: AiDecisionInput,
  board: RunnerRunContinuationBoard,
): AiDecisionInput {
  return {
    ...input,
    playerView: {
      ...input.playerView,
      own: { ...input.playerView.own, ...board.own },
      opponent: { ...input.playerView.opponent, credits: board.corpCredits },
      servers: board.servers,
    },
  };
}
