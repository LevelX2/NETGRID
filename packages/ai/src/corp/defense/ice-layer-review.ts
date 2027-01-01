import type { CorpIceStagingReview } from "../../plans/corp-defense-contracts";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import type { InstallationReview } from "../../plans/corp-installation-review";
import { corpQualitativeIceStagingSignal } from "./corp-defense-domain-signals";
import {
  readCorpIceInstallFacts,
  currentCorpIceStagingQuote,
} from "./ice-install-facts";
import {
  CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  corpLayeredIceStagingParent,
  corpDefenseSignalOwnsAction,
} from "./defense-discovery-support";
import { assessCorpSpendAgainstScoreFundingMilestones } from "../score/corp-score-funding";

// Reopen one requested investment, never a free choice among the LegalActions.
// A staged layer does not assert that a run is stopped or that it must be rezzed.
export function reviewIceLayer(
  context: PlanSchedulerContext,
  review: InstallationReview,
  opening = false,
) {
  if (review.provider !== "defense") return;
  const { input } = context,
    d = context.domain as CorpPlanDomain;
  const action = input.legalActions.find((a) => a.actionId === review.action)!;
  const site = action.payload?.serverId;
  if (
    typeof site !== "string" ||
    action.payload?.placement !== "ice" ||
    site === "new_remote" ||
    d.defenseNeeds.some((s) => corpDefenseSignalOwnsAction(s, review.action))
  )
    return;
  const reject = (reason: string) => {
    review.reason = reason;
    return undefined;
  };
  const existing = input.playerView.servers.find((s) => s.id === site);
  if (
    !existing ||
    (!existing.ice.length && !(opening && (site === "hq" || site === "rd")))
  )
    return;
  const candidate = context.actionCandidates.find(
    (c) => c.actionId === review.action,
  )!;
  const allocation = d.centralDefenseAllocation;
  const central = site === "hq" || site === "rd";
  const parent = corpLayeredIceStagingParent(
    d.scoreProjects,
    d.remoteProjects,
    site,
    false,
    false,
  );
  if (!central && parent?.kind !== "remote")
    return reject("no_matching_remote_protection_need");
  if (
    central &&
    (allocation?.status !== "known" ||
      allocation.evidence[site].threat === "terminal")
  )
    return reject("central_allocation_not_discretionary");
  const rez = action.payload?.postInstallRezQuoteFinalCredits;
  const cost = candidate.costProfile.creditCost;
  if (
    cost === undefined ||
    typeof rez !== "number" ||
    !Number.isSafeInteger(rez) ||
    rez < 0 ||
    (input.playerView.own.installRezOnlyCredits ?? 0) > 0 ||
    cost + rez > input.playerView.own.credits
  )
    return reject("layer_funding_unconfirmed");
  if (
    !assessCorpSpendAgainstScoreFundingMilestones({
      currentCredits: input.playerView.own.credits,
      actionCreditCost: cost + rez,
      actionPriorityClass: "P5",
      scoreProjects: d.scoreProjects,
    }).preservesMilestone
  )
    return reject("layer_consumes_score_budget");
  let staging: CorpIceStagingReview | undefined;
  const signal = corpQualitativeIceStagingSignal(
    input,
    candidate,
    site,
    allocation,
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    parent,
    {
      ...(central ? { requestedLayer: review.action } : {}),
      observe: (result) => {
        staging = result;
      },
    },
  );
  if (!signal || signal.kind !== "generic" || signal.urgent)
    return reject("no_viable_staging_path");
  review.stage = "route";
  review.reason = "staging_not_admitted";
  return { layer: signal, ...(staging ? { staging } : {}) };
}

// A last-click layer for this exact exposed agenda competes with the
// agenda's own later advances. It cannot consume another goal's budget.
// Only the measured end of the turn can establish protection.
export function exposedAgendaLayer(
  context: PlanSchedulerContext,
  review: InstallationReview,
  agenda: string,
) {
  const { input } = context;
  const d = context.domain as CorpPlanDomain;
  const candidate = context.actionCandidates.find(
    (c) => c.actionId === review.action,
  );
  const action = input.legalActions.find((a) => a.actionId === review.action);
  const site = action?.payload?.serverId;
  if (
    !candidate ||
    input.profileId !== "corp-maestro-v0.1-hard" ||
    typeof site !== "string" ||
    input.playerView.own.clicks !== 1 ||
    !input.playerView.servers.some(
      (s) =>
        s.id === site &&
        s.ice.length &&
        s.root.some(
          (c) => c.instanceId === agenda && c.known && c.type === "agenda",
        ),
    )
  )
    return false;
  const price = currentCorpIceStagingQuote(input, candidate, site);
  if (
    !price ||
    price.mandatoryAgendaPoints ||
    price.totalCredits > input.playerView.own.credits ||
    input.playerView.own.installRezOnlyCredits ||
    input.playerView.own.corpEndTurnCreditObligation?.creditsDue
  )
    return false;
  return assessCorpSpendAgainstScoreFundingMilestones({
    // Only installation is mandatory. The attack ledger accounts for
    // activation once, in the branch in which the Runner actually runs.
    currentCredits: input.playerView.own.credits,
    actionCreditCost: price.installCredits,
    actionPriorityClass: "P5",
    scoreProjects: d.scoreProjects.filter(
      (p) =>
        p.feasible ||
        p.sameTurnCloseout ||
        p.fundingMilestone?.hardness === "hard",
    ),
  }).preservesMilestone;
}

