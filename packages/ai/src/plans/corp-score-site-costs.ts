import type { AiDecisionInput } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { sanitizeCorpScoreDevelopmentQuote } from "../corp/score/score-development-quote";
import { visibleCardIsAgenda } from "../runtime/visible-action-facts";
import type { TurnRemainderSearchOffer } from "./turn-remainder-search";
import type { ScoreDevelopmentProjection } from "../corp/score/score-development-projection";

// A quote includes the installation. Never add the head a second time.
// Next-turn figures assume that the Runner window and mandatory draw leave
// the route intact. No future scoring payout or discretionary spending is
// certified here. The opening floor is not the price of advancement.
function siteBudget(q: ScoreDevelopmentProjection) {
  const { before, after, outcome } = q;
  const current = {
    clicks: before.clicks - after.clicks,
    advances: q.steps.filter((s) => s === "advance_agenda").length,
    creditsBefore: before.liquidCredits,
    creditsAfter: after.liquidCredits,
  };
  if (outcome.kind === "revalidate")
    return {
      current,
      kind: outcome.kind,
      reason: outcome.reason,
      throughScore: null,
    };
  if (outcome.kind === "scored")
    return {
      current,
      kind: outcome.kind,
      throughScore: { clicks: current.clicks, advances: current.advances },
    };
  const used = outcome.advancementRemaining + outcome.creditClicks;
  return {
    current,
    kind: outcome.kind,
    throughScore: {
      clicks: current.clicks + used,
      advances: current.advances + outcome.advancementRemaining,
    },
    next: {
      mandatoryDrawCount: outcome.mandatoryDrawCount,
      advances: outcome.advancementRemaining,
      creditClicks: outcome.creditClicks,
      spareClicks: outcome.flexibleClicks - used,
      minimumOpeningCredits: outcome.minimumOpeningCredits,
    },
  };
}

// Join legal alternatives to the score owner's actual search offers before
// comparing lines. Even a legal route with no admitted head is informative.
// Do not use the subsequent choice, Runner action or mandatory draw here.
export function observeScoreSiteCosts(
  input: AiDecisionInput,
  offers: readonly TurnRemainderSearchOffer[],
) {
  const version = input.playerView.stateVersion;
  const paths = input.legalActions.flatMap((action) => {
    const fort = action.payload?.serverId;
    if (
      action.type !== "install_card" ||
      action.payload?.placement !== "root" ||
      !isRemoteServerId(fort)
    )
      return [];
    const card = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === action.source,
    );
    if (!card || !visibleCardIsAgenda(input, card)) return [];
    if (input.side !== "corp" || !actionMatchesCurrentDecision(input, action))
      throw Error("corp_sites:action_binding");
    const quote = sanitizeCorpScoreDevelopmentQuote(action);
    const heads = offers.flatMap(
      ({
        head,
        candidate,
        scoreDevelopment,
        priorityCoverage,
        rootEligible,
      }) => {
        if (
          head.moduleId !== "corp.score_agenda" ||
          head.rootPlanModuleId !== "corp.score_agenda" ||
          head.currentBinding.actionId !== action.actionId
        )
          return [];
        if (
          head.currentBinding.stateVersion !== version ||
          head.side !== "corp" ||
          candidate.actionId !== action.actionId ||
          action.source !== candidate.sourceCardInstanceId ||
          (scoreDevelopment &&
            scoreDevelopment !== action.corpScoreDevelopmentQuote)
        )
          throw Error("corp_sites:head_binding");
        return [
          {
            candidate: head.candidateId,
            priority: head.priorityClass,
            requiresPrefix: rootEligible === false,
            violations: [...priorityCoverage.violatedObligationIds],
            usesDevelopmentQuote: !!scoreDevelopment,
          },
        ];
      },
    );
    return [
      {
        agenda: action.source,
        fort,
        actionId: action.actionId,
        heads,
        budget: quote?.complete ? siteBudget(quote) : null,
      },
    ];
  });
  const result = [];
  for (const agenda of new Set(paths.map((p) => p.agenda))) {
    const alternatives = paths.filter((p) => p.agenda === agenda);
    if (new Set(alternatives.map((p) => p.fort)).size > 1)
      result.push({ version, agenda, alternatives });
  }
  return result;
}
