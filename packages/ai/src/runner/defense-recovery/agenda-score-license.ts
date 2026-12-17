import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";

export function runnerAgendaScoreLicenseInstall(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): string | undefined {
  const view = input.playerView;
  const badPublicity =
    view.opponent.identity.counterDisplays?.find(
      (counter) => counter.counterType === "bad_publicity",
    )?.amount ??
    view.runnerNextRunBadPublicityCredits ??
    0;
  if (
    input.side !== "runner" ||
    view.pendingChoice ||
    view.run ||
    badPublicity < 3 ||
    badPublicity >= 7 ||
    view.own.agendaPoints + 2 >= view.agendaPointsToWin ||
    view.own.credits < 8
  )
    return;
  return candidates.find(
    (candidate) =>
      candidate.sourceDefinitionId !== undefined &&
      planningCardByDefinitionId(candidate.sourceDefinitionId)?.engine
        .runnerAgendaScoreLicense !== undefined &&
      input.legalActions.some(
        (a) =>
          a.actionId === candidate.actionId &&
          a.type === "install_card" &&
          a.expiresAtStateVersion === view.stateVersion,
      ),
  )?.actionId;
}
