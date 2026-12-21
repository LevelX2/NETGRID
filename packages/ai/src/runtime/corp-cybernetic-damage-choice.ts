import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { exactCurrentChoiceAction } from "./plan-bound-choice-contract";

export function selectedCorpCyberneticDamageTargets(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.side !== "corp" ||
    choice.source !== "card_implementation.runner_installed_multi_trash" ||
    choice.sourceCardDefinitionId === undefined
  )
    return;
  const rule = planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
    .corpUtility;
  if (rule?.kind !== "trash_cybernetics_then_unpreventable_meat_damage") return;
  if (
    choice.kind !== "select_cards" ||
    choice.minSelections !== 0 ||
    choice.maxSelections < 1 ||
    choice.maxSelections > rule.maximumTargets ||
    choice.selectionOrdering !== "ordered" ||
    choice.visibility !== "public" ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw Error("corp_cybernetic_damage_choice_unbound");
  const seen = new Set<string>();
  const visible = input.playerView.opponent.rig ?? [];
  return choice.options
    .filter((o) => o.selectable !== false)
    .map((o) => {
      const target = visible.find((c) => c.instanceId === o.value);
      if (
        !target?.known ||
        target.owner !== "runner" ||
        target.controller !== "runner" ||
        target.type !== "hardware" ||
        !target.subtypes?.includes("cybernetics") ||
        o.id !== `target_${target.instanceId}` ||
        seen.has(target.instanceId)
      )
        throw Error("corp_cybernetic_damage_target_unbound");
      seen.add(target.instanceId);
      return { id: o.id, value: target.installCost ?? 0 };
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
    .slice(0, choice.maxSelections)
    .map((o) => o.id);
}
