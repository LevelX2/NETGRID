import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerProgramReserveProfile } from "../../runner-canonical-hint-semantics";
import { assessProgramReserveTargets } from "../rig-coverage/program-reserve-targets";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

/** Existing Run owner delegates program utility to Rig; payload binding happens afterwards. */
export function runnerProgramReserveSelection(
  input: AiDecisionInput,
  action: LegalAction,
): string[] {
  const choice = input.playerView.pendingChoice,
    run = input.playerView.run;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === choice?.sourceCardInstanceId,
  );
  const profile = runnerProgramReserveProfile(
    source?.definitionId
      ? AI_HINTS_BY_CARD.get(source.definitionId)
      : undefined,
  );
  const invalid = () =>
    unresolvedChoiceFailure(
      input,
      action,
      "The reserve choice requires its current source, run, known heap targets and declared waiting rule.",
    );
  if (
    !choice ||
    choice.source !== "successful_run.program_reserve" ||
    !source?.known ||
    source.maintenance ||
    !profile ||
    !run?.successful ||
    run.phase !== "access" ||
    choice.sourceCardDefinitionId !== source.definitionId ||
    choice.choiceId !==
      `successful_run.program_reserve:${run.runId}:${source.instanceId}:${input.playerView.stateVersion}` ||
    choice.stateVersion !== input.playerView.stateVersion ||
    !action.choiceRequirements?.some((r) => r.choiceId === choice.choiceId) ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !choice.options.some((o) => o.id === "decline" && o.value === "decline")
  )
    throw invalid();
  const targets = choice.options
    .filter((o) => o.id !== "decline")
    .map((o) => {
      const card = input.playerView.own.heapOrArchives.find(
        (c) => c.instanceId === o.value,
      );
      if (
        !card?.known ||
        card.type !== "program" ||
        o.id !== card.instanceId ||
        o.metadata?.installDiscount !== profile.installDiscount ||
        o.metadata.successfulRunServerId !== profile.server
      )
        throw invalid();
      return card;
    });
  const selected = assessProgramReserveTargets(input, targets)[0];
  return [selected?.card.instanceId ?? "decline"];
}
