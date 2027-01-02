import {
  reusableScoreFort,
  vacantLeasedFort,
  termBudget,
} from "../../corp-deck-playbook";
import { needsVacantScoreFort } from "../defense/financed-score-ice";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import { uniqueScoreProjects } from "./score-project-reduction";
import { corpScoreProtectionIsSatisfied } from "./score-protection-needs";
import {
  isFundedSameTurnInstall,
  readCorpScoreSites,
} from "./score-site-facts";
import { corpScoringProtectionAssessment } from "../defense/agenda-install-risk-projection";
import { corpLessExposedEmergencyAgendaDominates } from "./score-flood-exposure";
import { type AiDecisionInput } from "@netgrid/shared";
import { withCorpTerminalAgendaDefense } from "./score-terminal-defense";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { recentlyCompromisedCorpRemoteIds } from "../../plans/corp-opponent-campaign-continuity";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  trackScoreOrigins,
  type ScoreAlternative,
} from "./score-project-origins";
import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { type CorpCentralDefenseAllocation } from "../defense/corp-central-defense-allocation";
import { assessCorpOpeningRush } from "../../runtime/corp-opening-rush";
import {
  corpPreparedScoreProjectHasExecutableCurrentStep,
  corpPreparedScoreProjectHasImmediateFundingSupport,
} from "../defense/corp-score-protection-routes";
import { type CorpScorelineFeasibility } from "../../runtime/corp-scoreline-feasibility";
import { visibleCardIsAgenda } from "../../runtime/visible-action-facts";
import { visibleHqAgendas } from "../../runtime/visible-agenda-facts";
import { corpExactCurrentBasicLiquidCreditCandidate } from "../economy/economy-domain-signals";
import { corpCounterBankScoreProjects } from "./corp-counter-bank-score-plan";
import { withCorpCounterBankReplacementPreparation } from "./score-counter-bank-replacement";
import { admitCorpScoreWithCounterCashout } from "./score-distributed-counter-cashout";
import {
  corpAssetPreservingSameTurnScoreRoutes,
  withCorpCampaignSlotRelease,
} from "./score-asset-preservation";
import { corpConditionalScoreCreditFunding } from "./score-conditional-credit-funding";
import { withCorpFirstAdvanceRezFunding } from "./score-first-advance-timing";
import { withCorpDeferredAdvanceBudget } from "./score-deferred-advance-window";
import {
  type SafekeepingObserver,
  withCorpAgendaSafekeeping,
  corpSafekeepingProjectsWithoutAdvance,
} from "./agenda-safekeeping";
import {
  corpShorterTerminalScoreRouteDominates,
  corpWinningScoreSiblingDominates,
} from "./score-terminal-route-dominance";
import {
  corpResidentScoreDefenseBinding,
  corpResidentScoreProjectIdentities,
  selectedInstallDevelopment,
} from "./corp-score-defense-continuity";
import {
  corpKnownDeferredLastClickScoreProject,
  corpNextTurnScoreContinuationProjects,
  corpAgendaRecyclesHqAgendasIntoRd,
  corpPreferredDeckoutAgendaRecycleRouteAvailable,
  corpRemoteCreationUnlockScoreProjects,
  sameTurnScoreConversionProjects,
  scoreProjectForCandidate,
} from "./score-project-signals";
import {
  developmentAfterInstall,
  secondTurnInstallReserve,
  type CorpAgendaWindowObserver,
} from "./score-agenda-window-comparison";

