import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { scoredIceInstallFacts } from "../corp/defense/scored-ice-install";
import {
  unresolvedChoiceFailure,
  type PendingChoice,
} from "./plan-bound-choice-contract";

/** Payload transfer after the resident Defense route has selected the option. */
export function selectedCorpScoredIceInstallOptions(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  if (!executor || portfolio?.stateVersion !== input.playerView.stateVersion)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the current selected Defense executor for scored ICE installation.",
    );
  return planBoundCorpScoredIceInstallOptions(input, action, choice, state);
}

export function planBoundCorpScoredIceInstallOptions(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  moduleState: unknown,
): string[] {
  const state = moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals = state?.signals?.filter(
      (s) =>
        s.kind === "generic" &&
        s.phase === "resolve_scored_ice_install" &&
        s.actionIds?.length === 1 &&
        s.actionIds[0] === action.actionId,
    ),
    signal = signals?.length === 1 ? signals[0] : undefined,
    resolution = signal?.choiceResolution;
  const facts = scoredIceInstallFacts(input, action, choice);
  const fail = () => {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the selected Defense executor and its exact scored source, option, target, cost, action and version.",
    );
  };
  if (
    state?.kind !== "defense" ||
    resolution?.kind !== "scored_ice_install" ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    resolution.sourceCardId !== facts.source.instanceId ||
    signal?.sourceDefinitionIds.length !== 1 ||
    signal.sourceDefinitionIds[0] !== facts.source.definitionId
  )
    return fail();
  const selection = resolution.selection;
  if (selection.kind === "decline")
    return signal.serverId === "declined" ? [] : fail();
  const option = facts.options.find((o) => o.optionId === selection.optionId);
  if (
    !option ||
    JSON.stringify(option) !== JSON.stringify(selection) ||
    signal.serverId !== selection.serverId
  )
    return fail();
  return [selection.optionId];
}
