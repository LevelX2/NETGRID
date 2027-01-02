import type { CorpTurnForecast } from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  assessAccessAfterSaving,
  heldRdDefense,
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
  type CorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import { agendaCover } from "../corp/defense/agenda-cover";
import { singleRdCombination } from "../corp/defense/rd-point-window";
import { forecastScoreRez } from "../corp/defense/score-rez-outlook";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { agendaTerms, scoreBudget } from "../corp/score/score-alternatives";
import { scoreSchedule, type ScoreSchedule } from "./corp-score-schedule";

export type NextScoreReserve = { server: string; credits: number };

// Requote only a completed Engine endpoint. This routine has no access to
// actual subsequent actions, hidden cards or even the identities of draws.
export function forecastScoreWindows(
  input: AiDecisionInput,
  window: ReturnType<CorpTurnForecast["wait"]> | undefined,
  jointRez: number,
  only?: string,
  observe?: (agenda: string, schedule: ScoreSchedule) => void,
  reviewOffense = false,
  eligible?: ReadonlySet<string>,
): ScoreSchedule[] | null {
  if (!window?.complete) return null;
  const view = window.projectedView;
  const budget = scoreBudget(input, view);
  if (budget.status === "open") return null;
  const { current } = budget;
  const ledger: AgendaRezLedger = new WeakMap();
  const notes: AgendaRiskNotes | undefined = reviewOffense
    ? new WeakMap()
    : undefined;
  if (notes) notes.access = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(current, 0, eligible, notes, ledger);
  if (risk.knowledge !== "known" || risk.jointRezCredits !== jointRez)
    return null;
  return scoresForDefense(input, window, budget, risk, ledger, {
    only,
    observe,
    notes,
  });
}

// Reuse the owner's exact receipt within this endpoint. In particular,
// the saving-turn calculation may use only the ICE actually budgeted.
export function scoresForDefense(
  input: AiDecisionInput,
  window: Extract<ReturnType<CorpTurnForecast["wait"]>, { complete: true }>,
  budget: Extract<ReturnType<typeof scoreBudget>, { status: "known" }>,
  risk: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  ledger: AgendaRezLedger,
  {
    only,
    observe,
    notes,
    deadlines,
  }: {
    only?: string | undefined;
    observe?: ((agenda: string, schedule: ScoreSchedule) => void) | undefined;
    notes?: AgendaRiskNotes | undefined;
    deadlines?: WeakMap<ScoreSchedule, NextScoreReserve> | undefined;
  },
): ScoreSchedule[] | null {
  const { current, turns, draws, gainDebt } = budget;
  const { projectedView: view } = window;
  const jointRez = risk.jointRezCredits;
  const free = view.own.credits - jointRez;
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
        gainDebt,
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
      const maestro = input.profileId === "corp-maestro-v0.1-hard";
      const defended = plan.kind !== "none" && !first.numerator &&
        (plan.kind === "next" || afterSaving?.access === 0);
      if (maestro && (schedule.access === 1 || defended)) {
        const cover = agendaCover(current, site, ledger.get(risk)!, schedule.access, afterSaving);
        if (cover) schedule.cover = cover;
        if (!input.playerView.servers.some(s => s.id === site.id &&
          visibleInstalledRoot(s).some(c => c.instanceId === card.instanceId)))
          schedule.newInstallation = true;
      }
      if (maestro && defended) {
        schedule.progress = {
          counters: card.advancementCounters ?? 0,
          remainingInHq: view.own.gripOrHq.filter(
            (c) => c.known && c.type === "agenda",
          ).length,
        };
      }
      if (deadlines && plan.kind === "next") {
        const reserve = nextScoreReserve(current, card, site.id, terms);
        if (typeof reserve === "number" && reserve <= free)
          deadlines.set(schedule, { server: site.id, credits: reserve });
      }
      if (notes && plan.kind !== "none") {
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
        const scoreFirst =
          plan.kind === "second" &&
          plan.funding > 0 &&
          jointRez > 0 &&
          plan.advance <= turns[0]!
            ? nextScoreDefense(current, card, site.id, terms, free)
            : undefined;
        const spareClicks = last.budget - last.money - last.counters;
        const spareCredits = last.cash - terms.afterScore;
        // Move one marker from the first to the second turn if necessary.
        // No unobserved draw or speculative future income pays for the ICE.
        const defense =
          plan.kind === "second" &&
          !plan.funding &&
          !plan.gainDebt &&
          plan.turns[0]!.budget > 0 &&
          spareClicks > 0 &&
          !risk.terminalAccessPossible &&
          !schedule.access &&
          afterSaving?.access === 0 &&
          savings?.rdAfterSaving?.terminal &&
          savings.rdAfterSaving.access > 0 &&
          input.playerView.own.gripOrHq.some(
            (c) => c.instanceId === card.instanceId,
          )
            ? heldRdDefense(
                input,
                window.heldRdIce,
                risk,
                ledger,
                savings,
                site.id,
              )
            : undefined;
        const margin = defense && spareCredits - defense.install - defense.rez;
        schedule.opportunity = {
          ...(defense && margin !== undefined
            ? {
                rdFollowUp: {
                  ...defense,
                  margin,
                  status: margin >= 0 ? "funded" : "short",
                },
              }
            : {}),
          ...(plan.kind === "second" && savings?.rdAfterSaving
            ? { rdAfterSaving: savings.rdAfterSaving }
            : {}),
          ...(scoreFirst ? { scoreFirst } : {}),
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
          spareClicks,
          spareCredits,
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

// Preserve the same certified next-turn reserve used during the actual
// Run. This is a second quote, not an instruction to decline activation.
function nextScoreDefense(
  current: AiDecisionInput,
  card: VisibleCard,
  site: string,
  terms: { advance: number; afterScore: number },
  free: number,
) {
  const unknown = (reason: string) => ({ status: "unknown" as const, reason });
  const reserved = nextScoreReserve(current, card, site, terms);
  if (typeof reserved !== "number") return unknown(reserved);
  if (reserved <= free || reserved > current.playerView.own.credits) return;
  const risk = assessCorpAgendaWindowRisk(current, reserved);
  if (risk.knowledge !== "known") return unknown(risk.reason);
  const at = (id: string) =>
    risk.servers.find((s) => s.serverId === id)?.accessProbability;
  const rd = at("rd"),
    fort = at(site);
  if (!rd || !fort) return unknown("score_defense_target");
  return {
    status: "known" as const,
    reserved,
    shortfall: reserved - free,
    rez: risk.jointRezCredits,
    access: fort.numerator / fort.denominator,
    rd: rd.numerator / rd.denominator,
    maximum: risk.maximumAccessiblePoints,
    exposure: risk.conditionalPointExposure,
    terminal: risk.terminalAccessPossible,
  };
}

function nextScoreReserve(
  current: AiDecisionInput,
  card: VisibleCard,
  site: string,
  terms: { advance: number; afterScore: number },
) {
  if (terms.afterScore) return "post_score_reserve";
  const quote = card.scoreContinuationQuote;
  const view = current.playerView;
  if (
    !quote?.complete ||
    quote.agendaCardId !== card.instanceId ||
    quote.serverId !== site ||
    quote.expiresAtStateVersion !== view.stateVersion ||
    quote.remainingAdvancementCounters !== terms.advance ||
    quote.scoreTimingBlockedThisTurn
  )
    return "next_score_quote";
  return quote.creditsRequiredBeforeNextCorpTurn;
}
