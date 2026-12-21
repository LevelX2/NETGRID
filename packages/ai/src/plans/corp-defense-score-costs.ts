import { compareExactProbabilities } from "../runtime/corp-score-protection-assessment";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import type { CorpGlobalDefenseInstallRouteAssessment } from "../corp/defense/corp-defense-domain-signals";
import { sanitizeCorpScoreDevelopmentQuote } from "../corp/score/score-development-quote";
import { scoreQuotedResourceCost } from "../corp/score/score-quoted-resource-cost";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

type Pair = ReturnType<typeof observeDefenseScoreCosts>[number];

// A fixed action never admits a different copy. With a flexible order,
// re-check target, effect, deadline and the entire newly quoted Rez set.
export function checkScoreDefenseOrder(
  order: Pick<Pair, "version" | "project" | "advance" | "fort"> & {
    exactInstall: string | null;
    maximumAccess: { numerator: number; denominator: number };
  },
  route: Pair,
) {
  if (
    order.version !== route.version ||
    order.project !== route.project ||
    order.advance !== route.advance ||
    order.fort !== route.fort
  )
    throw Error("corp_strategy:score_order_binding");
  if (order.exactInstall !== null && order.exactInstall !== route.install)
    return "different_action";
  if (!route.budget) return "unproved_budget";
  if (route.budget.jointDeadline !== "covered")
    return route.budget.jointDeadline;
  const a = route.budget.accessAfter,
    b = order.maximumAccess;
  const comparison = compareExactProbabilities(a, b);
  if (comparison === undefined) throw Error("corp_strategy:score_order_effect");
  if (comparison > 0) return "weaker_protection";
  return order.exactInstall === null ? "within_order" : "exact";
}

// Compare two claims on the same opening pool before Defense selects its
// local representative. Neither quote certifies the other action afterwards.
// Only ordinary, fixed costs can be added here. Requote on every real step.
export function observeDefenseScoreCosts(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  install: LegalAction,
  defense: CorpGlobalDefenseInstallRouteAssessment,
) {
  const { stateVersion } = input.playerView;
  return projects.flatMap((project) => {
    if (
      !project.feasible ||
      !project.sameTurnCloseout ||
      project.phase !== "advance_agenda" ||
      project.terminalScore
    )
      return [];
    return input.legalActions.flatMap((action) => {
      if (
        action.type !== "advance_card" ||
        action.source !== project.agendaInstanceId ||
        !project.actionIds?.includes(action.actionId)
      )
        return [];
      if (input.side !== "corp" || !actionMatchesCurrentDecision(input, action))
        throw Error("corp_strategy:score_binding");
      const binding = {
        version: stateVersion,
        project: project.projectId,
        advance: action.actionId,
        install: install.actionId,
        ice: install.source,
        fort: install.payload?.serverId,
      };
      return [
        { ...binding, ...compare(input, project, action, install, defense) },
      ];
    });
  });
}

function compare(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  action: LegalAction,
  install: LegalAction,
  defense: CorpGlobalDefenseInstallRouteAssessment,
) {
  const { own } = input.playerView;
  const unknown = (reason: string) => ({ budget: null, reason });
  if (
    defense.knowledge === "unknown" ||
    defense.disposition === "effect_missing"
  )
    return unknown(defense.evidenceCode);
  const p = defense.projection;
  if (
    p.actionId !== install.actionId ||
    p.sourceCardInstanceId !== install.source ||
    p.targetServerId !== install.payload?.serverId
  )
    throw Error("corp_strategy:defense_binding");
  const q = sanitizeCorpScoreDevelopmentQuote(action);
  const cost = scoreQuotedResourceCost(project, input);
  if (
    !q?.complete ||
    q.outcome.kind !== "scored" ||
    q.outcome.wins ||
    !cost ||
    project.sameTurnConversionGeneratedActionCost
  )
    return unknown("no_fixed_closeout");
  if (q.targetServerId !== project.serverId || q.serverId !== project.serverId)
    throw Error("corp_strategy:score_site_binding");
  if (!p.selectedRezCosts.some((r) => r.iceInstanceId === install.source))
    return unknown("source_rez_not_selected");
  const rez = p.after.totalSelectedRezCost;
  if (
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    p.after.totalSelectedAgendaPointCost ||
    p.after.rezSearchIncomplete ||
    q.before.liquidCredits !== own.credits ||
    q.before.clicks !== own.clicks ||
    q.after.liquidCredits !== own.credits - cost.credits ||
    q.after.clicks !== own.clicks - cost.clicks ||
    p.creditsAfterDefense !== own.credits - p.installCredits - rez ||
    p.clicksAfterDefense !== own.clicks - p.installClicks
  )
    return unknown("non_additive_budget");
  // The defense remainder already charges installation and the whole
  // selected Rez set. A payable wall may still allow access.
  return {
    reason: null,
    budget: {
      scoreCredits: cost.credits,
      scoreClicks: cost.clicks,
      installCredits: p.installCredits,
      installClicks: p.installClicks,
      rezCredits: rez,
      creditsRemaining: p.creditsAfterDefense - cost.credits,
      clicksRemaining: p.clicksAfterDefense - cost.clicks,
      // Never spend the same credit on both milestones.
      jointDeadline:
        p.clicksAfterDefense < cost.clicks
          ? ("click_shortfall" as const)
          : p.creditsAfterDefense < cost.credits
            ? ("score_reserve_shortfall" as const)
            : ("covered" as const),
      accessAfter: { ...p.after.protection.runnerAccessSuccessProbability },
    },
  };
}
