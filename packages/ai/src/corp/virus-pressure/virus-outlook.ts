import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { corpActionZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { decisionDerivedValue } from "../../decision-derived-cache";
import {
  corpGeneralCredits,
  currentCorpCreditObligation,
  preservesGeneralCreditPayment,
} from "../../plans/corp-credit-obligation";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { corpPurgeBoard } from "./corp-purge-board-facts";
import { findVisibleCorpServerCard } from "../../runtime/visible-card-lookup";
import {
  buildCorpVirusPressureSignals,
  hasVirusDrawRescue,
} from "./virus-pressure-signals";
import type { CorpVirusPressureSignal } from "./virus-pressure-types";

const WINDOW = Symbol("corp-virus-window");
const HAS_WINDOW = Symbol("corp-has-virus-window");

function deadline(rd: number, gross: number | undefined) {
  return {
    rd,
    gross,
    shortfall: gross === undefined ? undefined : Math.max(0, gross - rd),
  };
}

// Keep the exact command and card handles in the private binding. Locations
// in a comparison are positions on this board, never future action IDs.
function site(input: AiDecisionInput, id: unknown) {
  if (typeof id !== "string") return;
  if (id === "hq" || id === "rd" || id === "archives") return id;
  const index = input.playerView.servers.findIndex((s) => s.id === id);
  return index < 0 ? undefined : { remoteAt: index };
}

function sourcePosition(input: AiDecisionInput, id: string) {
  const { server } = findVisibleCorpServerCard(input, id)!;
  return {
    site: site(input, server.id),
    rootAt: server.root.findIndex((c) => c.instanceId === id),
  };
}

function response(
  input: AiDecisionInput,
  a: LegalAction,
  signal?: CorpVirusPressureSignal,
) {
  const view = input.playerView;
  const payload = a.payload;
  const rd = view.own.stackOrRdCount;
  const gross = view.corpMandatoryGrossDrawCount;
  const clicks = actionClickCost(a);
  const credits = actionCreditCost(a);
  const route = signal?.drawRoute;
  const score = signal?.opensScore;
  if (route && route.effect.kind === "draw" && signal?.fundingNeedId) {
    return {
      mode: "fund" as const,
      clicks,
      credits,
      minimum: route.fundingClicks,
      source: sourcePosition(input, route.sourceId),
      counter: route.effect.counterType,
      count: route.effect.initialCount,
      fundingClicks: route.fundingClicks,
      removals: route.removals,
      totalCredits: route.removals * route.activationCost,
      afterSequence: deadline(rd, route.grossAfter),
    };
  }
  if (
    payload?.cardImplementationEffectKind === "remove_one_public_virus_counter"
  ) {
    const reduction = payload.singleVirusCounterMandatoryDrawReduction;
    if (!signal || typeof reduction !== "number") return;
    return {
      mode: "one" as const,
      clicks,
      credits,
      minimum: clicks,
      source: sourcePosition(input, a.source),
      target: payload.singleVirusCounterTargetScope,
      ...(payload.singleVirusCounterTargetScope === "public_card"
        ? {
            rigAt: view.opponent.rig?.findIndex(
              (c) => c.instanceId === payload.singleVirusCounterTargetCardId,
            ),
          }
        : {}),
      site: site(input, payload.singleVirusCounterTargetServerId),
      position: payload.singleVirusCounterTargetPosition,
      counter: payload.virusCounterType,
      count: payload.singleVirusCounterTargetCount,
      after: deadline(rd, gross === undefined ? undefined : gross - reduction),

      ...(route
        ? {
            removals: route.removals,
            totalCredits: route.removals * route.activationCost,
            afterSequence: deadline(rd, route.grossAfter),
          }
        : {}),
      ...(score
        ? {
            opensScore: {
              site: site(input, score.serverId),
              points: score.points,
              wins: score.wins,
            },
          }
        : {}),
    };
  }
  if (payload?.selectiveVirusRemovalMode === "main") {
    const relief = payload.selectiveVirusDrawRelief;
    if (typeof relief !== "number") return;
    // A marker choice follows the operation as a separate
    // decision. This is the best available relief, not a resolved selection.
    return {
      mode: "select" as const,
      clicks,
      credits,
      minimum: clicks,
      relief,
      rescueByChoice: !!signal?.selectiveDrawRescue,
      bestAfterChoice: deadline(
        rd,
        gross === undefined ? undefined : gross - relief,
      ),
    };
  }
  const scope = signal?.scope;
  if (payload?.virusHandMode === "purge_location") {
    const ice =
      payload.virusLocationKind === "ice" &&
      typeof payload.targetCardId === "string"
        ? findVisibleCorpServerCard(input, payload.targetCardId)
        : undefined;
    const target = {
      location: payload.virusLocationKind,
      site: site(input, ice?.server.id ?? payload.targetServerId),
      ...(ice
        ? {
            iceAt: ice.server.ice.findIndex(
              (c) => c.instanceId === ice.card.instanceId,
            ),
          }
        : {}),
    };
    if (!scope) {
      const transition = corpActionZoneTransitionProjectionStatus(a);
      return {
        mode: "location" as const,
        clicks,
        credits,
        minimum: clicks,
        ...target,
        blocked: "draw_horizon" as const,
        ...(transition.status === "guaranteed"
          ? {
              after: deadline(
                rd - transition.projection.netRdConsumption,
                transition.projection.mandatoryGrossDrawCountAfter,
              ),
            }
          : {}),
      };
    }
    const { remainingDeckCards, mandatoryGrossDrawAfter, ...counters } = scope;
    return {
      mode: "location" as const,
      clicks,
      credits,
      minimum: clicks,
      ...target,
      counters,
      after: deadline(remainingDeckCards, mandatoryGrossDrawAfter),
    };
  }
  if (!signal || !scope) return;
  const { remainingDeckCards, mandatoryGrossDrawAfter, ...counters } = scope;
  return {
    mode:
      a.type === "purge_runner_virus_counters"
        ? ("pools" as const)
        : ("full" as const),
    clicks,
    credits,
    minimum: signal.minimumClicks ?? signal.actionCost,
    totalClicks: signal.actionCost,
    carriedClicks: Math.max(0, signal.actionCost - view.own.clicks),
    counters,
    worstAfter: deadline(remainingDeckCards, mandatoryGrossDrawAfter),
  };
}

type Response = NonNullable<ReturnType<typeof response>> & {
  paymentBlocked: boolean;
  rescuesDraw: boolean;
};

function inspect(
  input: AiDecisionInput,
  signals: readonly CorpVirusPressureSignal[],
) {
  const view = input.playerView;
  const now = deadline(
    view.own.stackOrRdCount,
    view.corpMandatoryGrossDrawCount,
  );
  const general = corpGeneralCredits(view.own);
  const due = currentCorpCreditObligation(input);
  const byAction = new Map<string, Response[]>();
  const choices: Response[] = [];
  const current = new Map<string, CorpVirusPressureSignal[]>();
  for (const signal of signals) {
    if (signal.stateVersion !== view.stateVersion) continue;
    const group = current.get(signal.actionId);
    if (group) group.push(signal);
    else current.set(signal.actionId, [signal]);
  }
  for (const a of input.legalActions) {
    if (!actionMatchesCurrentDecision(input, a)) continue;
    const matches = current.get(a.actionId);
    if (
      !matches &&
      a.payload?.virusHandMode !== "purge_location" &&
      a.payload?.selectiveVirusRemovalMode !== "main"
    )
      continue;
    for (const signal of matches ?? [undefined]) {
      const effect = response(input, a, signal);
      if (!effect) continue;
      const funds = effect.mode === "fund" ? effect.fundingClicks : 0;
      const cost = effect.totalCredits ?? effect.credits;
      const paymentBlocked =
        due !== undefined &&
        !(effect.mode === "one" && effect.opensScore?.wins) &&
        !preservesGeneralCreditPayment(general, general + funds - cost, due);
      const rescuesDraw =
        !paymentBlocked && !!signal && hasVirusDrawRescue(signal);
      const measured = { ...effect, paymentBlocked, rescuesDraw };
      const grouped = byAction.get(a.actionId);
      if (grouped) grouped.push(measured);
      else byAction.set(a.actionId, [measured]);
      choices.push(measured);
    }
  }
  const rescues = choices.filter((e) => e.rescuesDraw);
  return {
    byAction,
    window: {
      ...now,
      remaining: corpPurgeBoard(input).full,
      virusDraws: view.corpMandatoryBaseDrawQuote?.virusDrawCount,
      clicks: view.own.clicks,
      general,
      due,
      futureClicks: view.own.corpFutureFlexibleClicks,
      freeScores: input.legalActions.filter(
        (a) => a.type === "score_agenda" && actionClickCost(a) === 0,
      ).length,
      choices,
      rescues: rescues.length,
      lastEntry:
        rescues.length > 0 &&
        rescues.every((e) => e.minimum === view.own.clicks),
    },
  };
}

export function virusForAction(
  input: AiDecisionInput,
  signals: readonly CorpVirusPressureSignal[],
  scores: readonly CorpScoreProjectSignal[],
  id: string,
) {
  if (
    !signals.length &&
    !decisionDerivedValue(
      input,
      HAS_WINDOW,
      () =>
        !!input.playerView.corpMandatoryBaseDrawQuote?.virusDrawCount ||
        input.legalActions.some(
          (a) =>
            a.payload?.selectiveVirusRemovalMode === "main" ||
            a.payload?.virusHandMode === "purge_location",
        ) ||
        corpPurgeBoard(input).full.totalCounters > 0,
    )
  )
    return;
  const { window, byAction } = decisionDerivedValue(input, WINDOW, () =>
    inspect(input, signals),
  );
  const actions = byAction.get(id);
  const scoreWindows = scores.flatMap((s) => {
    if (!s.feasible || !s.sameTurnCloseout) return [];
    const cost = s.sameTurnConversionResourceCost;
    return [
      {
        site: site(input, s.serverId),
        points: s.agendaPoints,
        wins: s.terminalScore,
        beforePurge: !!s.advanceBeforeDrawRescue,
        ...(cost?.stateVersion === input.playerView.stateVersion
          ? { clicks: cost.clicks, credits: cost.credits }
          : {}),
      },
    ];
  });
  return { before: window, scoreWindows, responses: actions ?? [] };
}

// A known board with a draw deficit is not a safely completed turn.
// A credit, an unspent activation or a projected release alone cannot cover it.
export function openVirusDeadline(
  steps: readonly {
    virusPressure?: { shortfall: number | undefined };
  }[],
) {
  const end = steps.at(-1)?.virusPressure;
  return !!end && end.shortfall !== 0;
}

// Re-read even at zero clicks. A paid removal and the score it opens can
// both still be legal. A later branch never inherits a projected action.
export function projectedVirusWindow(input: AiDecisionInput) {
  const { window, byAction } = decisionDerivedValue(input, WINDOW, () =>
    inspect(input, buildCorpVirusPressureSignals(input)),
  );
  return {
    window,
    review(matches: (a: LegalAction) => boolean) {
      const current = input.legalActions.filter(matches);
      if (current.length !== 1) throw Error("corp_projection:virus_binding");
      return byAction
        .get(current[0]!.actionId)
        ?.find((e) => !e.paymentBlocked && !("blocked" in e));
    },
  };
}
