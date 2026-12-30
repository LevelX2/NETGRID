import type { CorpTurnForecast } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  assessAccessAfterSaving,
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import { singleRdCombination } from "../corp/defense/rd-point-window";
import { forecastScoreRez } from "../corp/defense/score-rez-outlook";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { agendaTerms, restrictedRezSource } from "./corp-draw-runner-window";
import {
  scoreSchedule,
  scoringTurns,
  type ScoreSchedule,
} from "./corp-score-schedule";

// Requote only a completed Engine endpoint. This routine has no access to
// actual subsequent actions, hidden cards or even the identities of draws.
export function forecastScoreWindows(
  input: AiDecisionInput,
  window: ReturnType<CorpTurnForecast["wait"]> | undefined,
  jointRez: number,
  only?: string,
  observe?: (agenda: string, schedule: ScoreSchedule) => void,
  reviewOffense = false,
): ScoreSchedule[] | null {
  if (!window?.complete) return null;
  const view = window.projectedView;
  if (
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.stateVersion <= input.playerView.stateVersion ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    restrictedRezSource(view)
  )
    return null;
  const turns = view.own.corpFutureFlexibleClicks;
  const draws = scoringTurns(view);
  if (!turns || draws === undefined) return null;
  const current: AiDecisionInput = {
    ...input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
    eventTail: [],
  };
  const ledger: AgendaRezLedger = new WeakMap();
  const notes: AgendaRiskNotes | undefined = reviewOffense
    ? new WeakMap()
    : undefined;
  if (notes) notes.access = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(current, 0, undefined, notes, ledger);
  if (risk.knowledge !== "known" || risk.jointRezCredits !== jointRez)
    return null;
  const free = view.own.credits - risk.jointRezCredits;
  const forecasts: ScoreSchedule[] = [];
  let savings: ReturnType<typeof assessAccessAfterSaving>;
  for (const site of view.servers) {
    for (const card of visibleInstalledRoot(site)) {
      if (
        !card.known ||
        card.type !== "agenda" ||
        (only !== undefined && card.instanceId !== only)
      )
        continue;
      const terms = agendaTerms(current, card);
      if (terms.status !== "known" || !terms.points) return null;
      const plan = scoreSchedule(
        terms.advance,
        terms.afterScore,
        free,
        turns,
        draws,
        view.own.corpCreditGainDebt ?? 0,
      );
      const first = risk.servers.find(
        (s) => s.serverId === site.id,
      )?.accessProbability;
      if (!first) return null;
      let afterSaving: ScoreSchedule["afterSaving"] = null;
      if (plan.kind === "second") {
        savings ??= assessAccessAfterSaving(current, risk, ledger);
        if (!savings) return null;
        const p = savings.servers.find(
          (s) => s.serverId === site.id,
        )?.accessProbability;
        if (!p) return null;
        afterSaving = {
          creditsGained: savings.saved,
          clicks: savings.clicks,
          access: p.numerator / p.denominator,
        };
      }
      const schedule: ScoreSchedule = {
        ...plan,
        points: terms.points,
        jointRez,
        access: first.numerator / first.denominator,
        afterSaving,
      };
      if (reviewOffense && plan.kind !== "none") {
        const last = plan.turns.at(-1)!;
        const hq = view.own.gripOrHq;
        const reward =
          view.own.agendaPoints + terms.points < view.agendaPointsToWin
            ? forecastScoreRez(current, card, risk, ledger.get(risk)!)
            : undefined;
        const routes = notes?.access?.get(risk);
        const rdCombination =
          risk.terminalAccessPossible && routes?.singleRdDepth
            ? singleRdCombination(current, routes.singleRdDepth)
            : undefined;
        schedule.opportunity = {
          ...(rdCombination ? { rdCombination } : {}),
          ...(routes
            ? {
                attacks: { maximum: routes.maximum, exposure: routes.exposure },
              }
            : {}),
          sameInstalledAgenda:
            view.servers.every((s) =>
              visibleInstalledRoot(s).every(
                (c) => c.type !== "agenda" || c.instanceId === card.instanceId,
              ),
            ) &&
            input.playerView.servers.some(
              (s) =>
                s.id === site.id &&
                visibleInstalledRoot(s).some(
                  (c) => c.instanceId === card.instanceId,
                ),
            ),
          runnerTurns: plan.turns.length,
          spareClicks: last.budget - last.money - last.counters,
          spareCredits: last.cash - terms.afterScore,
          remainingPoints: Math.max(
            0,
            view.agendaPointsToWin - view.own.agendaPoints - terms.points,
          ),
          hqAgendas: hq.filter((c) => c.known && c.type === "agenda").length,
          hqCards: hq.length,
          ...(reward ? { reward } : {}),
        };
      }
      forecasts.push(schedule);
      observe?.(card.instanceId, schedule);
    }
  }
  if (only !== undefined && forecasts.length !== 1) return null;
  return forecasts;
}
