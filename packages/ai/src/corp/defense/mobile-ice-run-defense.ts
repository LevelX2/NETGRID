import { actionCreditCost } from "../../runtime/action-cost";
import {
  currentRunEncounterPath,
  currentRunPathContext,
} from "../../run-analysis/current-run-path-context";
import type {
  AiDecisionInput,
  CorpMobileIceMoveQuote,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { quoteCorpRemotePath } from "../../runtime/corp-remote-maturity-assessment";
import { isRemoteServerTarget } from "../../runtime/server-target";
import type { CorpRunDefenseAbilityAssessment } from "./defense-runtime-types";

export function assessMobileIceRunDefense(
  input: AiDecisionInput,
  action: LegalAction,
): CorpRunDefenseAbilityAssessment | undefined {
  if (
    action.payload?.fortRunWindowAbility !==
    "move_self_to_outermost_position_on_other_fort"
  )
    return undefined;
  const run = input.playerView.run,
    targetId = action.payload.targetServerId;
  const reject = (evidenceCode: string): CorpRunDefenseAbilityAssessment => ({
    productive: false,
    serverId: String(targetId),
    value: 0,
    evidenceCode,
  });
  const raw = action.payload.corpMobileIceMoveQuoteJson;
  if (raw === undefined)
    return reject("corp_mobile_ice_requires_complete_current_move_quote");
  const fail = (): never => {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [action.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply a complete current action-bound Engine mobile-ICE movement quote.",
    });
  };
  let q: CorpMobileIceMoveQuote;
  try {
    if (typeof raw !== "string") return fail();
    q = JSON.parse(raw);
  } catch {
    return fail();
  }
  const origin = input.playerView.servers.find(
    (s) => s.id === q?.sourceServerId,
  );
  const target = input.playerView.servers.find(
    (s) => s.id === q?.targetServerId,
  );
  const cost = actionCreditCost(action);
  const source = origin?.ice.find((c) => c.instanceId === action.source);
  const payment = q?.continuation;
  const exactNonNegative = (n: unknown): n is number =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  const validIce = (card: VisibleCard) =>
    card?.known === true &&
    card.rezzed === true &&
    card.type === "ice" &&
    typeof card.instanceId === "string" &&
    typeof card.definitionId === "number" &&
    card.effectiveRunQuote?.iceInstanceId === card.instanceId &&
    card.effectiveRunQuote.iceDefinitionId === card.definitionId &&
    Array.isArray(card.effectiveRunQuote.subroutines);
  if (
    !q ||
    q.schemaVersion !== "corp-mobile-ice-move-v2" ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.actionId !== action.actionId ||
    q.sourceIceInstanceId !== action.source ||
    q.targetServerId !== targetId ||
    action.side !== "corp" ||
    action.type !== "trigger_ability" ||
    action.expiresAtStateVersion !== q.stateVersion ||
    action.timingPoint !== input.playerView.timingPoint ||
    !origin ||
    !target ||
    !source?.known ||
    !payment ||
    payment.requiresRez !== (source.rezzed !== true) ||
    !exactNonNegative(payment.rezCredits) ||
    !exactNonNegative(payment.mandatoryAgendaPoints) ||
    !exactNonNegative(q.corpGeneralCreditsBeforeMove) ||
    q.corpGeneralCreditsBeforeMove > input.playerView.own.credits ||
    q.corpGeneralCreditsBeforeMove < cost ||
    !exactNonNegative(payment.corpCreditsAfterDefense) ||
    !exactNonNegative(payment.corpGeneralCreditsAfterDefense) ||
    payment.corpGeneralCreditsAfterDefense > payment.corpCreditsAfterDefense ||
    payment.corpGeneralCreditsAfterDefense >
      q.corpGeneralCreditsBeforeMove - cost ||
    payment.corpGeneralCreditsAfterDefense <
      q.corpGeneralCreditsBeforeMove - cost - payment.rezCredits ||
    !exactNonNegative(payment.corpAgendaPointsAfterDefense) ||
    (source.rezzed === true &&
      (payment.rezCredits !== 0 || payment.mandatoryAgendaPoints !== 0)) ||
    payment.corpCreditsAfterDefense !==
      q.corpCreditsAfterMove - payment.rezCredits ||
    payment.corpAgendaPointsAfterDefense !==
      input.playerView.own.agendaPoints - payment.mandatoryAgendaPoints ||
    q.corpCreditsAfterMove !== input.playerView.own.credits - cost ||
    q.corpCreditsAfterMove < 0 ||
    !Array.isArray(q.beforeIce) ||
    !Array.isArray(q.afterIce) ||
    !q.beforeIce.every(validIce) ||
    !q.afterIce.every(validIce) ||
    q.beforeIce.length !== target.ice.length ||
    q.afterIce.length !== q.beforeIce.length + 1 ||
    !q.beforeIce.every((c, i) => c.instanceId === target.ice[i]?.instanceId) ||
    !q.afterIce.every(
      (c, i) =>
        c.instanceId ===
        (i === q.beforeIce.length ? action.source : q.beforeIce[i]?.instanceId),
    )
  )
    return fail();
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "run.approach_ice" ||
    run?.attackedServerId !== target.id ||
    !isRemoteServerTarget(origin.id) ||
    origin.root.length > 0 ||
    origin.id === target.id
  )
    return reject("corp_mobile_ice_has_no_current_run_or_empty_origin");
  const protectedCards =
    target.id === "hq" ? input.playerView.own.gripOrHq : target.root;
  const terminalAgenda = protectedCards.some(
    (c) =>
      c.known &&
      c.type === "agenda" &&
      (c.agendaPoints ?? 0) + input.playerView.opponent.agendaPoints >=
        input.playerView.agendaPointsToWin,
  );
  if (!terminalAgenda)
    return reject("corp_mobile_ice_has_no_bound_current_terminal_agenda");
  const rig = input.playerView.opponent.rig ?? [];
  const budget = () =>
    runnerRunPathCreditBudgetWithVisiblePools(
      input.playerView.opponent.credits + (run.badPublicityCredits ?? 0),
      rig,
      { liquidCredits: input.playerView.opponent.credits },
    );
  const beforeIce = currentRunEncounterPath(
    input,
    target.id,
    q.beforeIce,
    q.beforeIce.length - 1,
  );
  const afterIce = currentRunEncounterPath(
    input,
    target.id,
    q.afterIce,
    q.afterIce.length - 1,
  );
  const beforeAssessment = assessKnownRezzedIcePath(
    beforeIce,
    rig,
    budget(),
    target.root,
    q.corpGeneralCreditsBeforeMove,
    currentRunPathContext(input),
  );
  const before = quoteCorpRemotePath({
    assessment: beforeAssessment,
    expectedKnownIceCount: beforeIce.length,
    runnerCreditBudgetBefore: budget(),
  });
  const after = assessKnownRezzedIcePath(
    afterIce,
    rig,
    budget(),
    target.root,
    payment.corpGeneralCreditsAfterDefense,
    currentRunPathContext(input),
  );
  // The path assessor stops at a proven unaffordable ETR. Its assessed prefix
  // therefore need not contain inner ICE, whose complete Engine quotes were
  // validated above. Do not label that successful short-circuit "unknown".
  if (
    before.accessStatus !== "reachable" ||
    after.blocked !== true ||
    after.canReachAccess !== false ||
    after.noAccessReason !== "known_path_unpayable" ||
    after.hasBypassOrSpecialAccessPlan ||
    (after.conditionalAccessReasons?.length ?? 0) > 0
  )
    return reject("corp_mobile_ice_does_not_prove_terminal_access_block");
  return {
    productive: true,
    serverId: target.id,
    value: 1000,
    evidenceCode: `corp_mobile_ice_blocks_current_terminal_agenda:${origin.id}:${target.id}:${action.actionId}`,
  };
}
