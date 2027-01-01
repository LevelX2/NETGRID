import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type {
  AiDecisionInput,
  VisibleCorpEncounterStrengthPreparationQuote,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { validateEncounterStrengthPreparationQuote } from "./encounter-strength-preparation-quote";
import { sameStructure } from "./current-encounter-strength-quote";

const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;

/** Assessed inside corp.defend_servers, never a chooser or future action. */
export function assessEncounterStrengthPreparation(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
) {
  if (
    !candidate.sourceDefinitionId ||
    !["install_card", "rez_card"].includes(candidate.actionType)
  )
    return undefined;
  const ability = planningCardByDefinitionId(
    candidate.sourceDefinitionId,
  )?.engine.abilities?.find((a) =>
    a.effects.some((e) => e.kind === "add_current_encounter_ice_strength"),
  );
  if (!ability || ability.kind !== "activated") return undefined;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply the current source/target/fort/order/run/version/cost-bound conditional encounter support quote.",
    });
  };
  if (
    !action ||
    input.side !== "corp" ||
    action.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action)
  )
    return fail();
  let q: VisibleCorpEncounterStrengthPreparationQuote;
  try {
    q = validateEncounterStrengthPreparationQuote(
      JSON.parse(
        String(action.payload?.corpEncounterStrengthPreparationQuoteJson),
      ),
    );
  } catch {
    return fail();
  }
  const view = input.playerView,
    context = action.type === "install_card" ? "install" : "rez";
  const fort = view.servers.find((s) => s.id === q.targetServerId);
  const source =
    context === "install"
      ? view.own.gripOrHq.find((c) => c.instanceId === action.source)
      : visibleInstalledRoot(fort).find((c) => c.instanceId === action.source);
  if (
    !source?.known ||
    source.definitionId !== q.sourceDefinitionId ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    source.type !== "upgrade" ||
    source.rezzed === true ||
    q.actionId !== action.actionId ||
    q.stateVersion !== view.stateVersion ||
    q.runId !== (view.run?.runId ?? null) ||
    q.context !== context ||
    q.sourceCardInstanceId !== action.source ||
    candidate.sourceCardInstanceId !== action.source ||
    q.sourceDefinitionId !== candidate.sourceDefinitionId ||
    q.capabilityKey !== ability.capabilityKey ||
    q.sourceTrashed !==
      ability.costs.some((cost) => cost.kind === "trash_source") ||
    !sameStructure(q.iceOrder, fort?.ice.map((c) => c.instanceId) ?? []) ||
    (context === "install"
      ? q.sourceServerId !== null ||
        q.targetServerId !== action.payload?.serverId ||
        action.payload?.cardId !== action.source ||
        action.payload?.placement !== "root"
      : q.sourceServerId !== fort?.id)
  )
    return fail();
  const terminal =
    fort?.root.some(
      (c) =>
        c.known &&
        c.type === "agenda" &&
        typeof c.agendaPoints === "number" &&
        c.agendaPoints + view.opponent.agendaPoints >= view.agendaPointsToWin,
    ) === true;
  const result = (productive: boolean, reason: string) => ({
    productive,
    serverId: q.targetServerId,
    value: productive ? 180 : 0,
    evidenceCode: `corp_encounter_strength_preparation_${reason}:${q.targetServerId}:${action.actionId}`,
    terminal,
    quote: q,
  });
  if (!q.complete) return result(false, `unresolved_${q.reason}`);
  if (!fort) return fail();
  const ice = fort.ice.find(
    (card) => card.instanceId === q.targetIceInstanceId,
  );
  const declared = ability.effects[0];
  if (
    declared?.kind !== "add_current_encounter_ice_strength" ||
    !sameStructure(q.encounterEndCounter, declared.encounterEndCounter ?? null) ||
    !ice?.known ||
    !ice.rezzed ||
    ice.instanceId !== q.targetIceInstanceId ||
    ice.definitionId !== q.targetDefinitionId ||
    !ice.effectiveRunQuote ||
    !sameStructure(q.before, {
      ...ice.effectiveRunQuote,
      effectiveStrength: ice.effectiveRunQuote.encounterStrength,
    }) ||
    action.costs.some(
      (c) =>
        !closed(
          c,
          context === "install" ? ["credits", "clicks"] : ["credits"],
        ) ||
        (c.credits !== undefined && !integer(c.credits)) ||
        (c.clicks !== undefined && !integer(c.clicks)),
    ) ||
    q.actionCredits !==
      actionCreditCost(action) ||
    q.actionClicks !== actionClickCost(action) ||
    q.corpCreditsAfterPreparationAndUse !==
      view.own.credits -
        (context === "install" ? q.actionCredits : 0) -
        q.rezCredits -
        q.activationCredits ||
    (context === "rez" &&
      (q.rezCredits !== q.actionCredits ||
        view.timingPoint !== "run.approach_ice" ||
        view.run?.position?.kind !== "ice" ||
        view.run.position.serverId !== fort.id ||
        fort.ice[view.run.position.iceIndex]?.instanceId !== ice.instanceId)) ||
    (context === "install" &&
      (view.run || view.timingPoint !== "corp_action.main"))
  )
    return fail();
  if (!q.beforeExchange.complete || !q.afterExchange.complete)
    return result(false, "break_projection_unresolved");
  if (
    q.beforeExchange.runnerBreakUnavailable ||
    !q.beforeExchange.runnerBreak.canPayFromCurrentCredits
  )
    return result(false, "break_already_unavailable");
  if (
    !q.afterExchange.runnerBreakUnavailable &&
    q.afterExchange.runnerBreak.canPayFromCurrentCredits
  )
    return result(false, "no_new_visible_break_denial");
  const protectedAgenda =
    fort.root.some((c) => c.known && c.type === "agenda") ||
    (context === "rez" &&
      ((fort.id === "hq" &&
        view.own.gripOrHq.some((c) => c.type === "agenda")) ||
        (fort.id === "rd" && view.own.stackOrRdCount > 0) ||
        (fort.id === "archives" &&
          view.own.heapOrArchives.some((c) => c.type === "agenda"))));
  if (!protectedAgenda) return result(false, "no_protected_agenda");
  const sequenceCost = view.own.credits - q.corpCreditsAfterPreparationAndUse;
  const reserve = corpCardRoutePreservesScoreReserve(
    input,
    {
      ...candidate,
      costProfile: { ...candidate.costProfile, creditCost: sequenceCost },
    },
    fort.id,
    scoreProjects,
    terminal ? "P2" : undefined,
  );
  return reserve.preservesReserve
    ? result(true, "conditional_visible_break_denial")
    : result(false, "score_reserve_required");
}

export function encounterStrengthInstallSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): CorpGenericDefenseSignal | undefined {
  if (candidate.actionType !== "install_card") return undefined;
  const assessment = assessEncounterStrengthPreparation(
    input,
    candidate,
    scoreProjects,
  );
  if (!assessment?.productive || !assessment.quote.complete) return undefined;
  const q = assessment.quote;
  if (
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      q.corpCreditsAfterPreparationAndUse,
      input.playerView.own.clicks - q.actionClicks,
    )
  )
    return undefined;
  return {
    kind: "generic",
    defenseId: `install-encounter-strength:${q.sourceCardInstanceId}:${q.targetServerId}`,
    phase: "install_defense_support",
    serverId: q.targetServerId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    actionIds: [q.actionId],
    urgent: assessment.terminal,
    value: assessment.value,
    evidenceCode: assessment.evidenceCode,
  };
}
