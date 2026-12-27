import {
  isCardDefinitionId, isRemoteServerId, isRunId, type LegalAction, type PublicEventPayload,
} from "@netgrid/shared";

/** Source and fort geometry are public; unrezzed target identities stay private. */
export function applyPublicRunStartIceStrengthContext(
  action: LegalAction,
  context: Record<string, unknown>,
): void {
  const p = action.payload;
  if (!p) return;
  const paid = p.fortRunWindowAbility === "boost_other_fort_ice_at_run_start";
  const decision = p.runStartStrengthDecision;
  if (!paid && decision !== "offered" && decision !== "declined") return;
  const serverId = p.runStartStrengthServerId;
  const runId = p.runStartStrengthRunId;
  if (!isRunId(runId) || (serverId !== "rd" && serverId !== "hq" &&
      serverId !== "archives" && !isRemoteServerId(serverId)))
    throw Error("public_run_start_strength_location_missing");
  const strength: NonNullable<PublicEventPayload["runStartStrength"]> = { serverId, runId };
  if (paid) {
    if (
      !isCardDefinitionId(p.runStartStrengthSourceDefinitionId) ||
      typeof p.runStartStrengthTargetCount !== "number" ||
      !Number.isSafeInteger(p.runStartStrengthTargetCount) ||
      p.runStartStrengthTargetCount < 0 ||
      typeof p.runStartStrengthAmount !== "number" ||
      !Number.isSafeInteger(p.runStartStrengthAmount) ||
      p.runStartStrengthAmount <= 0 ||
      typeof p.runStartStrengthTargetPositions !== "string" ||
      (p.runStartStrengthTargetCount === 0
        ? p.runStartStrengthTargetPositions !== ""
        : !/^\d+(,\d+)*$/u.test(p.runStartStrengthTargetPositions) ||
          p.runStartStrengthTargetPositions.split(",").length !==
            p.runStartStrengthTargetCount) ||
      typeof p.runStartStrengthSourcePosition !== "number" ||
      !Number.isSafeInteger(p.runStartStrengthSourcePosition) ||
      p.runStartStrengthSourcePosition < 0
    )
      throw Error("public_run_start_strength_result_binding_missing");
    strength.sourceDefinitionId = p.runStartStrengthSourceDefinitionId;
    strength.sourceIcePosition = p.runStartStrengthSourcePosition;
    for (const key of [
      "fortRunWindowAbility",
      "sourceDefinitionId",
      "runStartStrengthTargetCount",
      "runStartStrengthAmount",
      "runStartStrengthTargetPositions",
    ] as const)
      context[key] = p[key];
  }
  if (decision === "offered" || decision === "declined") {
    const ids = p.runStartStrengthSourceDefinitionIds;
    const slots = p.runStartStrengthSourcePositions;
    if (typeof ids !== "string" || !/^\d+(,\d+)*$/u.test(ids) ||
        typeof slots !== "string" || !/^\d+(,\d+)*$/u.test(slots))
      throw Error("public_run_start_strength_window_binding_missing");
    const definitions = ids.split(",").map(Number);
    const positions = slots.split(",").map(Number);
    if (definitions.length !== positions.length)
      throw Error("public_run_start_strength_window_binding_missing");
    strength.sources = positions.map((icePosition, index) => {
      const sourceDefinitionId = definitions[index];
      if (!Number.isSafeInteger(icePosition) || !isCardDefinitionId(sourceDefinitionId))
        throw Error("public_run_start_strength_window_binding_missing");
      return { sourceDefinitionId, icePosition };
    });
    context.runStartStrengthDecision = decision;
  }
  context.runStartStrength = strength;
}
