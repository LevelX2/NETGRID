import type {
  GameState,
  LegalAction,
  PublicEventPayload,
} from "@netgrid/shared";
import { HOSTED_CREDIT_WITHDRAWAL } from "../../ability-engine/hosted-credit-withdrawal";

export function publicHostedCreditWithdrawalContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "hostedCreditWithdrawal"> {
  const result: NonNullable<PublicEventPayload["hostedCreditWithdrawal"]> = {};
  const prior = before.pendingChoice,
    next = state.pendingChoice;
  if (
    prior?.source === HOSTED_CREDIT_WITHDRAWAL &&
    action.type === "resolve_choice"
  ) {
    // The public source can leave play at the empty-reserve checkpoint.
    const source = before.cardInstances[prior.sourceCardInstanceId!];
    const effect = action.resolvedEffects?.find(
      (e) =>
        e.kind === "take_hosted_credits" &&
        e.sourceDefinitionId === prior.sourceCardDefinitionId,
    );
    if (
      !source?.rezzed ||
      !source.faceup ||
      effect?.amount === undefined ||
      effect.remainingCounters === undefined
    )
      throw Error("public_hosted_withdrawal_result_missing");
    result.resolved = {
      sourceDefinitionId: source.definitionId,
      amount: effect.amount,
      storedCredits: effect.remainingCounters,
      poolCredits: state.corp.credits,
    };
  }
  if (
    next?.source === HOSTED_CREDIT_WITHDRAWAL &&
    next.choiceId !== prior?.choiceId
  ) {
    const source = state.cardInstances[next.sourceCardInstanceId!];
    const maximum = next.options.at(-1)?.value;
    if (!source?.rezzed || !source.faceup || typeof maximum !== "number")
      throw Error("public_hosted_withdrawal_source_missing");
    result.opened = {
      sourceDefinitionId: source.definitionId,
      maximum,
      storedCredits: source.counters?.bit ?? 0,
    };
  }
  return result.opened || result.resolved
    ? { hostedCreditWithdrawal: result }
    : {};
}
