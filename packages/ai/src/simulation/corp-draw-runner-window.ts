import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { priceDrawPosition } from "./corp-draw-linear";
import type { CorpTurnForecast } from "@netgrid/engine";
import type { AiDecisionInput, PlayerView } from "@netgrid/shared";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { corpPlannedHqAccessCount } from "../corp/defense/corp-central-defense-facts-adapter";
import {
  corpFundedCentralProtectionReserve,
  corpServerAgendaExposure,
  corpServerProtectionClaims,
} from "../corp/defense/corp-server-protection-reserve";
import { corpConditionalScoreCreditReserve } from "../corp/score/score-protection-needs";
import type { CorpFundedRemoteAccessRiskNeed as Need } from "../runtime/corp-funded-score-protection";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";

type Window =
  | ReturnType<CorpTurnForecast["wait"]>
  | { complete: true; via: "discard"; projectedView: PlayerView };
export type DrawProject = {
  input: AiDecisionInput;
  agenda: string;
  target: Need["targetServerId"];
  maximum: Need["objective"]["maximumRunnerAccessSuccessProbability"];
};

export function restrictedRezSource(view: Pick<PlayerView, "servers" | "own">) {
  return (
    !!view.own.installRezOnlyCredits ||
    [
      ...view.own.scoreArea,
      ...view.servers.flatMap((s) =>
        visibleInstalledRoot(s).filter((c) => c.rezzed),
      ),
    ].some(
      (c) =>
        c.known &&
        c.definitionId !== undefined &&
        planningCardByDefinitionId(
          c.definitionId,
        )?.engine.restrictedHostedCreditSource?.usableFor.includes("rez_ice"),
    )
  );
}

export const unavailable = (reason: string) => ({
  status: "open" as const,
  reason,
});

function hqExposure(input: AiDecisionInput) {
  const count = corpPlannedHqAccessCount(input);
  const exposure = corpServerAgendaExposure(input, "hq");
  if (count === undefined || !exposure) return unavailable("hq_quote");
  return {
    status: "known" as const,
    cards: input.playerView.own.gripOrHq.length,
    accesses: count,
    ...exposure,
  };
}

function runnerInput(project: Pick<DrawProject, "input">, window: Window) {
  if (!window.complete) return unavailable(window.reason);
  const view = window.projectedView;
  if (
    view.activeSide !== "runner" ||
    view.timingPoint !== "runner_action.main" ||
    view.stateVersion <= project.input.playerView.stateVersion
  )
    return unavailable("runner_window");
  // Preserve the reconciled deck snapshot for central claims, but discard
  // the old actions and event tail. Synthetic draw DTOs have no deck snapshot.
  const current: AiDecisionInput = {
    ...project.input,
    playerView: { ...view, legalActions: [], publicEvents: [] },
    legalActions: [],
    eventTail: [],
  };
  return { status: "known" as const, current };
}

export function agendaTerms(
  current: AiDecisionInput,
  card: PlayerView["own"]["gripOrHq"][number],
) {
  const view = current.playerView;
  const { advancementRequirement: required, agendaPoints: points } = card;
  if (
    !card.known ||
    card.type !== "agenda" ||
    required === undefined ||
    points === undefined ||
    !Number.isSafeInteger(required) ||
    required < 0 ||
    !Number.isSafeInteger(points) ||
    points < 0
  )
    return unavailable("agenda_terms");
  if (restrictedRezSource(view)) return unavailable("payment_source");

  const advance = Math.max(0, required - (card.advancementCounters ?? 0));
  const afterScore = corpConditionalScoreCreditReserve(
    current,
    card,
    view.own.agendaPoints + points >= view.agendaPointsToWin,
  );
  return { status: "known" as const, points, advance, afterScore };
}

// The same side-safe runner window supplies both the reserve and the hand
// population. Never look up the agenda in the pre-action hand for pricing.
export function heldAgendaFacts(
  project: Pick<DrawProject, "agenda" | "input">,
  window: Window,
) {
  const frame = runnerInput(project, window);
  if (frame.status === "open") return frame;
  const { current } = frame;
  const card = current.playerView.own.gripOrHq.find(
    (c) => c.instanceId === project.agenda,
  );
  const info = card
    ? agendaTerms(current, card)
    : unavailable("agenda_not_in_hq");
  if (info.status === "open") return info;
  const hq = hqExposure(current);
  const own = current.playerView.own;
  return {
    status: "known" as const,
    current,
    hq,
    info,
    turns: own.corpFutureFlexibleClicks,
    draws: own.stackOrRdCount,
  };
}