// Private portfolio comparison only. Return bindings, never fabricated
// offers. Discovery still has to recheck all other score constraints.
export function contestedScoreCandidates(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  earlier: boolean | "development" = false,
) {
  const { own, stateVersion } = input.playerView;
  if (
    (own.clicks !== 1 &&
      !(earlier && (own.clicks === 2 || own.clicks === 3))) ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue
  )
    return [];
  return projects.flatMap((project) => {
    if (
      earlier === "development" &&
      own.clicks === 1 &&
      project.phase === "advance_agenda" &&
      !project.feasible &&
      !project.sameTurnCloseout &&
      project.routeAssessment === "corp_score_protection_required" &&
      project.protectionNeed?.observedAtStateVersion === stateVersion &&
      project.actionIds?.length === 1
    ) {
      const actionId = project.actionIds[0]!;
      const action = input.legalActions.find((a) => a.actionId === actionId);
      if (
        action?.type === "advance_card" &&
        action.source === project.agendaInstanceId
      )
        return [{ actionId, projectId: project.projectId }];
    }
    const comparison = project.agendaWindowComparison;
    if (
      project.phase !== "install_agenda" ||
      project.feasible ||
      (project.routeAssessment !== "corp_last_click_score_install_deferred" &&
        project.routeAssessment !== "corp_score_protection_required") ||
      comparison?.stateVersion !== stateVersion ||
      project.actionIds?.length !== 1 ||
      project.actionIds[0] !== comparison.actionId
    )
      return [];
    if (
      earlier === "development" &&
      (own.clicks > 1 || comparison.knowledge === "unknown")
    ) {
      if (
        comparison.knowledge !== "unknown" ||
        comparison.reason !== "native_score_continuation_not_bounded"
      )
        return [];
      const move = input.legalActions.find(
        (a) => a.actionId === comparison.actionId,
      );
      if (
        !move ||
        (!developmentAfterInstall(input, move) &&
          secondTurnInstallReserve(input, move) === undefined)
      )
        return [];
    } else if (
      comparison.knowledge !== "known" ||
      comparison.disposition !== "increases_access_exposure"
    )
      return [];
    return [{ actionId: comparison.actionId, projectId: project.projectId }];
  });
}

export function discoverCorpDirectScoreProjects({
  input,
  candidates,
  previous,
  scorelineFeasibility,
  centralDefenseAllocation,
  agendaWindows,
  contestedAction,
  developAgenda,
}: {
  input: AiDecisionInput;
  agendaWindows?: CorpAgendaWindowObserver;
  contestedAction?: string;
  developAgenda?: boolean;
  candidates: readonly ActionSemanticCandidate[];
  previous: ResidentPlanPortfolio | undefined;
  scorelineFeasibility: CorpScorelineFeasibility | undefined;
  centralDefenseAllocation: CorpCentralDefenseAllocation;
}): {
  directScoreProjects: CorpScoreProjectSignal[];
  nextTurnScoreContinuationProjects: CorpScoreProjectSignal[];
  recentlyCompromisedRemoteIds: Set<string>;
  residentScoreDefenseBinding: ReturnType<
    typeof corpResidentScoreDefenseBinding
  >;
  residentScoreAgendaInstanceId: string | undefined;
  residentProjectIdentities: ReadonlyMap<string, string>;
} {
  const residentScoreDefenseBinding = corpResidentScoreDefenseBinding(
    previous,
    input,
    visibleCardIsAgenda,
  );
  const residentScoreAgendaInstanceId =
    residentScoreDefenseBinding?.agendaInstanceId;
  const residentProjectIdentities = corpResidentScoreProjectIdentities(
    previous,
    input,
  );
  const recentlyCompromisedRemoteIds = new Set(
    recentlyCompromisedCorpRemoteIds(input, previous?.stateVersion),
  );
  const preferredDeckoutAgendaRecycleRouteAvailable =
    corpPreferredDeckoutAgendaRecycleRouteAvailable(input, candidates);
  const nextTurnScoreContinuationProjects =
    corpNextTurnScoreContinuationProjects(
      input,
      candidates,
      residentScoreDefenseBinding,
      residentProjectIdentities,
    );
  const preparedScoreContinuationAvailable =
    nextTurnScoreContinuationProjects.some((project) => {
      // An installed agenda that can finish now also dominates opening an
      // unfunded emergency project, even below the winning point threshold.
      // The producer has already quoted every advance and funding click.
      if (project.sameTurnCloseout) return true;
      const reserve = project.continuationReserve;
      if (!project.terminalScore || !reserve) return false;
      const gap = Math.max(
        0,
        reserve.requiredCreditsBeforeNextCorpTurn -
          input.playerView.own.credits,
      );
      return (
        gap === 0 ||
        (gap <= input.playerView.own.clicks &&
          candidates.some((candidate) =>
            corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
          ))
      );
    });
  // Direct projects form the first block in discovery order. An install
  // comparison belongs to the project returned by this candidate alone.
  const development = developAgenda
    ? { selected: selectedInstallDevelopment(input, previous) }
    : undefined;
  const directScoreProjects: CorpScoreProjectSignal[] = [];
  for (const candidate of candidates) {
    const projects = scoreProjectForCandidate(
      input,
      candidate,
      scorelineFeasibility,
      centralDefenseAllocation,
      preferredDeckoutAgendaRecycleRouteAvailable,
      preparedScoreContinuationAvailable,
      residentScoreDefenseBinding,
      recentlyCompromisedRemoteIds,
      residentProjectIdentities,
      agendaWindows
        ? { ...agendaWindows, origins: [directScoreProjects.length] }
        : undefined,
      contestedAction,
      development,
    );
    directScoreProjects.push(...projects);
  }
  return {
    directScoreProjects,
    nextTurnScoreContinuationProjects,
    recentlyCompromisedRemoteIds,
    residentScoreDefenseBinding,
    residentScoreAgendaInstanceId,
    residentProjectIdentities,
  };
}

