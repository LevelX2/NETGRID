import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

/** The existing Run owner values denial of public, inactive Corp reserves.
 * No installed ICE strength/path changes are claimed by this zone move. */
export function runnerSparePartReturnSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const source = choice?.sourceCardDefinitionId
    ? planningCardByDefinitionId(choice.sourceCardDefinitionId)
    : undefined;
  const effects = source?.engine.abilities
    ?.flatMap((a) => a.effects)
    .filter(
      (e) =>
        e.kind === "make_run" &&
        (e.successfulRunReturnSparePart || e.lockSparePartOnRun),
    );
  const salvage = effects?.some(
    (effect) =>
      effect.kind === "make_run" &&
      typeof effect.successfulRunReturnSparePart === "object" &&
      effect.successfulRunReturnSparePart.kind === "salvage_public_spare_part",
  );
  const invalid = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "Spare-part denial requires the exact public run, source, options and current Engine choice.",
    );
  if (
    !choice ||
    choice.source !== "successful_run.return_spare_part" ||
    !source ||
    effects?.length !== 1 ||
    !choice.sourceCardInstanceId ||
    Boolean(salvage) !== (choice.presentationKey === "spare_part_salvage") ||
    !run ||
    (effects.some((e) => e.kind === "make_run" && e.lockSparePartOnRun)
      ? run.successful || run.phase !== "approach_ice"
      : !run.successful ||
        run.phase !== "access" ||
        !effects.some(
          (e) => e.kind === "make_run" && e.successfulRunReturnSparePart,
        )) ||
    choice.choiceId !==
      `${choice.source}:${run.runId}:${input.playerView.stateVersion}` ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.side !== "runner" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !action.choiceRequirements?.some((r) => r.choiceId === choice.choiceId) ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline")
  )
    throw invalid();
  const targets = choice.options
    .filter((o) => o.id !== "decline")
    .map((option) => {
      const id = option.metadata?.targetDefinitionId;
      const card =
        typeof id === "number" ? planningCardByDefinitionId(id) : undefined;
      if (
        !card ||
        (!salvage && card.side !== "corp") ||
        option.id !== option.value ||
        option.id !== option.metadata?.targetCardInstanceId ||
        option.metadata?.targetServerId !== run.attackedServerId
      )
        throw invalid();
      // The part is not installed. Deny its future material option; printed rez
      // investment is a bounded tie-break, not a claim about a future ICE path.
      const rez = card.engine.characteristics.numeric.rezCost;
      return {
        id: option.id,
        value:
          card.side === "runner"
            ? -1
            : 1 + (typeof rez === "number" ? Math.min(20, rez) : 0),
      };
    });
  if (!targets.length) throw invalid();
  targets.sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  return [targets[0]!.value < 0 ? "decline" : targets[0]!.id];
}
