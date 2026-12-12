import { planningCardByDefinitionId } from "@netgrid/cards/planning";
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
  const card =
    definitionId && typeof key === "string"
      ? planningCardByDefinitionId(definitionId)
      : undefined;
  const capabilities = card?.prospectiveCapabilities.capabilities.filter(
    (capability) =>
      capability.identity.kind === "keyed" &&
      capability.identity.capabilityKey === key,
  );
  const capability = capabilities?.[0];
  if (
    !card ||
    capabilities?.length !== 1 ||
    !capability ||
    capability.identity.kind !== "keyed" ||
    (action.payload?.cardImplementationAbilityId !== undefined &&
      action.payload.cardImplementationAbilityId !==
        capability.identity.canonicalCapabilityId)
  )
    return fail();
  // Deferred and other domain capabilities have their own run contract;
  // a verified identity does not make them an ordinary Make-Run ability.
  if (capability.family !== "abilities") return undefined;
  const abilities = card.engine.abilities?.filter(
    (a) => a.capabilityKey === key,
  );
  if (abilities?.length !== 1) return fail();
  const effects = abilities[0]!.effects.filter((e) => e.kind === "make_run");
  if (effects.length > 1) return fail();
  const e = effects[0];
  if (
    e &&
    [
      e.successfulRunCreditLoss,
      e.successfulRunRunnerCreditGain,
      e.successfulRunBeforeAccessCreditGain,
      e.successfulRunRunnerTagGain,
      e.successfulRunPrivateLookCount,
    ].some((n) => n !== undefined && (!Number.isSafeInteger(n) || n < 0))
  )
    return fail();
  return e;
}
