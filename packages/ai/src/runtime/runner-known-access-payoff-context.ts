import { visibleServerAccessCards } from "./visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput } from "@netgrid/shared";

import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { evaluateKnownCentralAccessPayoff } from "../known-central-access-payoff";
import { evaluateKnownRemoteAccessPayoff } from "../known-remote-access-payoff";
import { projectKnownCorpCardAccessEffect } from "./known-corp-card-access-effect-projection";

/** A safe completed path can still pay out without stealing or trashing a root. */
export function runnerCurrentRunHasSafeCompletionReward(
  input: AiDecisionInput,
): boolean {
  const run = input.playerView.run;
  if (
    input.side !== "runner" ||
    run?.phase !== "movement" ||
    run.position?.kind !== "server" ||
    run.successful
  )
    return false;
  const continuation = input.legalActions.find(
    (action) => action.type === "continue_run",
  );
  if (
    !actionMatchesCurrentDecision(input, continuation) ||
    continuation.costs.some(
      (cost) => (cost.credits ?? 0) !== 0 || (cost.clicks ?? 0) !== 0,
    )
  )
    return false;
  const accessServerId =
    run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId;
  const server = input.playerView.servers.find(
    (server) => server.id === accessServerId,
  );
  if (
    !server ||
    visibleServerAccessCards(server).some((card) => {
      if (!card.known || !card.definitionId) return true;
      const effect = projectKnownCorpCardAccessEffect({
        input,
        sourceDefinitionId: card.definitionId,
        sourceCard: card,
      });
      return effect.status === "unknown" || effect.threatValue > 0;
    })
  )
    return false;
  return runnerRigHasSuccessfulRunCreditReward(input);
}

export function runnerRigHasSuccessfulRunCreditReward(
  input: AiDecisionInput,
): boolean {
  return (input.playerView.own.rig ?? []).some((card) => {
    if (!card.known || !card.definitionId || !card.rezzed) return false;
    const effect = planningCardByDefinitionId(card.definitionId)?.engine
      .uniqueDirectLongtail;
    return (
      effect?.kind === "successful_run_end_credit_resource" && effect.amount > 0
    );
  });
}

/** Shared access-owner adapter for a freshly quoted central continuation. */
export function runnerKnownCentralAccessPayoff(
  input: AiDecisionInput,
  serverId: string,
) {
  return evaluateKnownCentralAccessPayoff(input, serverId);
}

/** Shared access-owner adapter for a freshly quoted current Run continuation. */
export function runnerKnownRemoteAccessPayoff(
  input: AiDecisionInput,
  serverId: string,
) {
  return evaluateKnownRemoteAccessPayoff(input, serverId);
}

export function runnerRemoteHasKnownNoCurrentPayoff(
  input: AiDecisionInput,
  serverId: string,
): boolean {
  return runnerKnownRemoteAccessPayoff(input, serverId).knownNoCurrentPayoff;
}
