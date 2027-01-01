import { createCorpTurnForecast } from "@netgrid/engine";
import {
  compareDrawWindows,
  type DrawComparison,
} from "./corp-draw-comparison";
import { restrictedRezSource } from "../corp/score/score-alternatives";
import type { AiDecisionInput, GameState, LegalAction } from "@netgrid/shared";
import { agendaOfferBehindIce } from "../plans/corp-agenda-after-ice";
import { scoreProtectionRunnerFacts } from "../corp/defense/score-protection-runner-facts";
import { readPostInstallSourceRezBranches } from "../corp/defense/post-install-source-rez-branches";
import { readPostInstallRezQuoteDomain } from "../corp/defense/post-install-fort-run-quote";
import { exactCostDimension } from "../runtime/action-cost";
import {
  assessBestFundedCorpScoreProtection,
  projectCorpFundedIceInstallRoute,
  type CorpFundedRemoteAccessRiskNeed as Need,
} from "../runtime/corp-funded-score-protection";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { ordinaryDrawSamples } from "./corp-draw-samples";

type Sample = ReturnType<typeof ordinaryDrawSamples>[number];
type Opportunity = {
  status:
    | "met"
    | "progress"
    | "short"
    | "no_improvement"
    | "no_install"
    | "open";
  reason?: string;
  install?: number;
  rez?: number;
  gap?: number;
  use?: {
    agendaWindow: ReturnType<typeof agendaWindow>;
    accessReduction: number;
    beforeCash: number;
    afterCash: number;
    installClicks: number;
  };
};
const open = (reason: string): Opportunity => ({ status: "open", reason });

function access(p: { numerator: number; denominator: number }) {
  if (
    !Number.isSafeInteger(p.numerator) ||
    !Number.isSafeInteger(p.denominator) ||
    p.numerator < 0 ||
    p.numerator > p.denominator ||
    p.denominator <= 0
  )
    throw Error("corp_draw:probability");
  return p.numerator / p.denominator;
}

// The ability to place the agenda and the funding of the ICE are separate
// facts. Placement alone never certifies that a fresh rez bill is unchanged.
function agendaWindow(
  { input, forecast }: NonNullable<Sample["branch"]>,
  action: LegalAction,
  agenda: string,
) {
  const ice = forecast.start(action.actionId);
  if (!ice.known || ice.terminal) return "open" as const;
  const { fort, move } = agendaOfferBehindIce(
    input,
    action,
    ice.view,
    ice.continuations,
    agenda,
  );
  const present = (view: typeof ice.view) =>
    view.servers.some(
      (s) =>
        s.id === fort &&
        visibleInstalledRoot(s).some(
          (c) => c.instanceId === agenda && c.type === "agenda",
        ),
    );
  if (present(ice.view)) return "installed" as const;
  if (
    !ice.view.own.gripOrHq.some(
      (c) => c.instanceId === agenda && c.type === "agenda",
    )
  )
    return "open" as const;
  if (!move)
    return ice.view.own.clicks ? ("no_offer" as const) : ("no_click" as const);
  const placed = move.project();
  if (!placed.known || !present(placed.view)) return "open" as const;
  return "projected" as const;
}

