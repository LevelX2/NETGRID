import type { AiDecisionInput, VisibleChoiceRequest } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerHintProvidesDamagePrevention } from "../../runner-canonical-hint-semantics";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";

export function chooseOrderedProgramUpkeep(
  input: AiDecisionInput,
  options: VisibleChoiceRequest["options"],
): "keep" | "rotate" | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  const source = view.own.rig?.find(
    (card) =>
      card.instanceId === choice?.sourceCardInstanceId &&
      card.definitionId === choice?.sourceCardDefinitionId,
  );
  const stack = source?.orderedHostedPrograms;
  const current = stack?.[0],
    alternative = stack?.[1] ?? current;
  const keep = options.find((option) => option.id === "keep");
  const rotate = options.find((option) => option.id === "rotate");
  const cost = keep?.metadata?.creditCost;
  if (
    input.side !== "runner" ||
    !current?.inPlay ||
    !alternative ||
    keep?.metadata?.targetDefinitionId !== current.definitionId ||
    rotate?.metadata?.targetDefinitionId !== alternative.definitionId ||
    rotate?.metadata?.creditCost !== 0 ||
    typeof cost !== "number" ||
    !Number.isSafeInteger(cost) ||
    cost <= 0 ||
    view.own.credits < cost
  )
    return;
  if (current.definitionId === alternative.definitionId) return "rotate";
  const threat = runnerDamageThreatAssessment(input).flatlineRisk;
  const value = (id: number) => {
    const hint = AI_HINTS_BY_CARD.get(id);
    if (!runnerHintProvidesDamagePrevention(hint)) return 0;
    return threat.level !== "none" ? 4 : 1;
  };
  return value(current.definitionId) - value(alternative.definitionId) > cost
    ? "keep"
    : "rotate";
}
