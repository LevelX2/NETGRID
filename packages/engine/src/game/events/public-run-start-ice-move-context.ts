import { isCardDefinitionId, type LegalAction, type PublicEventPayload } from "@netgrid/shared";

const KIND = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
const SWAP_KIND = "swap_rezzed_ice_between_forts_at_run_start";

/** Project only bound public facts; other installed identities remain hidden. */
export function applyPublicRunStartIceMoveContext(
  action: LegalAction & Pick<PublicEventPayload, "runStartIceMovement">,
  context: Record<string, unknown>,
): void {
  const p = action.payload;
  if (!p) return;
  const movement = action.runStartIceMovement;
  if (movement) {
    // Whitelist the public receipt. In particular, never forward an option,
    // a source instance ID or the list of potential ICE targets.
    const { runId, serverId, payment, sources } = movement;
    context.runStartIceMovement = {
      runId, serverId,
      ...(payment ? { payment: {
        sourceDefinitionId: payment.sourceDefinitionId,
        creditCost: payment.creditCost,
        originServerId: payment.originServerId,
        sourceRootPosition: payment.sourceRootPosition,
      } } : {}),
      ...(sources ? { sources: sources.map(({ kind, sourceDefinitionId, sourceRootPosition, creditCost }) =>
        ({ kind, sourceDefinitionId, sourceRootPosition, creditCost })) } : {}),
    } satisfies NonNullable<PublicEventPayload["runStartIceMovement"]>;
  }
  const swap = p.fortRunWindowAbility === SWAP_KIND;
  if (p.fortRunWindowAbility === KIND || swap) {
    if (
      !movement?.payment ||
      p.movedIceCount !== (swap ? 2 : 1) ||
      !isCardDefinitionId(p.sourceDefinitionId) ||
      !isCardDefinitionId(p.targetDefinitionId) ||
      (swap && (typeof p.sourceServerLabel !== "string" || !p.sourceServerLabel ||
        typeof p.targetServerLabel !== "string" || !p.targetServerLabel)) ||
      typeof p.creditCost !== "number" ||
      !Number.isSafeInteger(p.creditCost) ||
      p.creditCost < 0 ||
      typeof p.targetIceIndex !== "number" ||
      !Number.isSafeInteger(p.targetIceIndex) ||
      p.targetIceIndex < 0 ||
      typeof p.sourceIceIndex !== "number" ||
      !Number.isSafeInteger(p.sourceIceIndex) ||
      p.sourceIceIndex < 0 ||
      (swap && !isCardDefinitionId(p.exchangedDefinitionId))
    )
      throw Error("public_run_start_ice_move_result_binding_missing");
    for (const key of [
      "fortRunWindowAbility",
      "sourceDefinitionId",
      "targetDefinitionId",
      "creditCost",
      "movedIceCount",
      "sourceIceIndex",
      "targetIceIndex",
    ] as const)
      context[key] = p[key];
    if (swap) {
      context.exchangedDefinitionId = p.exchangedDefinitionId;
      context.sourceServerLabel = p.sourceServerLabel;
      context.targetServerLabel = p.targetServerLabel;
    }
  }
  for (const prefix of ["runStartIceMove", "runStartIceSwap"] as const) {
    const decision = p[`${prefix}Decision`];
    if (decision !== "offered" && decision !== "declined") continue;
    if (prefix === "runStartIceMove") {
      if (!movement?.sources?.some(s => s.kind === "move"))
        throw Error("public_run_start_ice_move_window_binding_missing");
      context.runStartIceMoveDecision = decision;
      continue;
    }
    const ids = p[`${prefix}SourceDefinitionIds`];
    const label = p[`${prefix}TargetServerLabel`];
    if (
      !movement?.sources?.length ||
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
