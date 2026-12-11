import type { CardDefinitionId } from "@netgrid/shared";
import { assertStrengthCounterTransferRule } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
/** One canonical rule per source, independent of live source activity. */
export function strengthTransferRule(definitionId: CardDefinitionId) {
  const rules =
    cardImplementationForDefinitionId(definitionId)?.fortRunWindows?.filter(
      (rule) => rule.kind === "transfer_strength_counter_after_pass",
    ) ?? [];
  if (rules.length > 1) throw Error("STRENGTH_TRANSFER_RULE_AMBIGUOUS");
  const rule = rules[0];
  if (!rule) return;
  assertStrengthCounterTransferRule(rule);
  return rule;
}
