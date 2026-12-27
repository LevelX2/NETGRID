import type { AiDecisionInput } from "@netgrid/shared";
import { isRemoteServerId } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../actions/current-legal-action";
import { sanitizeCorpScoreDevelopmentQuote } from "../corp/score/score-development-quote";
import { compareExactProbabilities } from "../runtime/corp-score-protection-assessment";
import { visibleCardIsAgenda } from "../runtime/visible-action-facts";
import type { CorpRemoteProjectSignal } from "../corp/scoring-remote/scoring-remote-types";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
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

// Use the funded assessment after this specific installation. A baseline for
// the old board cannot establish the safety of replacing an asset.
function installProtection(
  project: CorpScoreProjectSignal,
  q: ScoreDevelopmentProjection,
) {
  const need = project.protectionNeed;
  const install = need?.agendaInstallProtection;
  if (
    need?.parentProjectId !== project.projectId ||
    need.targetServerId !== q.targetServerId ||
    need.observedAtStateVersion !== q.stateVersion ||
    install?.actionId !== q.actionId ||
    install.observedAtStateVersion !== q.stateVersion
  )
    return;
  const a = install.assessment;
  if (
    a.knowledge === "known" &&
    a.fundedProtection &&
    a.protection.protectsScore &&
    !a.rezSearchIncomplete
  )
    return a;
}

// This preference breaks ties between otherwise equivalent score lines.
// A faster site still keeps its existing priority over preserving an asset.
export function compareScoreSites(
  input: AiDecisionInput,
  offers: TurnRemainderSearchOffer[],
  remotes: readonly CorpRemoteProjectSignal[],
  projects: readonly CorpScoreProjectSignal[],
) {
  const compared = new Map<string, string>();
  const sites = remotes.flatMap((r) => r.scoreSites ?? []);
  if (sites.length < 2) return compared;
  const paths = offers.flatMap((offer) => {
    const { head, scoreDevelopment: q } = offer;
    if (
      !q ||
      q.outcome.kind !== "conditional_next_corp_turn" ||
      offer.rootEligible === false ||
      offer.priorityCoverage.violatedObligationIds.length ||
      head.priorityClass !== "P4" ||
      !input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === q.agendaCardId,
      )
    )
      return [];
    const site = sites.find(
      (s) =>
        s.project === head.rootPlanDedupeKey &&
        s.agenda === q.agendaCardId &&
        s.server === q.targetServerId &&
        s.support.kind === "executable",
    );
    if (!site) return [];
    if (
      site.version !== input.playerView.stateVersion ||
      q.stateVersion !== site.version ||
      q.actionId !== head.currentBinding.actionId
    )
      throw Error("corp_sites:stale_placement");
    const project = projects.find(
      (p) =>
        p.projectId === site.project &&
        p.agendaInstanceId === site.agenda &&
        p.serverId === site.server,
    );
    if (
      !project ||
      project.phase !== "install_agenda" ||
      project.conversion?.residentParent ||
      project.openingRush?.status === "qualified"
    )
      return [];
    const action = input.legalActions.find((a) => a.actionId === q.actionId);
    if (!actionMatchesCurrentDecision(input, action)) return [];
    return [
      {
        offer,
        site,
        replacement: action.payload?.rootReplacement,
        protection: installProtection(project, q),
        q,
        next: q.outcome,
        clicks:
          q.before.clicks -
          q.after.clicks +
          q.outcome.advancementRemaining +
          q.outcome.creditClicks,
      },
    ];
  });
  for (const agenda of new Set(paths.map((p) => p.site.agenda))) {
    const group = paths.filter((p) => p.site.agenda === agenda);
    if (
      new Set(group.map((p) => p.site.server)).size < 2 ||
      projects.some(
        (p) => p.agendaInstanceId === agenda && p.conversion?.residentParent,
      )
    )
      continue;
    const best = group.find((a) =>
      group.every(
        (b) =>
          a.site.server === b.site.server ||
          (a.q.after.clicks === b.q.after.clicks &&
            a.q.after.liquidCredits === b.q.after.liquidCredits &&
            a.next.mandatoryDrawCount === b.next.mandatoryDrawCount &&
            a.next.minimumOpeningCredits <= b.next.minimumOpeningCredits &&
            a.next.advancementRemaining <= b.next.advancementRemaining &&
            a.clicks < b.clicks),
      ),
    );
    const rank = Math.max(
      ...group.map(({ offer }) => offer.moduleCandidatePreferenceRank ?? 0),
    );
    if (best) {
      if (!rank) continue;
      for (const { offer, site } of group) {
        compared.set(offer.head.candidateId, agenda);
        offer.moduleCandidatePreferenceRank =
          site.server === best.site.server ? rank : 0;
      }
      continue;
    }

    for (const b of group) {
      if (b.replacement !== "asset_to_agenda" || !b.protection) continue;
      const paid = b.protection;
      const previousRank = b.offer.moduleCandidatePreferenceRank ?? 0;
      for (const a of group) {
        const saved = a.protection;
        if (
          a.replacement !== undefined ||
          a.site.server === b.site.server ||
          !saved ||
          a.q.after.clicks !== b.q.after.clicks ||
          a.q.after.liquidCredits !== b.q.after.liquidCredits ||
          a.q.after.advancement !== b.q.after.advancement ||
          a.next.advancementRemaining !== b.next.advancementRemaining ||
          a.next.flexibleClicks !== b.next.flexibleClicks ||
          a.next.creditClicks !== b.next.creditClicks ||
          a.next.minimumOpeningCredits !== b.next.minimumOpeningCredits ||
          a.next.mandatoryDrawCount !== b.next.mandatoryDrawCount ||
          saved.totalSelectedRezCost > paid.totalSelectedRezCost ||
          saved.totalSelectedAgendaPointCost >
            paid.totalSelectedAgendaPointCost ||
          saved.clicksAfterDefense < paid.clicksAfterDefense ||
          compareExactProbabilities(
            saved.protection.runnerAccessSuccessProbability,
            paid.protection.runnerAccessSuccessProbability,
          ) !== 0
        )
          continue;
        compared.set(a.offer.head.candidateId, agenda);
        compared.set(b.offer.head.candidateId, agenda);
        a.offer.moduleCandidatePreferenceRank = Math.max(
          1,
          a.offer.moduleCandidatePreferenceRank ?? 0,
          previousRank,
        );
        b.offer.moduleCandidatePreferenceRank = 0;
      }
    }
  }
  return compared;
}

// Join legal alternatives to the score owner's actual search offers before
// comparing lines. Even a legal route with no admitted head is informative.
// Do not use the subsequent choice, Runner action or mandatory draw here.
export function observeScoreSiteCosts(
  input: AiDecisionInput,
  offers: readonly TurnRemainderSearchOffer[],
  compared: ReadonlyMap<string, string>,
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
            comparedByCost: compared.has(head.candidateId),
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
