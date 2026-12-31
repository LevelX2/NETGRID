import { corpRemoteHasEngineQuotedReusableScoreFriction } from "../../corp/score/corp-score-defense-continuity";
import { isRemoteServerId } from "@netgrid/shared";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { type AiDecisionInput } from "@netgrid/shared";
import { corpScorelineFeasibilityForDecisionInput } from "../corp-scoreline-feasibility";

export function corpReservedScoreServerIds(
  input: AiDecisionInput,
  scoreProjects: readonly CorpScoreProjectSignal[],
  protectedSupportSite?: string,
): ReadonlySet<string> {
  if (input.side !== "corp") return new Set();
  const scoreline = corpScorelineFeasibilityForDecisionInput(input);
  const maestro = input.profileId === "corp-maestro-v0.1-hard";
  const claims = scoreProjects.flatMap((project) => {
    if (
      !project.feasible &&
      !project.sameTurnCloseout &&
      (scoreline?.feasible === false ||
        scoreline?.deadline === "current_turn_only")
    )
      return [];
    const server = input.playerView.servers.find(
      (candidate) => candidate.id === project.serverId,
    );
    const exactLastClickContinuation =
      project.routeAssessment === "corp_last_click_score_install_deferred";
    const protection = project.protectionNeed?.agendaInstallProtection;
    const funding = project.fundingMilestone;
    // Oldboy can let passive ICE support use a stalled site without a
    // funding commitment. Other installations still respect the score plan.
    const stalledSupportSite =
      protectedSupportSite !== undefined &&
      project.serverId === protectedSupportSite &&
      project.routeAssessment === "corp_score_protection_required" &&
      !funding &&
      !project.conversion?.residentParent;
    if (
      (maestro || stalledSupportSite) &&
      !project.feasible &&
      !project.sameTurnCloseout &&
      (exactLastClickContinuation ||
        project.routeAssessment === "corp_score_protection_required" ||
        project.routeAssessment === "corp_score_protection_funding_gap") &&
      !project.continuationReserve &&
      !project.setupNeed &&
      !(
        funding &&
        funding.remainingGap > 0 &&
        funding.deadline !== "multi_turn"
      ) &&
      !(
        protection?.observedAtStateVersion === input.playerView.stateVersion &&
        project.actionIds?.includes(protection.actionId) &&
        protection.assessment.knowledge === "known" &&
        !protection.assessment.rezSearchIncomplete &&
        protection.assessment.fundedProtection
      )
    )
      return [];
    const preparedScoreServer = (server?.ice.length ?? 0) > 0;
    return server !== undefined &&
      project.agendaInstanceId !== undefined &&
      project.phase === "install_agenda" &&
      isRemoteServerId(project.serverId) === true &&
      (exactLastClickContinuation || preparedScoreServer)
      ? [{ project, site: server.id }]
      : [];
  });
  const sites = new Set(claims.map((c) => c.site));
  if (!maestro || sites.size <= 1) return sites;
  // A list of alternative installations is not a set of simultaneous
  // commitments. Preserve actual commitments. For an unassigned project
  // hold only the strongest current option until a route is chosen.
  const committed = claims.filter(
    ({ project: p }) =>
      p.conversion?.residentParent ||
      p.continuationReserve ||
      p.sameTurnCloseout,
  );
  if (committed.length) return new Set(committed.map((c) => c.site));
  const options = claims.map(({ project: p, site }) => {
    const need = p.protectionNeed;
    const q = need?.agendaInstallProtection?.assessment ?? need?.baseline;
    const known =
      q?.knowledge === "known" &&
      !q.rezSearchIncomplete &&
      need?.observedAtStateVersion === input.playerView.stateVersion;
    return {
      site,
      ready: Number(p.feasible),
      funded: Number(known && q.fundedProtection),
      payable: Number(
        corpRemoteHasEngineQuotedReusableScoreFriction(
          input,
          site,
          input.playerView.own.credits,
        ),
      ),
      quote: known ? q : undefined,
    };
  });
  options.sort(
    (a, b) =>
      b.ready - a.ready ||
      b.funded - a.funded ||
      b.payable - a.payable ||
      Number(!!b.quote) - Number(!!a.quote) ||
      (a.quote && b.quote
        ? a.quote.protection.runnerCreditsRemainingOnBestAccessPath -
            b.quote.protection.runnerCreditsRemainingOnBestAccessPath ||
          a.quote.totalSelectedRezCost - b.quote.totalSelectedRezCost
        : 0) ||
      (a.site < b.site ? -1 : a.site > b.site ? 1 : 0),
  );
  return new Set([options[0]!.site]);
}

/** A known score blocker must outlast the immediately profitable occupation of the slot. */
export function scoreInstallWaitsBeyondCampaignPayouts(
  project: CorpScoreProjectSignal,
  stateVersion: number,
  currentPayoutCredits: number,
  stagedProtectionOutOfReach: boolean,
): boolean {
  const need = project.protectionNeed;
  if (
    project.phase !== "install_agenda" ||
    project.feasible ||
    project.sameTurnCloseout ||
    project.deadlinePressure ||
    project.continuationReserve ||
    project.setupNeed ||
    (project.fundingMilestone &&
      project.fundingMilestone.deadline !== "multi_turn") ||
    !need ||
    need.parentProjectId !== project.projectId ||
    need.targetServerId !== project.serverId ||
    need.observedAtStateVersion !== stateVersion ||
    need.baseline.knowledge !== "known" ||
    need.baseline.protection.protectsScore
  )
    return false;
  if (project.routeAssessment === "corp_score_protection_funding_gap") {
    const gap = project.fundingMilestone?.remainingGap ?? project.fundingGap;
    return gap !== undefined && gap > currentPayoutCredits;
  }
  return (
    project.routeAssessment === "corp_score_protection_required" &&
    stagedProtectionOutOfReach
  );
}

/** Require the actual Engine trash and the current empty agenda/asset slot. */
export function corpCampaignSlotJustCleared(
  input: AiDecisionInput,
  serverId: string,
): boolean {
  const root = input.playerView.servers.find(
    (server) => server.id === serverId,
  )?.root;
  return (
    input.side === "corp" &&
    root !== undefined &&
    root.every((card) => card.known && card.type === "upgrade") &&
    [...input.playerView.publicEvents, ...input.eventTail].some(
      (event) =>
        event.stateVersionAfter === input.playerView.stateVersion &&
        event.type === "activated_card_ability" &&
        event.publicPayload.actor === "corp" &&
        event.publicPayload.serverId === serverId &&
        event.publicPayload.resolvedEffects?.some(
          (effect) => effect.kind === "trash_source_when_empty",
        ),
    )
  );
}

/** A possible follow-up alone does not commit its site against another proposal. */
export function corpScoreProjectNeedsSlot(
  project: CorpScoreProjectSignal,
): boolean {
  return (
    project.feasible ||
    project.sameTurnCloseout === true ||
    project.deadlinePressure === true
  );
}

export function corpScoreProjectReservesSlotAfterCampaign(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): boolean {
  return (
    corpScoreProjectNeedsSlot(project) ||
    !project.serverId ||
    !corpCampaignSlotJustCleared(input, project.serverId)
  );
}

export type CorpScoreAccelerationSetupBinding = Readonly<{
  parent: CorpScoreProjectSignal;
  setupNeed: NonNullable<CorpScoreProjectSignal["setupNeed"]>;
}>;
