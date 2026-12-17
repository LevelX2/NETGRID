import { validateProtectedRunInstallationQuote } from "../../actions/run-encounter-projection-facts";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { RunnerRunTargetEvaluation } from "../../run-analysis/runner-run-target-types";
import { witnessedKnownAgendaRunEvaluations } from "../../run-analysis/runner-plan-run-route-facts";
import type { RunnerRemoteContestSignalDraft } from "./remote-contest-route-assessment";

export function runnerProtectedRunInstallationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  runTargets: readonly RunnerRunTargetEvaluation[],
): RunnerRemoteContestSignalDraft[] {
  if (input.playerView.run || input.playerView.own.clicks < 2) return [];
  return input.legalActions
    .slice()
    .sort((a, b) => {
      const left = a.runnerProtectedRunInstallationQuote;
      const right = b.runnerProtectedRunInstallationQuote;
      return (
        (left?.creditsAfterVictory ?? 0) - (right?.creditsAfterVictory ?? 0) ||
        (right?.installCredits ?? 0) - (left?.installCredits ?? 0) ||
        b.actionId.localeCompare(a.actionId)
      );
    })
    .flatMap((action) => {
      const quote = validateProtectedRunInstallationQuote(action);
      if (
        !quote ||
        quote.schemaVersion !== 1 ||
        quote.stateVersion !== input.playerView.stateVersion ||
        action.type !== "install_card" ||
        action.side !== "runner" ||
        action.actionId !== quote.installActionId ||
        action.source !== quote.sourceCardInstanceId ||
        !isRemoteServerId(quote.targetServerId) ||
        !input.playerView.own.gripOrHq.some(
          (card) =>
            card.instanceId === quote.sourceCardInstanceId &&
            card.definitionId === quote.sourceDefinitionId,
        ) ||
        !candidates.some((entry) => entry.actionId === action.actionId) ||
        witnessedKnownAgendaRunEvaluations(
          input,
          candidates,
          runTargets,
          quote.targetServerId,
        ).length > 0
      )
        return [];
      const server = input.playerView.servers.find(
        ({ id }) => id === quote.targetServerId,
      );
      if (
        !server?.root.some(
          (card) =>
            card.known &&
            card.type === "agenda" &&
            card.definitionId === quote.agendaDefinitionId &&
            (card.agendaPoints ?? 0) + input.playerView.own.agendaPoints >=
              input.playerView.agendaPointsToWin,
        )
      )
        return [];
      return [
        {
          contestId: `remote:${quote.targetServerId}`,
          serverId: quote.targetServerId,
          purpose: "contest",
          knownAgendaThreat: true,
          reachable: true,
          marginalValue: 1_100,
          evidenceCode: `runner_protected_run_installation_native_win:${quote.targetServerId}`,
          preparationActionIds: [action.actionId],
          routePreparation: "prepare_access_payoff",
        },
      ];
    });
}
