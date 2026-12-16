import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { validateRunnerAgendaSubtypePreparationQuote } from "../../actions/runner-agenda-subtype-preparation-facts";
import type { RunnerRemoteContestSignalDraft } from "./remote-contest-route-assessment";

export function runnerAgendaSubtypeLicensePreparationSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerRemoteContestSignalDraft[] {
  if (input.playerView.run || input.playerView.pendingChoice) return [];
  return input.legalActions.flatMap((action) => {
    const q = validateRunnerAgendaSubtypePreparationQuote(action);
    const own =
      action.type === "install_card"
        ? input.playerView.own.gripOrHq
        : (input.playerView.own.rig ?? []);
    if (
      !q ||
      q.stateVersion !== input.playerView.stateVersion ||
      !own.some(
        (c) =>
          c.instanceId === action.source &&
          c.definitionId === q.sourceDefinitionId,
      ) ||
      !candidates.some((c) => c.actionId === action.actionId)
    )
      return [];
    const server = input.playerView.servers.find(
      (s) => s.id === q.targetServerId,
    );
    if (
      !server ||
      server.ice.length > 0 ||
      server.root.some((c) => !c.known || (c.type !== "agenda" && !c.rezzed)) ||
      !server.root.some(
        (c) =>
          c.type === "agenda" &&
          c.definitionId === q.agendaDefinitionId &&
          (c.agendaPoints ?? 0) + input.playerView.own.agendaPoints + 1 >=
            input.playerView.agendaPointsToWin,
      )
    )
      return [];
    return [
      {
        contestId: `remote:${q.targetServerId}:agenda_subtype`,
        serverId: q.targetServerId,
        purpose: "contest" as const,
        knownAgendaThreat: true,
        certifiedAgendaSubtypeVictory: true as const,
        reachable: true,
        marginalValue: 1125,
        evidenceCode: `runner_agenda_subtype_preparation_win:${q.targetServerId}`,
        preparationActionIds: [q.preparationActionId],
        routePreparation: "prepare_access_payoff" as const,
      },
    ];
  });
}
