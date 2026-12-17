import type { AiDecisionInput } from "@netgrid/shared";
import { coreDamageRepairFacts } from "../../actions/runner-core-damage-repair-facts";
import type { RunnerDevelopmentSignal } from "./development-types";

export function coreDamageRepairDevelopments(input: AiDecisionInput) {
  return input.legalActions.flatMap((action) => {
    const q = coreDamageRepairFacts(input, action);
    if (!q) return [];
    const hand = input.playerView.own;
    const retainsCard = hand.gripOrHq.length > hand.maxHandSize;
    const lowCapacity = hand.maxHandSize <= 2;
    const materialNeed =
      lowCapacity || (retainsCard && hand.credits >= q.spec.cost.credits + 3);
    return [
      {
        developmentId: `remove_core_damage:${q.sourceId}`,
        definitionId: q.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: materialNeed
          ? "restore_damage_limited_hand_capacity"
          : "preserve_credits_when_repair_is_not_urgent",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: materialNeed ? "P4" : "P6",
        value: materialNeed
          ? 160 + (retainsCard ? 60 : 0) + q.remaining * 20
          : -q.spec.cost.credits,
        evidenceCode: materialNeed
          ? "runner_core_repair_increases_hand_capacity_without_draw"
          : "runner_core_repair_low_current_need",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
