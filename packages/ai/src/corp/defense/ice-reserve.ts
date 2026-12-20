import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { sameStructure } from "./current-encounter-strength-quote";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";
import { deckTactic } from "../../deck-tactics";
import {
  isRemoteServerId,
  CORP_FORT_RUN_ICE_RESERVE_KIND,
  readCorpSuccessfulRunInterventionSource,
  type AiDecisionInput,
  type LegalAction,
  type CorpIceReserveQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { sanitizeCorpBoardRunProjection } from "../../actions/corp-board-run-projection";
import type {
  CorpGenericDefenseSignal,
  CorpScoreProtectionDrawSignal,
} from "../../plans/corp-defense-contracts";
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
    ...input.playerView.own.scoreArea,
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
    q.capacity !== profile.capacity ||
    q.availability !== profile.availability ||
    q.preparation !== profile.preparation ||
    q.installWindow !== profile.installWindow ||
    q.capabilityId !== profile.capabilityId ||
    (q.serverId !== null &&
      !input.playerView.servers.some((s) => s.id === q.serverId)) ||
    !Array.isArray(q.targets) ||
    (["resolve", "score_prepare", "turn_install"].includes(q.context)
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
      ![...input.playerView.servers.map((s) => s.id), "new_remote"].includes(
        t.serverId,
      ) ||
      (["resolve", "score_prepare", "turn_install"].includes(q.context) &&
        !choice!.options.some(
          (o) =>
            o.id === t.optionId &&
            (o.card?.instanceId ?? o.value) === t.targetId &&
            (q.context === "score_prepare" ||
              o.metadata?.targetServerId === t.serverId),
        ))
    )
      return fail();
    if (q.context === "score_prepare") {
      const zone = t.sourceZone;
      const option = choice!.options.find((o) => o.id === t.optionId);
      if (
        (zone !== "hq" && zone !== "archives") ||
        option?.metadata?.iceReserveSourceZone !== zone ||
        option.value !== t.targetId
      )
        return fail();
      const contents =
        zone === "hq"
          ? input.playerView.own.gripOrHq
          : input.playerView.own.heapOrArchives;
      if (
        !contents.some(
          (c) =>
            c.known &&
            c.type === "ice" &&
            c.instanceId === t.targetId &&
            c.definitionId === t.targetDefinitionId,
        )
      )
        return fail();
    } else if (t.sourceZone !== undefined) return fail();
    if (t.complete) {
      if (
        ![
          t.currentCredits,
          t.conditionalCredits,
          t.conditionalActions,
          t.installCredits,
          t.rezCredits,
        ].every(finite) ||
        (["resolve", "turn_install"].includes(q.context) &&
          choice!.options.find((o) => o.id === t.optionId)?.metadata
            ?.creditCost !== t.currentCredits)
      )
        return fail();
      sanitizeCorpBoardRunProjection(t.before, (c) => c);
      sanitizeCorpBoardRunProjection(t.after, (c) => c);
      const ice = t.after.servers
        .find((s) => s.id === t.serverId)
        ?.ice.find((c) => c.instanceId === t.targetId);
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

function prefersScoringFort(input: AiDecisionInput, serverId: string) {
  return (
    isRemoteServerId(serverId) &&
    deckTactic(input) === "ice_reserve" &&
    input.playerView.servers
      .find((s) => s.id === serverId)
      ?.root.some((c) => c.known && c.type === "agenda")
  );
}

function payoff(
  input: AiDecisionInput,
  q: CorpIceReserveQuote,
  t: CorpIceReserveQuote["targets"][number],
  cap = Infinity,
) {
  if (!t.complete) return 0;
  const store = q.context === "score_prepare";
  const benefit = assessCorpBoardProtectionDelta(
    input,
    t.before,
    t.after,
    t.serverId,
    q.context === "resolve"
      ? { before: -1, after: 0 }
      : store || q.context === "turn_install"
        ? "reserve_outer_layer"
        : "reserve_inner_layer",
  );
  const expense = t.currentCredits + t.conditionalCredits;
  if (!benefit.known || expense > input.playerView.own.credits) return 0;
  // A free stock choice creates an option. It neither pays nor forces the
  // quoted later install and rez. Prefer the less expensive equal benefit.
  const net =
    store && t.currentCredits === 0 && q.currentClicks === 0
      ? benefit.gain / (1 + t.conditionalCredits)
      : Math.max(0, benefit.gain - expense * 10);
  // Cap the measured gain before the preference, or two strong stops tie.
  const bounded = Math.min(cap, net);
  return net > 0 && prefersScoringFort(input, t.serverId)
    ? bounded * 1.25
    : bounded;
}

function preparationTarget(input: AiDecisionInput, q: CorpIceReserveQuote) {
  const target = q.targets
    .filter((t) => t.complete)
    .sort(
      (a, b) =>
        payoff(input, q, b) - payoff(input, q, a) ||
        a.targetId.localeCompare(b.targetId),
    )[0];
  if (!target?.complete || payoff(input, q, target) <= 0) return;
  return target;
}

/** A funded reserve can replace an optional search only for the same
 * installed agenda, with a known stop under the score project's horizon. */
export function reserveMeetsScoreDrawObjective(
  input: AiDecisionInput,
  signal: CorpGenericDefenseSignal,
  draw: CorpScoreProtectionDrawSignal,
  projects: readonly CorpScoreProjectSignal[],
) {
  if (
    signal.phase !== "prepare_access_protection" ||
    signal.serverId !== draw.serverId ||
    !isRemoteServerId(draw.serverId) ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.runnerNextTurnCreditClicks === undefined ||
    draw.cleanupReplacementDraw
  )
    return false;
  const project = projects.find((p) => p.projectId === draw.parentProjectId);
  const need = project?.protectionNeed;
  if (
    !project?.agendaInstanceId ||
    !need ||
    need.parentProjectId !== draw.parentProjectId ||
    need.needId !== draw.parentNeedId ||
    need.observedAtStateVersion !== input.playerView.stateVersion ||
    need.targetServerId !== draw.serverId ||
    need.baseline.knowledge !== "known" ||
    need.baseline.fundedProtection
  )
    return false;
  const action = input.legalActions.find(
    (a) => a.actionId === signal.actionIds?.[0],
  );
  const q = action && currentIceReserveQuote(input, action);
  if (
    !q ||
    q.actionId !== action?.actionId ||
    q.sourceId !== signal.sourceCardInstanceId ||
    q.serverId !== draw.serverId ||
    q.installWindow !== "before_successful_run_finalizes_on_this_fort" ||
    !["install", "rez", "prepare"].includes(q.context)
  )
    return false;
  const t = preparationTarget(input, q);
  if (
    !t ||
    t.serverId !== draw.serverId ||
    q.currentClicks +
      t.conditionalActions +
      need.scoreReserve.hardClickReserve >
      input.playerView.own.clicks ||
    t.currentCredits +
      t.conditionalCredits +
      need.baseline.totalScoreReserveCredits >
      input.playerView.own.credits ||
    !sameStructure(t.before.runnerRig, t.after.runnerRig)
  )
    return false;
  const fort = t.after.servers.find((s) => s.id === draw.serverId);
  if (
    !fort ||
    !fort.root.some(
      (c) =>
        c.known &&
        c.type === "agenda" &&
        c.instanceId === project.agendaInstanceId,
    )
  )
    return false;
  const after = assessCorpScoreProtection({
    ...scoreProtectionRunnerFacts(input),
    runnerRig: t.after.runnerRig,
    serverRoot: fort.root,
    // No unquoted rez of existing outer ICE.
    serverIce: fort.ice.filter((c) => c.rezzed),
    maximumRunnerAccessSuccessProbability:
      need.objective.maximumRunnerAccessSuccessProbability,
  });
  return after.knowledge === "known" && after.protectsScore;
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
  if (!q || ["resolve", "score_prepare", "turn_install"].includes(q.context))
    return;
  const target = preparationTarget(input, q);
  if (!target) return;
  const expense = target.currentCredits + target.conditionalCredits;
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      {
        ...candidate,
        costProfile: { ...candidate.costProfile, creditCost: expense },
      },
      target.serverId,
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
    serverId: target.serverId,
    phase: "prepare_access_protection",
    sourceCardInstanceId: q.sourceId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    actionIds: [action.actionId],
    urgent: !!input.playerView.run,
    ...(q.context === "install" && prefersScoringFort(input, target.serverId)
      ? { installedAccessReceiver: "agenda" as const }
      : {}),
    value: 250 + payoff(input, q, target, 250),
    evidenceCode: `corp_ice_reserve_conditional_${q.context}:target:${target.targetId}:credits:${expense}`,
  };
}

/** Ordering spends nothing. Defense requests currently offered income/information
 * before optional installs, then opens reserves in stable source order. Each
 * installation is re-evaluated in its own later native window; this is a policy,
 * not a claim that different stocks or installation payments commute. */
export function corpIceReserveStartOrder(
  options: readonly {
    optionId: string;
    sourceCardInstanceId: string;
    orderClass: "pure_credit_gain" | "optional_draw" | "optional_ice_install";
  }[],
): string | undefined {
  const priority = {
    pure_credit_gain: 0,
    optional_draw: 1,
    optional_ice_install: 2,
  };
  return [...options].sort(
    (a, b) =>
      priority[a.orderClass] - priority[b.orderClass] ||
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
  )[0]?.optionId;
}

export function isCorpIceReserveChoice(input: AiDecisionInput) {
  const c = input.playerView.pendingChoice;
  return (
    input.side === "corp" &&
    !!c &&
    (["corp.ice_reserve_score", "corp_start.ice_reserve"].includes(c.source) ||
      readCorpSuccessfulRunInterventionSource(c.source)?.kind ===
        CORP_FORT_RUN_ICE_RESERVE_KIND)
  );
}

export function currentCorpIceReserveSelection(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (!isCorpIceReserveChoice(input) || !choice) return;
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) throw Error("corp_ice_reserve_choice_action_missing");
  const q = currentIceReserveQuote(input, action);
  if (!q || !["resolve", "score_prepare", "turn_install"].includes(q.context))
    throw Error("corp_ice_reserve_current_quote_missing");
  const ranked = q.targets.map((target) => ({
    target,
    gain: payoff(input, q, target),
  }));
  const selected: CorpIceReserveQuote["targets"] = [];
  let hqIceRemaining = input.playerView.own.gripOrHq.filter(
    (card) => card.known && card.type === "ice",
  ).length;
  const max = q.context === "score_prepare" ? choice.maxSelections : 1;
  while (selected.length < max) {
    const best = ranked
      .filter(
        ({ target }) => !selected.some((s) => s.targetId === target.targetId),
      )
      .map(({ target, gain }) => ({
        target,
        value:
          target.sourceZone !== "hq"
            ? gain
            : // A recovered Archives part does not take a ready deployable
              // card out of HQ. Preparing hidden HQ ICE pays a material and
              // information cost; keep the last current-turn deployable copy.
              hqIceRemaining === 1 && input.playerView.own.clicks > 0
              ? 0
              : gain * (2 / 3) - 1,
      }))
      .filter(({ value }) => value > 0)
      .sort(
        (a, b) =>
          b.value - a.value ||
          a.target.targetId.localeCompare(b.target.targetId) ||
          a.target.serverId.localeCompare(b.target.serverId),
      )[0];
    if (!best) break;
    selected.push(best.target);
    if (best.target.sourceZone === "hq") hqIceRemaining--;
  }
  const selectedOptionIds = selected.length
    ? selected.map((t) => t.optionId!)
    : q.context === "score_prepare"
      ? []
      : ["decline"];
  if (selectedOptionIds.some((id) => !choice.options.some((o) => o.id === id)))
    throw Error("corp_ice_reserve_option_missing");
  return {
    action,
    choice,
    q,
    selectedOptionIds,
    serverId: selected[0]?.serverId ?? q.serverId ?? "reserved",
    paidCredits: selected.reduce(
      (sum, t) => sum + (t.complete ? t.currentCredits : 0),
      0,
    ),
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
    serverId: f.serverId,
    phase: "resolve_ice_reserve",
    sourceDefinitionIds: [f.q.sourceDefinitionId],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode:
      !f.selectedOptionIds.length || f.selectedOptionIds[0] === "decline"
        ? "corp_ice_reserve_preserve_spare_without_funded_protection_gain"
        : f.q.context === "score_prepare"
          ? "corp_ice_reserve_store_funded_option"
          : "corp_ice_reserve_defend_current_fort",
    choiceResolution: {
      kind: "ice_reserve",
      choiceId: f.choice.choiceId,
      choiceSource: f.choice.source,
      sourceStateVersion: input.playerView.stateVersion,
      sourceCardId: f.q.sourceId,
      runId: f.q.runId,
      selectedOptionIds: f.selectedOptionIds,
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
    r.runId !== (input.playerView.run?.runId ?? null) ||
    new Set(r.selectedOptionIds).size !== r.selectedOptionIds.length ||
    r.selectedOptionIds.length < choice.minSelections ||
    r.selectedOptionIds.length > choice.maxSelections ||
    r.selectedOptionIds.some(
      (id) => !choice.options.some((o) => o.id === id),
    ) ||
    r.paidCredits !==
      r.selectedOptionIds.reduce((sum, id) => {
        const o = choice.options.find((o) => o.id === id)!;
        return (
          sum +
          (choice.source === "corp.ice_reserve_score" || id === "decline"
            ? 0
            : Number(o.metadata?.creditCost))
        );
      }, 0)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind ICE reserve to the current Defense executor and its selected payment.",
    );
  return [...r.selectedOptionIds];
}