export function reconcileCorpScoreProjects({
  newScoreFortFor,
  agendaWindows,
  observeAlternatives,
  input,
  candidates,
  proposedAmbushes,
  directScoreProjects,
  nextTurnScoreContinuationProjects,
  recentlyCompromisedRemoteIds,
  residentScoreDefenseBinding,
  residentScoreAgendaInstanceId,
  residentProjectIdentities,
  centralDefenseAllocation,
  previous,
}: {
  input: AiDecisionInput;
  candidates: readonly ActionSemanticCandidate[];
  proposedAmbushes: CorpPlanDomain["ambushes"];
  directScoreProjects: CorpScoreProjectSignal[];
  nextTurnScoreContinuationProjects: CorpScoreProjectSignal[];
  recentlyCompromisedRemoteIds: ReadonlySet<string>;
  residentScoreDefenseBinding: ReturnType<
    typeof corpResidentScoreDefenseBinding
  >;
  residentScoreAgendaInstanceId: string | undefined;
  residentProjectIdentities: ReadonlyMap<string, string>;
  centralDefenseAllocation: CorpCentralDefenseAllocation;
  previous: ResidentPlanPortfolio | undefined;
  newScoreFortFor?: string;
  agendaWindows?: SafekeepingObserver;
  observeAlternatives?: (alternatives: readonly ScoreAlternative[]) => void;
}): {
  requiredScoreCreditFloor: number;
  scoreProjects: CorpScoreProjectSignal[];
  deferredInstallSites: CorpScoreProjectSignal[];
  deferredLastClickScoreProject: ReturnType<
    typeof corpKnownDeferredLastClickScoreProject
  >;
  exactLastClickLiquidityHeadAvailable: boolean;
  ownAgendas: number;
} {
  const counterBankScoreProjects = corpCounterBankScoreProjects(
    input,
    candidates,
    proposedAmbushes,
  );
  const remoteCreationUnlockScoreProjects = candidates.flatMap((candidate) =>
    corpRemoteCreationUnlockScoreProjects(input, candidate),
  );
  const currentInstalledScore = nextTurnScoreContinuationProjects.find(
    (project) => project.sameTurnCloseout,
  );
  const hqAgendas = visibleHqAgendas(input);
  const ownAgendas = hqAgendas.length;
  // Finish an already certified recycling route before spending its progress
  // clicks on another nonwinning emergency agenda. A terminal sibling keeps
  // its own admission; stale, incomplete and unfundable quotes confer no claim.
  const preparedRecycleScore =
    input.playerView.own.stackOrRdCount <= 6 && ownAgendas >= 2
      ? nextTurnScoreContinuationProjects.find((project) => {
          if (
            !project.feasible ||
            !project.agendaDefinitionId ||
            !corpAgendaRecyclesHqAgendasIntoRd(project.agendaDefinitionId) ||
            !project.continuationReserve
          )
            return false;
          const gap = Math.max(
            0,
            project.continuationReserve.requiredCreditsBeforeNextCorpTurn -
              input.playerView.own.credits,
          );
          return (
            gap === 0 ||
            (gap <= input.playerView.own.clicks &&
              candidates.some((candidate) =>
                corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
              ))
          );
        })
      : undefined;
  const discoveredScoreProjects = [
    ...directScoreProjects,
    ...counterBankScoreProjects,
    ...remoteCreationUnlockScoreProjects,
    ...nextTurnScoreContinuationProjects,
    ...sameTurnScoreConversionProjects(
      input,
      candidates,
      directScoreProjects,
      residentScoreDefenseBinding,
      residentProjectIdentities,
    ),
  ];
  const assetPreservation = corpAssetPreservingSameTurnScoreRoutes(
    input,
    candidates,
    discoveredScoreProjects,
  );
  const proposedScoreProjects = discoveredScoreProjects
    .filter(
      (project) =>
        !assetPreservation.dominatedProjectIds.has(project.projectId),
    )
    .map((project) => {
      const funded = corpConditionalScoreCreditFunding(
        input,
        candidates,
        project,
      );
      if (
        (currentInstalledScore ||
          (preparedRecycleScore &&
            !funded.terminalScore &&
            funded.routeAssessment !==
              "corp_forced_agenda_discard_score_attempt")) &&
        funded.phase === "install_agenda" &&
        !funded.sameTurnCloseout
      ) {
        return {
          ...funded,
          feasible: false,
          routeAssessment:
            "corp_resident_score_parent_dominates_sibling_route" as const,
          evidenceCode: `corp_resident_score_parent_dominates_sibling_route:${(currentInstalledScore ?? preparedRecycleScore)!.agendaInstanceId}:${(currentInstalledScore ?? preparedRecycleScore)!.serverId}`,
        };
      }
      return funded;
    });
  const sites = readCorpScoreSites(
    input,
    proposedScoreProjects,
    recentlyCompromisedRemoteIds,
    new Set(hqAgendas.map((card) => card.instanceId)),
  );
  // A resident project can keep its ID when its target changes. Only the
  // exact proposal with a current step or funded preparation can displace
  // another site. Friction alone does not establish such a continuation.
  const actionableSites = new Set(
    proposedScoreProjects.filter(
      (project) =>
        project.phase === "install_agenda" &&
        project.serverId !== undefined &&
        project.agendaInstanceId !== undefined &&
        (project.serverId === "new_remote" || !sites.needsRequote.has(project)) &&
        sites.preparedAgendas.has(project.agendaInstanceId) &&
        (corpPreparedScoreProjectHasExecutableCurrentStep(
          input,
          candidates,
          project,
          centralDefenseAllocation,
          project.serverId !== "new_remote" ||
            !sites.agendasWithReusableIce.has(project.agendaInstanceId),
        ) ||
          corpPreparedScoreProjectHasImmediateFundingSupport(
            input,
            candidates,
            project,
          )),
    ),
  );
  const agendaInstancesWithActionablePreparedRemote = new Set(
    sites.preparedInstalls
      .filter((project) => actionableSites.has(project))
      .map((project) => project.agendaInstanceId!),
  );
  const preparedSameTurnInstalls = sites.preparedInstalls.filter(
    isFundedSameTurnInstall,
  );
  const hasBetterWindow = proposedScoreProjects.some(
    (p) =>
      p.feasible &&
      p.routeAssessment !== "corp_uncontested_decoy_bluff" &&
      (p.sameTurnCloseout ||
        (p.phase === "install_agenda" && !sites.needsRequote.has(p))),
  );
  // A separate Maestro frame can ask for the same uninstalled agenda
  // behind fresh ICE. Replace only this card's ordinary site preference.
  // All deadlines, costs, other projects and actual placements still apply.
  const deferredInstallSites: CorpScoreProjectSignal[] = [];
  const siteProjects = proposedScoreProjects.filter((project) => {
    if (
      newScoreFortFor &&
      residentScoreDefenseBinding?.agendaInstanceId !== newScoreFortFor &&
      project.agendaInstanceId === newScoreFortFor &&
      project.phase === "install_agenda"
    )
      return (
        project.serverId === "new_remote" &&
        project.routeAssessment === "corp_score_protection_required"
      );
    // A verified closeout needs its own post-score defense bill even
    // when a prepared fort could accept the same agenda.
    const retainCloseout =
      input.profileId === "corp-maestro-v0.1-hard" &&
      project.sameTurnCloseout &&
      project.sameTurnConversionProof === "engine_quoted_path";
    const selected =
      (project.routeAssessment !== "corp_uncontested_decoy_bluff" ||
        !hasBetterWindow) &&
      !(
        project.phase === "install_agenda" &&
        project.routeAssessment !== "corp_uncontested_decoy_bluff" &&
        project.serverId === "new_remote" &&
        !assetPreservation.preservingProjectIds.has(project.projectId) &&
        project.agendaInstanceId !== undefined &&
        !retainCloseout &&
        (!isFundedSameTurnInstall(project) ||
          preparedSameTurnInstalls.some(
            (other) =>
              other.agendaInstanceId === project.agendaInstanceId &&
              other.agendaPoints >= project.agendaPoints,
          )) &&
        (residentScoreDefenseBinding?.agendaInstanceId ===
          project.agendaInstanceId ||
          (sites.preparedAgendas.has(project.agendaInstanceId) &&
            (agendaInstancesWithActionablePreparedRemote.has(
              project.agendaInstanceId,
            ) ||
              !actionableSites.has(project))))
      ) &&
      !(
        project.phase === "convert_agenda" &&
        project.serverId === "new_remote" &&
        !retainCloseout &&
        !assetPreservation.preservingProjectIds.has(project.projectId) &&
        project.agendaInstanceId !== undefined &&
        sites.preparedConversions.has(project.agendaInstanceId)
      );
    // A prepared site settles the preferred project, not the facts for
    // an independent install. Keep a resident defense assignment binding.
    if (
      !selected &&
      input.profileId === "corp-maestro-v0.1-hard" &&
      project.phase === "install_agenda" &&
      project.serverId === "new_remote" &&
      project.agendaInstanceId !==
        residentScoreDefenseBinding?.agendaInstanceId &&
      project.routeAssessment !== "corp_uncontested_decoy_bluff"
    )
      deferredInstallSites.push(project);
    return selected;
  });
  const origins = observeAlternatives
    ? trackScoreOrigins(
        discoveredScoreProjects,
        assetPreservation.dominatedProjectIds,
        proposedScoreProjects,
      )
    : undefined;
  const concreteScoreProjectsBeforeOpeningRush = uniqueScoreProjects(
    siteProjects,
    origins?.merge,
  );
  const concreteScoreProjects = concreteScoreProjectsBeforeOpeningRush.map(
    (project) => {
      if (
        project.routeAssessment ===
        "corp_recently_compromised_score_remote_requires_reprotection"
      ) {
        return project;
      }
      const actionId =
        project.actionIds?.length === 1 ? project.actionIds[0] : undefined;
      const openingRush = assessCorpOpeningRush({
        input,
        project,
        candidate: actionId
          ? candidates.find((candidate) => candidate.actionId === actionId)
          : undefined,
        centralDefenseAllocation,
      });
      if (!openingRush) return project;
      if (openingRush.status === "qualified") {
        return {
          ...project,
          openingRush,
          feasible: project.feasible,
          routeAssessment: "corp_opening_rush_engine_randomized" as const,
          evidenceCode: `corp_opening_rush_engine_randomized:${openingRush.quote.opportunityKey}`,
        };
      }
      return {
        ...project,
        openingRush,
      };
    },
  );
  const terminalComparedScoreProjects = concreteScoreProjects.map((project) => {
    const winning = concreteScoreProjects.find((alternative) =>
      corpWinningScoreSiblingDominates(input, candidates, alternative, project),
    );
    if (winning)
      return {
        ...project,
        feasible: false,
        routeAssessment: "corp_winning_score_sibling_dominates" as const,
        evidenceCode: `corp_winning_score_sibling_dominates:${winning.projectId}`,
      };
    const lessExposed = concreteScoreProjects.find((alternative) =>
      corpLessExposedEmergencyAgendaDominates(input, alternative, project),
    );
    if (lessExposed)
      return {
        ...project,
        feasible: false,
        routeAssessment:
          "corp_forced_agenda_lower_exposure_sibling_dominates" as const,
        evidenceCode:
          "corp_forced_agenda_lower_exposure_sibling_dominates:" +
          lessExposed.projectId,
      };
    const shorter = concreteScoreProjects.find((alternative) =>
      corpShorterTerminalScoreRouteDominates(
        input,
        candidates,
        alternative,
        project,
      ),
    );
    return shorter
      ? {
          ...project,
          feasible: false,
          routeAssessment:
            "corp_shorter_terminal_score_route_dominates" as const,
          evidenceCode: `corp_shorter_terminal_score_route_dominates:${shorter.projectId}`,
        }
      : project;
  });
  // A preparation for a sibling site also loses the deadline when the
  // protected installation and every remaining advance consume all clicks
  // through next turn. Revalidate on this board, including after a run.
  const fundedExpiringInstalls = terminalComparedScoreProjects.filter(
    (project) => {
      if (
        !project.feasible ||
        project.phase !== "install_agenda" ||
        !project.agendaInstanceId ||
        !project.serverId ||
        project.serverId === "new_remote" ||
        project.actionIds?.length !== 1
      )
        return false;
      const [actionId] = project.actionIds;
      const head = candidates.find(
        (candidate) => candidate.actionId === actionId,
      );
      if (!head || head.sourceCardInstanceId !== project.agendaInstanceId)
        return false;
      const install = input.legalActions.find(
        (action) =>
          action.actionId === actionId &&
          action.source === project.agendaInstanceId &&
          action.payload?.serverId === project.serverId,
      );
      const timing =
        install && readCorpAgendaInstallScoreHorizon(input, install);
      if (!timing) return false;
      const protection = corpScoringProtectionAssessment(
        project.protectionNeed,
      );
      if (protection?.knowledge !== "known") return false;
      const now = input.playerView.own.clicks;
      if (
        now !== 1 &&
        (head.costProfile.costKnownStatus !== "known" ||
          typeof head.costProfile.clickCost !== "number" ||
          head.costProfile.clickCost + timing.maximumCurrentTurnAdvances !==
            now ||
          timing.maximumCurrentTurnAdvances +
            timing.nextCorpTurnFlexibleClicks !==
            timing.advancementRequirement ||
          project.conversion?.remainingAdvancementClicks !==
            timing.advancementRequirement ||
          protection.creditsAfterDefense <
            project.conversion.remainingScoreCredits)
      )
        return false;
      return (
        corpScoreProtectionIsSatisfied(input, project) &&
        protection.preservesScoreCreditReserve &&
        protection.preservesHardClickReserve &&
        protection.totalSelectedAgendaPointCost === 0 &&
        protection.protection.runnerAccessSuccessProbability.numerator === 0 &&
        (project.fundingGap ?? 0) === 0
      );
    },
  );
  const fundingReconciledScoreProjects = terminalComparedScoreProjects.map(
    (project) => {
      const ready =
        project.phase === "install_agenda" &&
        !project.sameTurnCloseout &&
        !project.feasible &&
        project.protectionNeed?.baseline.knowledge === "known" &&
        !corpScoreProtectionIsSatisfied(input, project) &&
        fundedExpiringInstalls.find(
          (ready) =>
            ready.agendaInstanceId === project.agendaInstanceId &&
            ready.agendaPoints === project.agendaPoints &&
            ready.serverId !== project.serverId,
        );
      return ready
        ? {
            ...project,
            feasible: false,
            routeAssessment:
              "corp_ready_score_sibling_dominates_preparation" as const,
            evidenceCode: `corp_ready_score_sibling_dominates_preparation:${ready.projectId}`,
          }
        : project;
    },
  );
  const residentPreparedScoreProject =
    residentScoreAgendaInstanceId === undefined
      ? undefined
      : fundingReconciledScoreProjects.find(
          (project) =>
            project.agendaInstanceId === residentScoreAgendaInstanceId &&
            project.serverId === residentScoreDefenseBinding?.serverId &&
            project.phase === "install_agenda" &&
            project.serverId !== undefined &&
            project.serverId !== "new_remote" &&
            project.feasible,
        );
  const continuityBoundScoreProjects = residentPreparedScoreProject
    ? fundingReconciledScoreProjects.map((project) => {
        if (project.phase !== "install_agenda") return project;
        const competingTargetForResidentAgenda =
          project.agendaInstanceId === residentScoreAgendaInstanceId &&
          project.serverId !== residentPreparedScoreProject.serverId;
        const competingAgendaForResidentTarget =
          project.serverId === residentPreparedScoreProject.serverId &&
          project.agendaInstanceId !== residentScoreAgendaInstanceId;
        return competingTargetForResidentAgenda ||
          competingAgendaForResidentTarget
          ? {
              ...project,
              feasible: false,
              routeAssessment:
                "corp_resident_score_parent_dominates_sibling_route" as const,
              evidenceCode: `corp_resident_score_parent_dominates_sibling_route:${residentScoreAgendaInstanceId}:${residentPreparedScoreProject.serverId}`,
            }
          : project;
      })
    : fundingReconciledScoreProjects;
  // Missing HQ agendas are not an actionable scoring window. Optional draws
  // need an independently justified development or defense purpose; the
  // mandatory draw will expose fresh scoring material at its normal cadence.
  const assessedProjects = continuityBoundScoreProjects
    .map((project) =>
      withCorpTerminalAgendaDefense(
        input,
        project,
        continuityBoundScoreProjects,
      ),
    )
    .map((project) =>
      admitCorpScoreWithCounterCashout(
        input,
        candidates,
        project,
        counterBankScoreProjects,
        proposedAmbushes,
      ),
    )
    .map((project) =>
      withCorpCounterBankReplacementPreparation(input, candidates, project),
    )
    .map((project) => withCorpCampaignSlotRelease(input, candidates, project))
    .map((project) =>
      withCorpFirstAdvanceRezFunding(
        input,
        candidates,
        withCorpDeferredAdvanceBudget(
          input,
          project,
          previous,
          centralDefenseAllocation,
        ),
        centralDefenseAllocation,
      ),
    )
    .map((project, index) =>
      withCorpAgendaSafekeeping(
        input,
        project,
        candidates,
        previous,
        agendaWindows && origins
          ? {
              ...agendaWindows,
              origins: origins.sources(
                concreteScoreProjectsBeforeOpeningRush[index]!,
              ),
            }
          : undefined,
      ),
    );
  // A tax-only concession cannot claim emergency priority against an
  // equally valuable immediate score that actually closes an entrance.
  // Keep the offer and the full cost evidence for ordinary comparison.
  const protectedPoints = assessedProjects.reduce(
    (best, p) =>
      p.feasible &&
      p.sameTurnCloseout &&
      p.scoreShuffle?.reducesTerminalTargets &&
      p.scoreShuffle.covered
        ? Math.max(best, p.agendaPoints)
        : best,
    0,
  );
  const preparedProjects = assessedProjects.map((p) =>
    p.taxTrade && protectedPoints >= p.agendaPoints
      ? { ...p, taxTrade: { ...p.taxTrade, coveredAlternative: true as const } }
      : p,
  );
  const scoreProjects = preparedProjects.filter((project) => {
    const server = project.counterBank?.serverId;
    if (
      project.phase !== "install_counter_bank" ||
      !server ||
      !(ownAgendas
        ? vacantLeasedFort(input, server)
        : reusableScoreFort(input, server))
    )
      return true;
    // Keep a secure bank slot vacant while the lease is covered and we
    // lack a consumer. Prefer a protected direct install at the same fort
    // even when we still need income. Never suppress an existing handoff.
    if (
      !ownAgendas &&
      (termBudget(input, input.playerView.own.credits).covered ||
        needsVacantScoreFort(input, centralDefenseAllocation))
    )
      return false;
    return !preparedProjects.some(
      (p) =>
        p.phase === "install_agenda" &&
        p.serverId === server &&
        p.feasible &&
        !p.fundingGap &&
        corpScoreProtectionIsSatisfied(input, p),
    );
  });
  if (origins && observeAlternatives)
    observeAlternatives(
      origins.finish(
        siteProjects,
        concreteScoreProjectsBeforeOpeningRush,
        preparedProjects,
        scoreProjects,
      ),
    );
  scoreProjects.push(
    ...corpSafekeepingProjectsWithoutAdvance(
      input,
      scoreProjects,
      candidates,
      previous,
    ),
  );
  const deferredLastClickScoreProject =
    corpKnownDeferredLastClickScoreProject(scoreProjects);
  const exactLastClickLiquidityHeadAvailable =
    input.playerView.own.clicks === 1 &&
    candidates.some((candidate) =>
      corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
    );
  const requiredScoreCreditFloor = Math.max(
    0,
    ...scoreProjects.map(
      (project) =>
        project.continuationReserve?.requiredCreditsBeforeNextCorpTurn ?? 0,
    ),
  );
  return {
    requiredScoreCreditFloor,
    scoreProjects,
    deferredInstallSites,
    deferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    ownAgendas,
  };
}
