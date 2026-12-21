import type { AiDecisionInput } from "../../packages/shared/src/index.ts";
import { buildActionSemanticCandidates } from "../../packages/ai/src/action-semantic-candidate";
import { corpNextTurnScoreContinuationProjects } from "../../packages/ai/src/corp/score/score-project-signals";
import { assessCorpExactIceRezAgainstScoreReserves } from "../../packages/ai/src/corp/defense/corp-defense-score-reserve";
import { corpCurrentRunAgendaExposure } from "../../packages/ai/src/corp/defense/corp-server-protection-reserve";
import { corpCurrentRunAccessServerId } from "../../packages/ai/src/corp/defense/corp-central-defense-facts-adapter";
import {
  projectExactCorpIceRezRoute,
  readExactInstalledCorpIceRezQuote,
} from "../../packages/ai/src/runtime/corp-exact-ice-rez-route";
import { visibleInstalledRoot } from "../../packages/ai/src/runtime/visible-server-cards";
import {
  scoreSchedule,
  scoringTurns,
} from "../../packages/ai/src/simulation/corp-score-schedule";
import { restrictedRezSource } from "../../packages/ai/src/simulation/corp-draw-runner-window";

// Read-only development probe. Both budgets assume the project survives and
// no further payments occur. Never feed an alternate command into the planner.
export function inspectIceOffer(input: AiDecisionInput) {
  const v = input.playerView,
    legal = input.legalActions;
  const offers = legal.filter((a) => a.type === "rez_ice");
  if (input.side !== "corp" || !offers.length) return;
  const open = (reason: string) => ({ status: "open" as const, reason });
  const run = v.run;
  const passes = legal.filter((a) => a.type === "decline_rez");
  if (!run || offers.length !== 1 || passes.length !== 1 || legal.length !== 2)
    return open("not_binary");
  const offer = offers[0]!;
  if (
    v.side !== "corp" ||
    legal.some(
      (a) => a.side !== "corp" || a.expiresAtStateVersion !== v.stateVersion,
    )
  )
    return open("binding");
  const server = run.attackedServerId;
  const ice = v.servers
    .find((s) => s.id === server)
    ?.ice.find((c) => c.instanceId === offer.source);
  const target = corpCurrentRunAccessServerId(input);
  if (!ice?.known || !ice.definitionId || !target) return open("target");
  const params = { input, sourceCard: ice, targetServerId: server };
  const candidates = buildActionSemanticCandidates({
    legalActions: legal,
    observerSide: "corp",
    stateVersion: v.stateVersion,
    projectionMode: "basic_semantics",
    visibleSourceDefinitionsByInstanceId: {
      [ice.instanceId]: ice.definitionId,
    },
  });
  const candidate = candidates.find((c) => c.actionId === offer.actionId);
  if (!candidate) return open("missing_candidate");
  const price = readExactInstalledCorpIceRezQuote({ ...params, candidate });
  if (
    !price ||
    price.quote.mandatoryAdditionalCosts.agendaPoints ||
    offer.corpIceRezPaymentQuote ||
    offer.corpRezStateCostQuote ||
    restrictedRezSource(v) ||
    price.totalRezCredits > v.own.credits ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return open("nonstandard_payment");
  const route = projectExactCorpIceRezRoute({ ...params, candidate });
  if (
    route?.immediateCorpCreditGain ||
    (route && route.totalRezCredits !== price.totalRezCredits)
  )
    return open("other_cash_flow");
  // Reconstruct only the published continuation claims. Resident plan IDs
  // and any intervening choices are deliberately not reconstructed here.
  const projects = corpNextTurnScoreContinuationProjects(input, candidates);
  const reserve =
    route &&
    assessCorpExactIceRezAgainstScoreReserves({
      input,
      route,
      scoreProjects: projects,
    });
  const exposure = corpCurrentRunAgendaExposure(input, server);
  const turns = v.own.corpFutureFlexibleClicks,
    draws = scoringTurns(v);
  if (!turns || draws === undefined) return open("budget");
  const agendas = [];
  for (const site of v.servers)
    for (const card of visibleInstalledRoot(site)) {
      if (!card.known || card.type !== "agenda") continue;
      const required = card.advancementRequirement;
      if (required === undefined || card.agendaPoints === undefined)
        return open("agenda");
      const remaining = Math.max(0, required - (card.advancementCounters ?? 0));
      // Earliest payment, without adding any discretionary post-score floor.
      const forecast = (cash: number) => {
        const s = scoreSchedule(
          remaining,
          0,
          cash,
          turns,
          draws,
          v.own.corpCreditGainDebt ?? 0,
        );
        return {
          cash,
          funding: s.funding,
          effort: s.effort,
          window: s.kind,
          reason: s.reason,
        };
      };
      const claim = projects.find(
        (p) => p.agendaInstanceId === card.instanceId,
      )?.continuationReserve;
      const pass = forecast(v.own.credits);
      const rez = forecast(v.own.credits - price.totalRezCredits);
      const timing =
        pass.window === "none"
          ? "outside"
          : pass.window === rez.window
            ? "same"
            : pass.window === "next"
              ? "lose_next"
              : "lose_second";
      agendas.push({
        site: site.id,
        exposed: site.id === target,
        points: card.agendaPoints,
        wins: card.agendaPoints + v.own.agendaPoints >= v.agendaPointsToWin,
        remaining,
        claim: claim?.requiredCreditsBeforeNextCorpTurn ?? null,
        timing,
        pass,
        rez,
      });
    }
  return {
    status: "compared" as const,
    server,
    target,
    ice: ice.definitionId,
    price: price.totalRezCredits,
    runId: run.runId,
    runnerClicks: v.opponent.clicks,
    gainDebt: v.own.corpCreditGainDebt ?? 0,
    turns,
    runnerCredits: v.opponent.credits,
    exposure: exposure ?? null,
    terminalExposure: exposure
      ? exposure.maximumPoints + v.opponent.agendaPoints >= v.agendaPointsToWin
      : null,
    route: route?.routeKind ?? null,
    accessBefore: route?.before?.runnerAccessSuccessProbability ?? null,
    accessAfter: route?.after?.runnerAccessSuccessProbability ?? null,
    admission: reserve
      ? {
          preserved: reserve.preservesReserve,
          scoreTiming: reserve.scoreTiming ?? null,
          required: reserve.requiredCreditsAfterRez,
          reason: reserve.opportunity.reason,
          unknown: reserve.opportunity.unknownServerIds,
        }
      : null,
    agendas,
  };
}
