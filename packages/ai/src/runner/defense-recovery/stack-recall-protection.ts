import { isChoiceSourceOf } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { visibleNegotiationReplacementCost } from "../../actions/negotiated-choice-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

/** The recall cannot save any card in the stack. Only its currently offered
 * installed targets can justify spending a prevention source. */
export function selectedRunnerRecallProtection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (
    input.side !== "runner" ||
    !choice ||
    !choice.options.some(
      (option) => option.metadata?.runnerRecallProtectTargetIds,
    )
  )
    return;
  if (exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Recall prevention requires the current Engine action.",
    );
  const targetStage = isChoiceSourceOf(
    choice.source,
    "v120.event_modification.trash_targets",
  );
  const rig = (view.own.rig ?? []).filter(
    (c) => c.known && c.controller === "runner",
  );
  const candidates = choice.options
    .flatMap((option) => {
      const metadata = option.metadata;
      const ids = metadata?.runnerRecallProtectTargetIds;
      if (!metadata || !ids || option.selectable === false) return [];
      const source = rig.find(
        (c) =>
          c.instanceId ===
          (metadata.sourceCardInstanceId ?? choice.sourceCardInstanceId),
      );
      const profile =
        source?.definitionId === undefined
          ? undefined
          : planningCardByDefinitionId(source.definitionId)?.engine
              .trashPreventionSources?.[metadata.preventionSourceIndex ?? 0];
      const protectedCards = ids.flatMap((id) =>
        rig.filter((c) => c.instanceId === id),
      );
      if (!source || !profile || protectedCards.length !== ids.length)
        return [];
      const value = protectedCards
        .map((c) => visibleNegotiationReplacementCost(c) + 1)
        .sort((a, b) => b - a);
      const total = value
        .slice(0, profile.mode === "one_card" || targetStage ? 1 : value.length)
        .reduce((sum, item) => sum + item, 0);
      const cost =
        profile.cost.kind === "trash_source"
          ? visibleNegotiationReplacementCost(source) + 1
          : (metadata.creditCost ?? 0);
      return [{ id: option.id, value: targetStage ? total : total - cost }];
    })
    .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  if (targetStage) {
    const selected = candidates.slice(0, choice.maxSelections);
    if (selected.length >= choice.minSelections)
      return selected.map((c) => c.id);
  } else {
    const top = candidates[0];
    if (top && top.value > 0) return [top.id];
    const pass = choice.options.find(
      (option) => option.id === "pass" && option.selectable !== false,
    );
    if (pass) return [pass.id];
  }
  throw unresolvedChoiceFailure(
    input,
    action,
    "Recall prevention cannot select outside the visible installed targets.",
  );
}
