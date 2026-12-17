import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { DefenseState } from "./defense-types";

export const scoreBonusResponseSource = "scored_agenda.runner_bonus_response";
export type ScoreBonusDefenseBinding = {
  actionId: string;
  choiceId: string;
  version: number;
  optionId: string;
  fingerprint: string;
};

export function runnerScoreBonusInterruptInstall(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): string | undefined {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.pendingChoice ||
    view.run ||
    view.own.credits < 6 ||
    view.opponent.agendaPoints < view.agendaPointsToWin - 4
  )
    return;
  if (
    view.own.rig?.some(
      (card) =>
        card.definitionId !== undefined &&
        planningCardByDefinitionId(card.definitionId)?.engine
          .runnerScoreBonusInterrupt,
    )
  )
    return;
  return candidates.find(
    ({ actionId, sourceDefinitionId }) =>
      sourceDefinitionId !== undefined &&
      planningCardByDefinitionId(sourceDefinitionId)?.engine
        .runnerScoreBonusInterrupt &&
      input.legalActions.some(
        (a) =>
          a.actionId === actionId &&
          a.type === "install_card" &&
          a.expiresAtStateVersion === view.stateVersion,
      ),
  )?.actionId;
}

export function runnerScoreBonusResponse(
  input: AiDecisionInput,
): ScoreBonusDefenseBinding | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "runner" || choice?.source !== scoreBonusResponseSource)
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const pass = choice.options.find(
    (option) => option.id === "pass" && option.selectable !== false,
  );
  if (!action || !pass) throw Error("SCORE_BONUS_PLAN_CHOICE_UNBOUND");
  const gainToWin = view.agendaPointsToWin - view.opponent.agendaPoints;
  const pay = choice.options.find((option) => {
    const m = option.metadata;
    if (
      option.selectable === false ||
      !option.id.startsWith("interrupt:") ||
      !m ||
      m.amount !== 6 ||
      view.own.credits < m.amount
    )
      return false;
    const points = m.secondaryAmount ?? 0;
    const credits = m.creditAmount ?? 0;
    const cards = m.scoreBonusOptionalDraw ?? 0;
    if (gainToWin <= 0) return false;
    if (points >= gainToWin) return true;
    return (
      (points >= 2 && gainToWin <= 4 && view.own.credits >= 8) ||
      (credits >= 8 && view.opponent.credits <= 3 && view.own.credits >= 9) ||
      (cards >= 3 &&
        view.opponent.deckCount > cards &&
        view.opponent.handCount <= 2 &&
        view.own.credits >= 10)
    );
  });
  return {
    actionId: action.actionId,
    choiceId: choice.choiceId,
    version: choice.stateVersion,
    optionId: pay?.id ?? pass.id,
    fingerprint: JSON.stringify(choice.options),
  };
}

export function selectedRunnerScoreBonusResponse(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "runner.defense_and_recovery" &&
      instance.executionState === "executor",
  );
  const defense = executor?.moduleState as DefenseState | undefined;
  const stored =
    defense?.phase === "score_bonus_response"
      ? defense.signals.scoreBonusBinding
      : undefined;
  const now = runnerScoreBonusResponse(input);
  if (
    !stored ||
    !now ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    action.actionId !== now.actionId ||
    JSON.stringify(stored) !== JSON.stringify(now)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Score prevention requires a current bound option.",
    );
  return [stored.optionId];
}
