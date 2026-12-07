import { basicTagActionCosts } from "@netgrid/engine";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import { runnerDamageThreatAssessment } from "../../runner-damage-threat-assessment";

/** The existing run owner values this optional exchange; the resolver only copies its binding. */
export function runnerTagCreditSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const take = choice?.options.find((o) => o.id === "take_tags");
  const tags = take?.metadata?.tagAmount,
    gain = take?.metadata?.creditAmount;
  const card =
    typeof choice?.sourceCardDefinitionId === "number"
      ? planningCardByDefinitionId(choice.sourceCardDefinitionId)
      : undefined;
  const rule = card?.engine.successfulRunFollowups?.find(
    (r) =>
      r.kind === "optional_tags_for_credits" &&
      r.tagAmount === tags &&
      r.creditAmount === gain,
  );
  const own = input.playerView.own;
  if (
    !choice ||
    choice.source !== "successful_run.tags_for_credits" ||
    !run?.successful ||
    run.phase !== "access" ||
    !choice.sourceCardInstanceId ||
    !rule ||
    choice.choiceId !==
      `successful_run.tags_for_credits:${run.runId}:${choice.sourceCardInstanceId}:${input.playerView.stateVersion}` ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline") ||
    take?.value !== "take_tags" ||
    typeof tags !== "number" ||
    !Number.isSafeInteger(tags) ||
    tags <= 0 ||
    typeof gain !== "number" ||
    !Number.isSafeInteger(gain) ||
    gain <= 0 ||
    typeof own.tags !== "number" ||
    !Number.isSafeInteger(own.tags)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "The run owner requires the exact source, canonical exchange and current options.",
    );
  const cleanup = basicTagActionCosts().removeTag;
  const totalTags = own.tags + tags;
  const threat = runnerDamageThreatAssessment(input);
  // Current capacity and public base-rule costs only; no promise of future access outcomes.
  const recoverable =
    own.clicks >= totalTags * cleanup.clicks &&
    own.credits + gain >= totalTags * cleanup.credits;
  const worthwhile = gain > tags * cleanup.credits;
  const critical = threat.flatlineRisk.level === "critical";
  return [recoverable && worthwhile && !critical ? "take_tags" : "decline"];
}
