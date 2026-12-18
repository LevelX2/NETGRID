import { isCardDefinitionId, type LegalAction } from "@netgrid/shared";

/** Source and fort geometry are public; unrezzed target identities stay private. */
export function applyPublicRunStartIceStrengthContext(
  action: LegalAction,
  context: Record<string, unknown>,
): void {
  const p = action.payload;
  if (!p) return;
  if (p.fortRunWindowAbility === "boost_other_fort_ice_at_run_start") {
    if (
      !isCardDefinitionId(p.sourceDefinitionId) ||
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
      typeof p.runStartStrengthServerLabel !== "string" ||
      !p.runStartStrengthServerLabel
    )
      throw Error("public_run_start_strength_result_binding_missing");
    for (const key of [
      "fortRunWindowAbility",
      "sourceDefinitionId",
      "runStartStrengthTargetCount",
      "runStartStrengthAmount",
      "runStartStrengthTargetPositions",
      "runStartStrengthServerLabel",
    ] as const)
      context[key] = p[key];
  }
  if (
    p.runStartStrengthDecision === "offered" ||
    p.runStartStrengthDecision === "declined"
  ) {
    const ids = p.runStartStrengthSourceDefinitionIds;
    if (
      typeof ids !== "string" ||
      !/^\d+(,\d+)*$/u.test(ids) ||
      ids.split(",").some((id) => !isCardDefinitionId(Number(id))) ||
      typeof p.runStartStrengthServerLabel !== "string" ||
      !p.runStartStrengthServerLabel
    )
      throw Error("public_run_start_strength_window_binding_missing");
    context.runStartStrengthDecision = p.runStartStrengthDecision;
    context.runStartStrengthSourceDefinitionIds = ids;
    context.runStartStrengthServerLabel = p.runStartStrengthServerLabel;
  }
}
