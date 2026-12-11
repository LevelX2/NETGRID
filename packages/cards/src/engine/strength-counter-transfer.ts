import type { CardFortRunWindowImplementation } from "./definition-domain-contracts";
import type { DeepReadonly } from "../serializable";
type Rule = Extract<
  CardFortRunWindowImplementation,
  { kind: "transfer_strength_counter_after_pass" }
>;
/** Shared CardSpec shape contract for Engine execution and Planning compilation. */
export function assertStrengthCounterTransferRule(
  rule: DeepReadonly<Rule>,
): void {
  if (
    !["puzzle", "acid", "leech"].includes(rule.counterType) ||
    !Number.isSafeInteger(rule.removeAmount) ||
    rule.removeAmount <= 0 ||
    !Number.isSafeInteger(rule.transferAmount) ||
    rule.transferAmount <= 0 ||
    !Number.isSafeInteger(rule.alternatives?.credits) ||
    rule.alternatives.credits < 0 ||
    rule.alternatives.forgoNextAction !== true ||
    rule.counterEffect?.kind !== "ice_and_icebreaker_strength" ||
    !Number.isSafeInteger(rule.counterEffect.amountPerCounter) ||
    rule.counterEffect.amountPerCounter >= 0 ||
    rule.timing !== "after_runner_passes_this_ice" ||
    rule.onEmpty !== "trash_unpreventably" ||
    rule.visibility !== "public"
  )
    throw Error("STRENGTH_TRANSFER_RULE_INVALID");
}
