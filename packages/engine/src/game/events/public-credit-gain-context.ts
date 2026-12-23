import { isChoiceSourceOf } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  PublicCreditGainWindow,
  PublicEventPayload,
} from "@netgrid/shared";

type PendingGain = NonNullable<GameState["pendingCorpCreditGainReplacement"]>;

/** Only the gain's publicly known source is published, never the ICE predicate. */
function windowFacts(
  state: GameState,
  pending: PendingGain,
  choiceId: string,
): PublicCreditGainWindow {
  const card = pending.sourceCardId
    ? state.cardInstances[pending.sourceCardId]
    : undefined;
  return {
    choiceId,
    requestedCredits: pending.requestedAmount,
    ...(pending.sourceReason === "unsuccessful_run"
      ? { reason: pending.sourceReason }
      : {}),
    ...(pending.serverId ? { serverId: pending.serverId } : {}),
    ...(pending.serverLabel ? { serverLabel: pending.serverLabel } : {}),
    ...(card && (card.faceup || card.rezzed)
      ? {
          sourceCardInstanceId: card.instanceId,
          sourceDefinitionId: card.definitionId,
        }
      : {}),
  };
}

export function publicCreditGainContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "creditGainReplacement"> {
  const previous = before.pendingCorpCreditGainReplacement;
  const next = state.pendingCorpCreditGainReplacement;
  const result: NonNullable<PublicEventPayload["creditGainReplacement"]> = {};
  if (
    action.type === "resolve_choice" &&
    isChoiceSourceOf(
      before.pendingChoice?.source,
      "investment_firm.credit_gain",
    ) &&
    previous
  ) {
    const redirected = action.payload?.investmentFirmRedirectedAmount;
    const hosted = action.payload?.investmentFirmCreditsAddedTotal;
    const intercepted = action.payload?.creditGainInterceptedAmount;
    if (
      typeof redirected !== "number" ||
      typeof hosted !== "number" ||
      typeof intercepted !== "number" ||
      ![redirected, hosted, intercepted].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      redirected + intercepted > previous.requestedAmount
    )
      throw Error("public_credit_gain_result_binding_invalid");
    const targetId = action.payload?.investmentFirmSelectedSourceCardId;
    const target =
      typeof targetId === "string"
        ? Object.values(state.cardInstances).find(
            (card) => card.instanceId === targetId,
          )
        : undefined;
    if (redirected > 0 && (!target?.rezzed || !target.faceup))
      throw Error("public_credit_gain_target_binding_invalid");
    result.resolved = {
      ...windowFacts(state, previous, before.pendingChoice.choiceId),
      poolCredits: previous.requestedAmount - redirected - intercepted,
      redirectedCredits: redirected,
      hostedCredits: hosted,
      interceptedCredits: intercepted,
      ...(target
        ? {
            targetCardInstanceId: target.instanceId,
            targetDefinitionId: target.definitionId,
          }
        : {}),
    };
  }
  if (
    next &&
    isChoiceSourceOf(
      state.pendingChoice?.source,
      "investment_firm.credit_gain",
    ) &&
    state.pendingChoice.choiceId !== before.pendingChoice?.choiceId
  )
    result.opened = windowFacts(state, next, state.pendingChoice.choiceId);
  return result.opened || result.resolved
    ? { creditGainReplacement: result }
    : {};
}
