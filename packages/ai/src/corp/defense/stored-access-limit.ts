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
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

const source = "successful_run.corp_stored_access_limit";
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
    removalCondition: `Supply the current stored-access quote, source, capability, option and full price binding: ${reason}.`,
  });
}

function facts(input: AiDecisionInput, action: LegalAction) {
  const raw = action.payload?.corpStoredAccessLimitQuoteJson;
  if (typeof raw !== "string")
    return bindingFailure(input, action, "missing quote");
  const q = readCorpStoredAccessLimitQuote(JSON.parse(raw));
  const choice = input.playerView.pendingChoice;
  const resolve = action.type === "resolve_choice";
  const id = resolve ? choice?.sourceCardInstanceId : action.source;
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
    q.context !==
      (resolve
        ? "resolve"
        : action.type === "install_card"
          ? "install"
          : "rez") ||
    (resolve
      ? q.choiceId !== choice?.choiceId ||
        choice?.source !== source ||
        choice.stateVersion !== q.stateVersion ||
        q.optionId !== "use" ||
        choice.sourceCardDefinitionId !== card.definitionId ||
        choice.options.length !== 2 ||
        !["use", "decline"].every((v) =>
          choice.options.some(
            (o) =>
              o.id === v &&
              o.value === v &&
              o.metadata?.amount === r.maximum &&
              o.metadata.targetServerId === q.serverId,
          ),
        )
      : action.type === "install_card"
        ? action.payload?.serverId !== q.serverId
        : !input.playerView.servers
            .find((s) => s.id === q.serverId)
            ?.root.includes(card))
  )
    return bindingFailure(input, action, "source, option or state drift");
  if (
    q.complete &&
    (action.costs.some((c) =>
      Object.keys(c).some((k) => !["credits", "clicks"].includes(k)),
    ) ||
      q.currentCredits !==
        action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) ||
      q.currentClicks !== action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0))
  )
    return bindingFailure(input, action, "current price");
  return { q, card, action, choice };
}

/** The Defense owner compares actual marginal access reduction against keeping
 * the consumable source. No choice helper makes this resource decision. */
export function currentStoredAccessLimitSelection(input: AiDecisionInput) {
  if (
    input.side !== "corp" ||
    input.playerView.pendingChoice?.source !== source
  )
    return;
  const action = exactCurrentChoiceAction(
    input,
    input.playerView.pendingChoice,
  );
  if (!action) throw Error("stored_access_limit_action_missing");
  const f = facts(input, action);
  const use =
    f.q.complete && f.q.beforeStoredAccesses > f.q.afterStoredAccesses;
  return {
    ...f,
    selectedOptionId: use ? ("use" as const) : ("decline" as const),
  };
}

export function storedAccessLimitSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = currentStoredAccessLimitSelection(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("stored_access_limit_semantics_missing");
  return {
    kind: "generic",
    defenseId: `stored-access-limit:${f.choice!.choiceId}`,
    serverId: f.q.serverId,
    phase: "resolve_stored_access_limit",
    sourceDefinitionIds: [f.q.sourceDefinitionId],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode:
      f.selectedOptionId === "use"
        ? "stored_access_limit_reduces_current_access"
        : f.q.complete
          ? "stored_access_limit_preserve_source_no_marginal_access"
          : "stored_access_limit_unproven_effect",
    choiceResolution: {
      kind: "stored_access_limit",
      choiceId: f.choice!.choiceId,
      choiceSource: source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.q.sourceId,
      runId: f.q.runId!,
      selectedOptionId: f.selectedOptionId,
    },
  };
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
    effects[0]!.storedAccessLimit!.cost !== "trash_source"
  )
    return bindingFailure(input, action, "compiled hint");
  if (!q.complete || q.beforeStoredAccesses <= q.afterStoredAccesses) return;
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
      50 * (q.beforeStoredAccesses - q.afterStoredAccesses) -
      expense * 10,
    evidenceCode: `stored_access_limit_conditional_preparation:${q.context}`,
  };
}

export function selectedStoredAccessLimit(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input, action);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (s) =>
      s.phase === "resolve_stored_access_limit" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const r = signal?.choiceResolution;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    signal?.serverId !== f.q.serverId ||
    r?.kind !== "stored_access_limit" ||
    r.choiceSource !== source ||
    r.choiceId !== f.q.choiceId ||
    r.runId !== f.q.runId ||
    r.sourceStateVersion !== f.q.stateVersion ||
    r.sourceCardId !== f.q.sourceId ||
    !f.choice?.options.some((o) => o.id === r.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the stored-access decision to the current Defense executor and option.",
    );
  return [r.selectedOptionId];
}
