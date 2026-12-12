import {
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  readCorpSuccessfulRunInterventionSource,
  type AiDecisionInput,
  type LegalAction,
  type CorpIceReserveQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { sanitizeCorpBoardRunProjection } from "../../actions/corp-board-run-projection";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { assessCorpBoardProtectionDelta } from "./board-protection-delta";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

export const iceReserveProfile = (definitionId: number | undefined) =>
  definitionId === undefined
    ? undefined
    : buildActionCardSemanticProfilesByDefinitionId()[
        definitionId
      ]?.functionalEffects?.find((e) => e.iceReserve)?.iceReserve;

export function currentIceReserveQuote(
  input: AiDecisionInput,
  action: LegalAction,
): CorpIceReserveQuote | undefined {
  const raw = action.payload?.corpIceReserveQuoteJson;
  if (raw === undefined) return;
  const fail = (): never => {
    throw Error("corp_ice_reserve_quote_binding_invalid");
  };
  let q: CorpIceReserveQuote;
  try {
    q = JSON.parse(String(raw));
  } catch {
    return fail();
  }
  const source = [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.servers.flatMap((s) => s.root),
  ].find((c) => c.instanceId === q.sourceId);
  const profile = iceReserveProfile(source?.definitionId);
  const choice = input.playerView.pendingChoice;
  if (
    !source?.known ||
    !profile ||
    q.schemaVersion !== "corp-ice-reserve-v1" ||
    q.visibility !== "corp_private" ||
    q.assumption !== "same_board_after_reserve_install_and_separate_rez" ||
    q.sourceDefinitionId !== source.definitionId ||
    q.actionId !== action.actionId ||
    q.stateVersion !== input.playerView.stateVersion ||
    action.expiresAtStateVersion !== q.stateVersion ||
    q.runId !== (input.playerView.run?.runId ?? null) ||
    q.installDiscount !== profile.installDiscount ||
    q.prepareActions !== profile.prepareActions ||
    q.capabilityId !== profile.capabilityId ||
    !input.playerView.servers.some((s) => s.id === q.serverId) ||
    !Array.isArray(q.targets) ||
    (q.context === "resolve"
      ? q.choiceId !== choice?.choiceId ||
        choice?.sourceCardInstanceId !== source.instanceId
      : q.choiceId !== null || action.source !== source.instanceId)
  )
    return fail();
  const finite = (v: number) => Number.isSafeInteger(v) && v >= 0;
  if (![q.currentCredits, q.currentClicks].every(finite)) return fail();
  for (const t of q.targets) {
    if (
      !Number.isSafeInteger(t.targetDefinitionId) ||
      !t.targetId ||
      (q.context === "resolve" &&
        !choice!.options.some(
          (o) => o.id === t.optionId && o.card?.instanceId === t.targetId,
        ))
    )
      return fail();
    if (t.complete) {
      if (
        ![
          t.currentCredits,
          t.conditionalCredits,
          t.conditionalActions,
          t.installCredits,
          t.rezCredits,
        ].every(finite) ||
        (q.context === "resolve" &&
          choice!.options.find((o) => o.id === t.optionId)?.metadata
            ?.creditCost !== t.currentCredits)
      )
        return fail();
      sanitizeCorpBoardRunProjection(t.before, (c) => c);
      sanitizeCorpBoardRunProjection(t.after, (c) => c);
      const ice = t.after.servers.find((s) => s.id === q.serverId)?.ice[0];
      if (
        ice?.instanceId !== t.targetId ||
        ice.definitionId !== t.targetDefinitionId ||
        !ice.rezzed
      )
        return fail();
    } else if (!t.reason) return fail();
  }
  return q;
}

function payoff(
  input: AiDecisionInput,
  q: CorpIceReserveQuote,
  t: CorpIceReserveQuote["targets"][number],
) {
  if (!t.complete) return 0;
  const benefit = assessCorpBoardProtectionDelta(
    input,
    t.before,
    t.after,
    q.serverId,
    q.context === "resolve" ? { before: -1, after: 0 } : undefined,
  );
  const expense = t.currentCredits + t.conditionalCredits;
  return benefit.known && expense <= input.playerView.own.credits
    ? Math.max(0, benefit.gain - expense * 10)
    : 0;
}

/** Resources and defensive value belong to Defense, including funded refusal. */
export function corpIceReservePreparationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  projects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  )!;
  const q = currentIceReserveQuote(input, action);
  if (!q || q.context === "resolve") return;
  const target = q.targets
    .filter((t) => t.complete)
    .sort(
      (a, b) =>
        payoff(input, q, b) - payoff(input, q, a) ||
        a.targetId.localeCompare(b.targetId),
    )[0];
  if (!target?.complete || payoff(input, q, target) <= 0) return;
  const expense = target.currentCredits + target.conditionalCredits;
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      {
        ...candidate,
        costProfile: { ...candidate.costProfile, creditCost: expense },
      },
      q.serverId,
      projects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      input.playerView.own.credits - expense,
      input.playerView.own.clicks - q.currentClicks - target.conditionalActions,
    )
  )
    return;
  return {
    kind: "generic",
    defenseId: `ice-reserve:${q.actionId}`,
    serverId: q.serverId,
    phase: "prepare_access_protection",
    sourceCardInstanceId: q.sourceId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    actionIds: [action.actionId],
    urgent: !!input.playerView.run,
    value: 250 + Math.min(250, payoff(input, q, target)),
    evidenceCode: `corp_ice_reserve_conditional_${q.context}:target:${target.targetId}:credits:${expense}`,
  };
}

