import { isCardDefinitionId, type LegalAction } from "@netgrid/shared";

const KIND = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
const SWAP_KIND = "swap_rezzed_ice_between_forts_at_run_start";

/** Project only bound public facts; other installed identities remain hidden. */
export function applyPublicRunStartIceMoveContext(
  action: LegalAction,
  context: Record<string, unknown>,
): void {
  const p = action.payload;
  if (!p) return;
  const swap = p.fortRunWindowAbility === SWAP_KIND;
  if (p.fortRunWindowAbility === KIND || swap) {
    if (
      p.movedIceCount !== (swap ? 2 : 1) ||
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
      p.targetIceIndex < 0 ||
      (swap &&
        (!isCardDefinitionId(p.exchangedDefinitionId) ||
          typeof p.sourceIceIndex !== "number" ||
          !Number.isSafeInteger(p.sourceIceIndex) ||
          p.sourceIceIndex < 0))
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
    if (swap) {
      context.exchangedDefinitionId = p.exchangedDefinitionId;
      context.sourceIceIndex = p.sourceIceIndex;
    }
  }
  for (const prefix of ["runStartIceMove", "runStartIceSwap"] as const) {
    const decision = p[`${prefix}Decision`];
    if (decision !== "offered" && decision !== "declined") continue;
    const ids = p[`${prefix}SourceDefinitionIds`];
    const label = p[`${prefix}TargetServerLabel`];
    if (
      typeof ids !== "string" ||
      !/^\d+(,\d+)*$/u.test(ids) ||
      ids.split(",").some((id) => !isCardDefinitionId(Number(id))) ||
      typeof label !== "string" ||
      !label
    )
      throw Error("public_run_start_ice_move_window_binding_missing");
    context[`${prefix}Decision`] = decision;
    context[`${prefix}SourceDefinitionIds`] = ids;
    context[`${prefix}TargetServerLabel`] = label;
  }
}
