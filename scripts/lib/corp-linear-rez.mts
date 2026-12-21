import type { AiDecisionInput } from "../../packages/shared/src/index.ts";
import { compareBinaryIceOffer } from "../../packages/ai/src/simulation/corp-rez-comparison";
import { visibleInstalledRoot } from "../../packages/ai/src/runtime/visible-server-cards";
import { scoreSchedule } from "../../packages/ai/src/simulation/corp-score-schedule";

// Read-only development probe. Both budgets assume the project survives and
// no further payments occur. Never feed an alternate command into the planner.
export function inspectIceOffer(input: AiDecisionInput) {
  const result = compareBinaryIceOffer(input);
  if (result?.status !== "comparable") return result;
  const {
    server,
    target,
    ice,
    price,
    run,
    projects,
    reserve,
    exposure,
    turns,
    draws,
    route,
  } = result;
  const v = input.playerView;
  const open = (reason: string) => ({ status: "open" as const, reason });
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
