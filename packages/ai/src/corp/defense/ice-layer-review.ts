import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import type { InstallationReview } from "../../plans/corp-installation-review";
import { corpQualitativeIceStagingSignal } from "./corp-defense-domain-signals";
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
  if (!existing?.ice.length) return;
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
  const signal = corpQualitativeIceStagingSignal(
    input,
    candidate,
    site,
    allocation,
    CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
    parent,
    undefined,
    central ? review.action : undefined,
  );
  if (!signal || signal.kind !== "generic" || signal.urgent)
    return reject("no_viable_staging_path");
  review.stage = "route";
  review.reason = "staging_not_admitted";
  return signal;
}