export function isCorpIceReserveChoice(input: AiDecisionInput) {
  const c = input.playerView.pendingChoice;
  return (
    input.side === "corp" &&
    !!c &&
    readCorpSuccessfulRunInterventionSource(c.source)?.kind ===
      CORP_FORT_RUN_ICE_RESERVE_KIND
  );
}

export function currentCorpIceReserveSelection(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !choice ||
    readCorpSuccessfulRunInterventionSource(choice.source)?.kind !==
      CORP_FORT_RUN_ICE_RESERVE_KIND
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("corp_ice_reserve_choice_action_missing");
  const q = currentIceReserveQuote(input, action);
  if (!q || q.context !== "resolve")
    throw Error("corp_ice_reserve_current_quote_missing");
  const target = q.targets.find((t) => payoff(input, q, t) > 0);
  const selectedOptionId = target?.optionId ?? "decline";
  if (!choice.options.some((o) => o.id === selectedOptionId))
    throw Error("corp_ice_reserve_option_missing");
  return {
    action,
    choice,
    q,
    selectedOptionId,
    paidCredits: target?.complete ? target.currentCredits : 0,
  };
}

export function corpIceReserveChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = currentCorpIceReserveSelection(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_ice_reserve_choice_semantics_missing");
  return {
    kind: "generic",
    defenseId: `ice-reserve-choice:${f.choice.choiceId}`,
    serverId: f.q.serverId,
    phase: "resolve_ice_reserve",
    sourceDefinitionIds: [f.q.sourceDefinitionId],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode:
      f.selectedOptionId === "decline"
        ? "corp_ice_reserve_preserve_spare_without_funded_protection_gain"
        : "corp_ice_reserve_defend_current_fort",
    choiceResolution: {
      kind: "ice_reserve",
      choiceId: f.choice.choiceId,
      choiceSource: f.choice.source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.q.sourceId,
      runId: f.q.runId!,
      selectedOptionId: f.selectedOptionId,
      paidCredits: f.paidCredits,
    },
  };
}

export function selectedDefenseIceReserve(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const choice = input.playerView.pendingChoice;
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const r = state?.signals?.find(
    (s) =>
      s.phase === "resolve_ice_reserve" &&
      s.actionIds?.includes(action.actionId),
  )?.choiceResolution;
  if (
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    r?.kind !== "ice_reserve" ||
    r.choiceId !== choice?.choiceId ||
    r.choiceSource !== choice.source ||
    r.sourceCardId !== choice.sourceCardInstanceId ||
    r.sourceStateVersion !== input.playerView.stateVersion ||
    r.runId !== input.playerView.run?.runId ||
    !choice.options.some(
      (o) =>
        o.id === r.selectedOptionId &&
        r.paidCredits === (o.id === "decline" ? 0 : o.metadata?.creditCost),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind ICE reserve to the current Defense executor and its selected payment.",
    );
  return [r.selectedOptionId];
}
