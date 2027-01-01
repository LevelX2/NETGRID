import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  readCorpStoredAccessLimitQuote,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
function rule(id: number | undefined) {
  return id === undefined
    ? undefined
    : planningCardByDefinitionId(id)?.engine.successfulRunFollowups?.find(
        (f) => f.kind === "corp_stored_access_limit",
      );
}
export function isStoredAccessLimitSource(id: number | undefined) {
  return rule(id) !== undefined;
}

function bindingFailure(
  input: AiDecisionInput,
  action: LegalAction,
  reason: string,
): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    owner: "rules_contract",
    unresolvedActionIds: [action.actionId],
    removalCondition: `Supply the current stored-access quote, source, capability, fort and full price binding: ${reason}.`,
  });
}

function facts(input: AiDecisionInput, action: LegalAction) {
  const raw = action.payload?.corpStoredAccessLimitQuoteJson;
  if (typeof raw !== "string")
    return bindingFailure(input, action, "missing quote");
  const q = readCorpStoredAccessLimitQuote(JSON.parse(raw));
  const id = action.source;
  const card = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.servers.flatMap((s) => s.root),
  ].find((c) => c.instanceId === id);
  const r = rule(card?.definitionId);
  if (
    !q ||
    !card?.known ||
    !r ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    action.expiresAtStateVersion !== q.stateVersion ||
    action.side !== "corp" ||
    q.sourceId !== id ||
    q.sourceDefinitionId !== card.definitionId ||
    q.maximum !== r.maximum ||
    q.capabilityId !==
      canonicalCapabilityId(card.definitionId!, r.capabilityKey) ||
    q.runId !== (input.playerView.run?.runId ?? null) ||
    q.context !== (action.type === "install_card" ? "install" : "rez") ||
    (action.type === "install_card"
      ? action.payload?.serverId !== q.serverId
      : !input.playerView.servers
          .find((s) => s.id === q.serverId)
          ?.root.includes(card))
  )
    return bindingFailure(input, action, "source, fort or state drift");
  if (
    q.complete &&
    (action.costs.some((c) =>
      Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
    ) ||
      q.currentCredits !==
        actionCreditCost(action) ||
      q.currentClicks !== actionClickCost(action))
  )
    return bindingFailure(input, action, "current price");
  return { q, card, action };
}

export function storedAccessLimitPreparationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  if (
    !isStoredAccessLimitSource(candidate.sourceDefinitionId) ||
    !["install_card", "rez_card"].includes(candidate.actionType)
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  )!;
  const { q } = facts(input, action);
  const effects = candidate.cardContextFunctionalEffects?.filter(
    (e) => e.storedAccessLimit !== undefined,
  );
  if (
    effects?.length !== 1 ||
    effects[0]!.storedAccessLimit!.capabilityId !== q.capabilityId ||
    effects[0]!.storedAccessLimit!.maximum !== q.maximum ||
    effects[0]!.storedAccessLimit!.upgradeAccess !== "source_only"
  )
    return bindingFailure(input, action, "compiled hint");
  if (
    !q.complete ||
    q.serverId === "new_remote" ||
    q.beforeStoredAccesses - q.afterStoredAccesses + q.protectedUpgrades <=
      2 * q.upgradesWithAccessEffects
  )
    return;
  if (
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length ||
    candidate.costProfile.creditCost !== q.currentCredits ||
    candidate.costProfile.clickCost !== q.currentClicks
  )
    return bindingFailure(input, action, "semantic price");
  if (
    q.currentCredits + q.remainingRezCredits > input.playerView.own.credits ||
    q.currentClicks > input.playerView.own.clicks
  )
    return;
  const server = input.playerView.servers.find((s) => s.id === q.serverId)!;
  if (
    server.root.some(
      (c) =>
        c.instanceId !== q.sourceId &&
        c.rezzed &&
        !c.maintenance &&
        (rule(c.definitionId)?.maximum ?? Infinity) <= q.maximum,
    )
  )
    return;
  const expense = q.currentCredits + q.remainingRezCredits;
  const funded = {
    ...candidate,
    costProfile: { ...candidate.costProfile, creditCost: expense },
  };
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      funded,
      q.serverId,
      scoreProjects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      q.creditsAfterPreparation,
      input.playerView.own.clicks - q.currentClicks,
    )
  )
    return;
  return {
    kind: "generic",
    defenseId: `stored-access-preparation:${q.sourceId}:${q.serverId}`,
    serverId: q.serverId,
    phase: "prepare_access_protection",
    sourceCardInstanceId: q.sourceId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    actionIds: [action.actionId],
    urgent: Boolean(input.playerView.run),
    value:
      220 +
      45 * (q.protectedUpgrades - 2 * q.upgradesWithAccessEffects) +
      50 * (q.beforeStoredAccesses - q.afterStoredAccesses) -
      expense * 10,
    evidenceCode: `stored_access_limit_conditional_preparation:${q.context}`,
  };
}