// The reference offers one stop per exposed central in the first three
// Corp turns. The expanded portfolio keeps each independently funded route.
export function centralCover(context: PlanSchedulerContext, expand: boolean) {
  const { input } = context,
    v = input.playerView;
  const allocation = (context.domain as CorpPlanDomain)
    .centralDefenseAllocation;
  if (
    v.turnSerial === undefined ||
    (!expand && v.turnSerial > 4) ||
    allocation?.status !== "known"
  )
    return [];
  return (["hq", "rd"] as const).flatMap((site) => {
    const e = allocation.evidence[site];
    if (
      e.threat === "terminal" ||
      (!e.expectedAgendaLoss.numerator &&
        !e.isMultiaccess &&
        !e.recentSuccessfulAccessRunnerTurns)
    )
      return [];
    const candidates = input.legalActions.flatMap((a) => {
      if (
        a.type !== "install_card" ||
        a.payload?.placement !== "ice" ||
        a.payload.serverId !== site
      )
        return [];
      const source = v.own.gripOrHq.find((c) => c.instanceId === a.source);
      if (
        !readCorpIceInstallFacts(input, a, source, site).profile
          ?.hasImmediateStop
      )
        return [];
      const reviewed = reviewIceLayer(
        context,
        {
          action: a.actionId,
          provider: "defense",
          stage: "owner",
          reason: "central_cover",
        },
        true,
      );
      if (!reviewed) return [];
      const cost =
        context.actionCandidates.find((c) => c.actionId === a.actionId)!
          .costProfile.creditCost! +
        (a.payload.postInstallRezQuoteFinalCredits as number);
      return [
        { defenseId: reviewed.layer.defenseId, actionId: a.actionId, ...reviewed, cost },
      ];
    });
    candidates.sort((a, b) => a.cost - b.cost);
    return expand ? candidates : candidates.slice(0, 1);
  });
}

/** Maestro may ask this owner to evaluate a current legal placement even when
 * it has no recommended parent. This is a staged ICE, not a fictional need. */
export function independentIceLayer(
  context: PlanSchedulerContext,
  review: InstallationReview,
) {
  const { input } = context,
    d = context.domain as CorpPlanDomain;
  const action = input.legalActions.find((a) => a.actionId === review.action),
    candidate = context.actionCandidates.find(
      (c) => c.actionId === review.action,
    );
  const site = action?.payload?.serverId;
  if (
    review.provider !== "defense" ||
    !action ||
    !candidate ||
    typeof site !== "string" ||
    action.payload?.placement !== "ice"
  )
    return;
  const quote = currentCorpIceStagingQuote(input, candidate, site);
  if (!quote || quote.mandatoryAgendaPoints !== 0) {
    review.reason = "incomplete_or_additional_future_rez_cost";
    return;
  }
  const allocation = d.centralDefenseAllocation;
  if (
    (site === "hq" || site === "rd") &&
    allocation?.status === "known" &&
    allocation.evidence[site].threat === "terminal"
  ) {
    review.reason = "terminal_central_obligation";
    return;
  }
  if (
    !assessCorpSpendAgainstScoreFundingMilestones({
      currentCredits: input.playerView.own.credits,
      actionCreditCost: candidate.costProfile.creditCost,
      actionPriorityClass: "P6",
      scoreProjects: d.scoreProjects,
    }).preservesMilestone
  ) {
    review.reason = "layer_consumes_score_budget";
    return;
  }
  let staging: CorpIceStagingReview | undefined;
  const layer = corpQualitativeIceStagingSignal(
    input,
    candidate,
    site,
    allocation,
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    undefined,
    {
      independentComparison: true,
      observe: (r) => {
        staging = r;
      },
    },
  );
  if (!layer || layer.kind !== "generic" || layer.urgent) {
    review.reason =
      staging?.status === "declined"
        ? staging.reason
        : "no_viable_current_layer";
    return;
  }
  review.stage = "route";
  review.reason = "independent_exact_staged_layer";
  return {
    defenseId: layer.defenseId,
    actionId: action.actionId,
    layer,
    ...(staging ? { staging } : {}),
  };
}
