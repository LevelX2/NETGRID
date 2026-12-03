import { isCardDefinitionId, type LegalAction } from "@netgrid/shared";

const KIND = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";

/** Project only bound public facts; private target options remain in the Corp choice. */
export function applyPublicRunStartIceMoveContext(
  action: LegalAction,
  context: Record<string, unknown>,
): void {
  const p = action.payload;
  if (!p) return;
  if (p.fortRunWindowAbility === KIND && p.movedIceCount === 1) {
    if (
      !isCardDefinitionId(p.sourceDefinitionId) ||
      !isCardDefinitionId(p.targetDefinitionId) ||
      typeof p.sourceServerLabel !== "string" ||
      !p.sourceServerLabel ||
      typeof p.targetServerLabel !== "string" ||
      !p.targetServerLabel ||
      typeof p.creditCost !== "number" ||
      !Number.isSafeInteger(p.creditCost) ||
      p.creditCost < 0 ||
      typeof p.targetIceIndex !== "number" ||
      !Number.isSafeInteger(p.targetIceIndex) ||
      p.targetIceIndex < 0
    )
      throw Error("public_run_start_ice_move_result_binding_missing");
    for (const key of [
      "fortRunWindowAbility",
      "sourceDefinitionId",
      "targetDefinitionId",
      "sourceServerLabel",
      "targetServerLabel",
      "creditCost",
      "movedIceCount",
      "targetIceIndex",
    ] as const)
      context[key] = p[key];
  }
  if (
    p.runStartIceMoveDecision === "offered" ||
    p.runStartIceMoveDecision === "declined"
  ) {
    const ids = p.runStartIceMoveSourceDefinitionIds;
    if (
      typeof ids !== "string" ||
      !/^\d+(,\d+)*$/u.test(ids) ||
      ids.split(",").some((id) => !isCardDefinitionId(Number(id))) ||
      typeof p.runStartIceMoveTargetServerLabel !== "string" ||
      !p.runStartIceMoveTargetServerLabel
    )
      throw Error("public_run_start_ice_move_window_binding_missing");
    context.runStartIceMoveDecision = p.runStartIceMoveDecision;
    context.runStartIceMoveSourceDefinitionIds = ids;
    context.runStartIceMoveTargetServerLabel =
      p.runStartIceMoveTargetServerLabel;
  }
}
