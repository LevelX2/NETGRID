import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

export function runnerCyberPsychosisRemovalValues(input: AiDecisionInput): Record<string, number> {
  const { own } = input.playerView;
  const status = own.runnerCyberPsychosis;
  if (input.side !== "runner" || own.clicks < 2 || !status || status.markers !== 1) return {};
  const rule = planningCardByDefinitionId(status.sourceDefinitionId)?.engine.corpUtility;
  if (rule?.kind !== "grant_runner_cyber_psychosis") return {};
  return Object.fromEntries(input.legalActions.flatMap((action) => {
    const p = action.payload;
    if (action.type !== "trigger_ability" || !actionMatchesCurrentDecision(input, action) ||
        p?.runnerAbility !== "remove_runner_cyber_psychosis" ||
        p.sourceDefinitionId !== status.sourceDefinitionId || p.cyberPsychosisMarkers !== status.markers ||
        action.costs.length !== 1 || action.costs[0]?.clicks !== rule.removalClickCost) return [];
    const card = own.rig?.find((c) => c.known && c.type === "hardware" &&
      c.instanceId === action.source && c.definitionId === p.cyberPsychosisHardwareDefinitionId &&
      c.subtypes?.includes("cybernetics"));
    if (!card || (own.memoryUsed ?? 0) > (own.memoryLimit ?? 0) - (card.memoryLimitBonus ?? 0)) return [];
    const target = card.definitionId === undefined ? undefined : planningCardByDefinitionId(card.definitionId);
    if ((target?.engine.damagePreventionSources?.length ?? 0) > 0) return [];
    const cost = card.installCost ?? 0;
    if (cost > 4) return [];
    return [[action.actionId, 295 - 14 * cost - 10 * Object.keys(card.counters ?? {}).length]];
  }));
}
