import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

/** Mechanical parameters come from this action's capability, never its spelling. */
export function boundMakeRunEffect(
  input: AiDecisionInput,
  action: LegalAction,
  definitionId: number | undefined,
) {
  const key = action.payload?.cardImplementationAbilityKey;
  if (key === undefined) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the exact canonical Make-Run capability and its independent replacement parameters.",
    });
  };
  const abilities =
    definitionId && typeof key === "string"
      ? planningCardByDefinitionId(definitionId)?.engine.abilities?.filter(
          (a) => a.capabilityKey === key,
        )
      : undefined;
  if (
    abilities?.length !== 1 ||
    typeof key !== "string" ||
    !definitionId ||
    (action.payload?.cardImplementationAbilityId !== undefined &&
      action.payload.cardImplementationAbilityId !==
        canonicalCapabilityId(definitionId, abilities[0]!.capabilityKey))
  )
    return fail();
  const effects = abilities[0]!.effects.filter((e) => e.kind === "make_run");
  if (effects.length > 1) return fail();
  const e = effects[0];
  if (
    e &&
    [
      e.successfulRunCreditLoss,
      e.successfulRunRunnerCreditGain,
      e.successfulRunRunnerTagGain,
      e.successfulRunPrivateLookCount,
    ].some((n) => n !== undefined && (!Number.isSafeInteger(n) || n < 0))
  )
    return fail();
  return e;
}