// Fixed project and score budget. Recompute the defense assessment and the
// complete native install quote in the hypothetical post-draw frame.
function inspect(
  { id, branch }: Sample,
  need: Need,
  agenda: string,
): Opportunity {
  if (!branch) return open("draw_boundary");
  const { input } = branch;
  const v = input.playerView,
    own = v.own;
  const target = need.targetServerId;
  const server = v.servers.find((s) => s.id === target);
  if (!server && target !== "new_remote") return open("site_changed");
  const offers = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === id &&
      a.payload?.placement === "ice" &&
      a.payload.serverId === target,
  );
  if (!offers.length) return { status: "no_install" };
  if (offers.length !== 1) return open("multiple_installations");
  const action = offers[0]!;
  const cost = exactCostDimension(action, "credits"),
    clicks = exactCostDimension(action, "clicks");
  if (cost.status !== "known" || clicks.status !== "known")
    throw Error("corp_draw:install_cost");
  const runner = scoreProtectionRunnerFacts(input);
  const baseline = assessBestFundedCorpScoreProtection({
    ...runner,
    serverIce: server?.ice ?? [],
    ...(server ? { serverRoot: server.root } : {}),
    targetServerId: target,
    observedAtStateVersion: v.stateVersion,
    availableCorpCredits: own.credits,
    availableCorpClicks: own.clicks,
    availableCorpAgendaPoints: own.agendaPoints,
    scoreReserve: need.scoreReserve,
    maximumRunnerAccessSuccessProbability:
      need.objective.maximumRunnerAccessSuccessProbability,
    requireCompleteRezAssessment: true,
  });
  if (baseline.knowledge !== "known") return open(baseline.unknownReason);
  if (
    baseline.totalScoreReserveCredits !== need.baseline.totalScoreReserveCredits
  )
    throw Error("corp_draw:reserve");
  if (clicks.value + baseline.hardClickReserve > own.clicks)
    return { status: "no_install", reason: "reserved_click" };
  // The native branch answers a narrower question than a forecast for a
  // higher cash balance. Can any of its payments preserve the reserve NOW?
  // Never extrapolate an exact future gap from a minimum-funded quote.
  const currentIce = server?.ice ?? [];
  const domain = readPostInstallRezQuoteDomain(action, currentIce);
  if (domain.status === "known" && domain.domain === "single_source_rez") {
    const source = own.gripOrHq.find((c) => c.instanceId === id && c.known);
    if (!source) throw Error("corp_draw:missing_source");
    const branches = readPostInstallSourceRezBranches({
      action,
      source,
      currentIce,
      targetServerId: target,
      stateVersion: v.stateVersion,
      availableCreditsAfterInstall: own.credits - cost.value,
    });
    if (branches.status !== "known") return open(branches.reason);
    const choices = branches.quote.branches;
    if (
      choices.length &&
      choices.every(
        (b) =>
          b.funding.requiredAdditionalCredits > 0 ||
          b.funding.creditsAfterSourceRez < baseline.totalScoreReserveCredits,
      )
    )
      return {
        status: "short",
        reason: "payment_or_reserve",
        install: cost.value,
        ...(choices.length === 1 ? { rez: choices[0]!.sourceRez.credits } : {}),
      };
  }
  const route = projectCorpFundedIceInstallRoute({
    ...runner,
    need: {
      needId: need.needId,
      parentProjectId: need.parentProjectId,
      targetServerId: target,
      objective: need.objective,
      scoreReserve: need.scoreReserve,
      observedAtStateVersion: v.stateVersion,
      baseline,
    },
    action,
    currentStateVersion: v.stateVersion,
    currentCorpCredits: own.credits,
    currentCorpClicks: own.clicks,
    currentCorpAgendaPoints: own.agendaPoints,
    visibleCorpHand: own.gripOrHq,
    ...(server ? { currentServer: server } : {}),
    projectedInstallCredits: cost.value,
    projectedInstallClicks: clicks.value,
  });
  if (route.knowledge !== "known")
    return open(route.quoteFailure?.reason ?? route.unknownReason);
  const a = route.after;
  if (
    a.rezSearchIncomplete ||
    a.totalSelectedAgendaPointCost ||
    baseline.totalSelectedAgendaPointCost
  )
    return open("other_rez_cost");
  const gap = a.minimumAdditionalCreditsToSatisfy;
  const price = {
    install: route.installCredits,
    ...(a.minimumSatisfyingRezCost !== undefined
      ? { rez: a.minimumSatisfyingRezCost }
      : {}),
    ...(gap !== undefined ? { gap } : {}),
  };
  const reduction =
    access(baseline.protection.runnerAccessSuccessProbability) -
    access(a.protection.runnerAccessSuccessProbability);
  if (
    reduction <= 0 ||
    !route.preservesReserves ||
    !route.selectedRezCosts.some((s) => s.iceInstanceId === id)
  ) {
    if (gap && a.minimumSatisfyingRezCosts?.some((s) => s.iceInstanceId === id))
      return { status: "short", ...price };
    return { status: "no_improvement", ...price };
  }
  return {
    ...price,
    status: route.funded ? "met" : "progress",
    rez: a.totalSelectedRezCost,
    use: {
      agendaWindow: agendaWindow(branch, action, agenda),
      accessReduction: reduction,
      beforeCash: baseline.creditsAfterDefense,
      afterCash: a.creditsAfterDefense,
      installClicks: route.installClicks,
    },
  };
}

export function drawFundingReview(
  state: GameState,
  record?: (row: DrawComparison) => void,
) {
  return (
    input: AiDecisionInput,
    actionId: string,
    need: Need,
    population: ReadonlyMap<number, number> | undefined,
    agenda: string,
  ) => {
    const view = input.playerView;
    if (
      need.observedAtStateVersion !== view.stateVersion ||
      view.stateVersion !== state.stateVersion
    )
      throw Error("corp_draw:stale");
    if (view.own.clicks <= 1 + need.scoreReserve.hardClickReserve)
      return { status: "no_time" as const };
    if (!population || !view.own.stackOrRdCount)
      return { status: "unknown_inventory" as const };
    // A hosted payment can replace only part of the future bill. No gross
    // rez subtraction is safe until the post-payment balance is certified.
    if (restrictedRezSource(view)) return { status: "payment_source" as const };
    const samples = ordinaryDrawSamples(
      state,
      input,
      actionId,
      population,
      record ? "all" : "ice",
    );
    const cases = samples
      .filter((s) => s.isIce)
      .map((sample) => ({
        copies: sample.copies,
        ...inspect(sample, need, agenda),
      }));
    // Only the private recorder receives the comparisons. The evaluator's
    // input, its projection budget and the ordinary funding cases stay intact.
    if (record) {
      record(
        compareDrawWindows(
          {
            input,
            agenda,
            target: need.targetServerId,
            maximum: need.objective.maximumRunnerAccessSuccessProbability,
          },
          createCorpTurnForecast(state, true),
          samples,
        ),
      );
    }
    return { status: "sampled" as const, cases };
  };
}

export type DrawFundingReview = ReturnType<typeof drawFundingReview>;