export function remainingAgendaInHq(
  project: DrawProject,
  window: Window,
  clicks: number,
  inspectHq = false,
  scoreHorizon = false,
) {
  const held = heldAgendaFacts(project, window);
  if (held.status === "open") return { hq: held, linear: held };
  const { current, info, hq, turns, draws } = held;
  return {
    hq,
    ...(inspectHq ? { holdTerms: { ...info, turns, draws, current } } : {}),
    linear: priceDrawPosition(
      current,
      "hq",
      info.points,
      info.advance,
      info.afterScore,
      clicks,
      inspectHq,
      scoreHorizon,
    ),
  };
}
// The project has actually arrived at the runner window in this projection.
// Price defense twice: what can stop the run now, and what can still stop it
// with all remaining counters, the post-score floor and the central claim held?
export function assessDrawWindow(
  project: DrawProject,
  window: Window,
  clicksLeft: number,
  drawn?: { id: string; installedAt: string | null },
  scoreHorizon = false,
) {
  const frame = runnerInput(project, window);
  if (frame.status === "open") return frame;
  const { current } = frame;
  const view = current.playerView;
  const sites = view.servers.filter((s) =>
    visibleInstalledRoot(s).some((c) => c.instanceId === project.agenda),
  );
  const site = sites[0];
  if (
    !site ||
    sites.length !== 1 ||
    (project.target === "new_remote"
      ? project.input.playerView.servers.some((s) => s.id === site.id)
      : site.id !== project.target)
  )
    return unavailable("agenda_site");
  if (
    drawn &&
    (drawn.installedAt === null
      ? !view.own.gripOrHq.some((c) => c.instanceId === drawn.id && c.known)
      : drawn.installedAt !== site.id ||
        !site.ice.some((c) => c.instanceId === drawn.id))
  )
    return unavailable("drawn_copy");

  const card = visibleInstalledRoot(site).find(
    (c) => c.instanceId === project.agenda,
  )!;
  const info = agendaTerms(current, card);
  if (info.status === "open") return info;
  const { points, advance, afterScore } = info;
  const hq = hqExposure(current);
  const quote = (creditBreakdown: { reserveId: string; credits: number }[]) =>
    assessCorpAgendaProtectionWindow(
      current,
      view,
      site.id,
      { creditBreakdown, hardClickReserve: 0 },
      project.maximum,
      clicksLeft,
      { requireCompleteRezAssessment: true },
    );
  const price = (a: ReturnType<typeof quote>) => {
    if (a.knowledge !== "known") return unavailable(a.unknownReason);
    if (
      a.rezSearchIncomplete ||
      a.totalSelectedAgendaPointCost ||
      a.minimumSatisfyingRezCosts?.some((c) => c.agendaPoints)
    )
      return unavailable("other_rez_cost");
    const { numerator, denominator } =
      a.protection.runnerAccessSuccessProbability;
    return {
      status: "known" as const,
      access: numerator / denominator,
      rez: a.totalSelectedRezCost,
      usesDrawnIce:
        !!drawn && a.selectedRezCosts.some((c) => c.iceInstanceId === drawn.id),
      cashAfterRez: a.creditsAfterDefense,
      funded: a.fundedProtection,
      shortBy: a.minimumAdditionalCreditsToSatisfy ?? null,
    };
  };
  const defense = price(quote([]));
  const base = {
    status: "reached" as const,
    fort: site.id,
    points,
    linear: priceDrawPosition(
      current,
      site.id,
      points,
      advance,
      afterScore,
      clicksLeft,
      false,
      scoreHorizon,
    ),
    clicksLeft,
    credits: view.own.credits,
    advance,
    afterScore,
    hq,
    defense,
  };
  if (
    corpServerProtectionClaims(current).unknownServerIds.some(
      (id) => id === "hq" || id === "rd",
    )
  )
    return { ...base, scoring: unavailable("central_claim") };
  const central = corpFundedCentralProtectionReserve(
    current,
    undefined,
    points,
  );
  const total = central + advance + afterScore;
  const protectedScore =
    total === 0
      ? defense
      : price(
          quote([
            { reserveId: "defense_central_protection", credits: central },
            {
              reserveId: "remaining_advancement:" + project.agenda,
              credits: advance,
            },
            {
              reserveId: "post_score_floor:" + project.agenda,
              credits: afterScore,
            },
          ]),
        );
  return {
    ...base,
    scoring: {
      ...protectedScore,
      central,
      reserve: total,
      balanceAfterDefense:
        defense.status === "known" ? defense.cashAfterRez - total : null,
    },
  };
}
