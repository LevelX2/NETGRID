import {
  reusableScoreFort,
  vacantLeasedFort,
  termBudget,
} from "../../corp-deck-playbook";
import { needsVacantScoreFort } from "../defense/financed-score-ice";
import { uniqueScoreProjects } from "./score-project-reduction";
import {
  corpScoreProjectHasCurrentProtectionRequote,
  corpScoreProtectionIsSatisfied,
} from "./score-protection-needs";
import { corpScoringProtectionAssessment } from "../defense/agenda-install-risk-projection";
import { corpLessExposedEmergencyAgendaDominates } from "./score-flood-exposure";
import { type AiDecisionInput } from "@netgrid/shared";
import { withCorpTerminalAgendaDefense } from "./score-terminal-defense";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { recentlyCompromisedCorpRemoteIds } from "../../plans/corp-opponent-campaign-continuity";
import {
  type CorpScoreProjectSignal,
  type CorpScoreSelectionReason,
} from "../../plans/corp-score-contracts";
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
  withCorpAgendaSafekeeping,
  corpSafekeepingProjectsWithoutAdvance,
} from "./agenda-safekeeping";
import {
  corpShorterTerminalScoreRouteDominates,
  corpWinningScoreSiblingDominates,
} from "./score-terminal-route-dominance";
import {
  corpRemoteHasEngineQuotedReusableScoreFriction,
  corpResidentScoreDefenseBinding,
  corpResidentScoreProjectIdentities,
} from "./corp-score-defense-continuity";
import {
  corpKnownDeferredLastClickScoreProject,
  corpAgendaInstallHasCertifiedNearTermScoreHorizon,
  corpNextTurnScoreContinuationProjects,
  corpAgendaRecyclesHqAgendasIntoRd,
  corpPreferredDeckoutAgendaRecycleRouteAvailable,
  corpRemoteCreationUnlockScoreProjects,
  sameTurnScoreConversionProjects,
  scoreProjectForCandidate,
} from "./score-project-signals";
import type {
  CorpAgendaWindowObserver,
  CorpAgendaWindowPair,
} from "./score-agenda-window-comparison";

// Private portfolio comparison only. Return bindings, never fabricated
// offers. Discovery still has to recheck all other score constraints.
export function contestedInstallCandidates(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
) {
  const { own, stateVersion } = input.playerView;
  if (
    own.clicks !== 1 ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue
  )
    return [];
  return projects.flatMap((project) => {
    const comparison = project.agendaWindowComparison;
    if (
      project.phase !== "install_agenda" ||
      project.feasible ||
      (project.routeAssessment !== "corp_last_click_score_install_deferred" &&
        project.routeAssessment !== "corp_score_protection_required") ||
      comparison?.knowledge !== "known" ||
      comparison.disposition !== "increases_access_exposure" ||
      comparison.stateVersion !== stateVersion ||
      project.actionIds?.length !== 1 ||
      project.actionIds[0] !== comparison.actionId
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
  windowPairs,
  contestedAction,
}: {
  input: AiDecisionInput;
  windowPairs?: CorpAgendaWindowPair[];
  contestedAction?: string;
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
  const observation: CorpAgendaWindowObserver | undefined = windowPairs
    ? { pairs: windowPairs, notes: new WeakMap() }
    : undefined;
  const directScoreProjects = candidates.flatMap((candidate) =>
    scoreProjectForCandidate(
      input,
      candidate,
      scorelineFeasibility,
      centralDefenseAllocation,
      preferredDeckoutAgendaRecycleRouteAvailable,
      preparedScoreContinuationAvailable,
      residentScoreDefenseBinding,
      recentlyCompromisedRemoteIds,
      residentProjectIdentities,
      observation,
      contestedAction,
    ),
  );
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
  observeAlternatives?: (
    alternatives: readonly {
      project: CorpScoreProjectSignal;
      cut: CorpScoreSelectionReason | null;
    }[],
  ) => void;
}): {
  requiredScoreCreditFloor: number;
  scoreProjects: CorpScoreProjectSignal[];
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
  // Finish an already certified recycling route before spending its progress
  // clicks on another nonwinning emergency agenda. A terminal sibling keeps
  // its own admission; stale, incomplete and unfundable quotes confer no claim.
  const preparedRecycleScore =
    input.playerView.own.stackOrRdCount <= 6 &&
    input.playerView.own.gripOrHq.filter((card) =>
      visibleCardIsAgenda(input, card),
    ).length >= 2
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
  const requiresReprotection = (project: CorpScoreProjectSignal) =>
    project.serverId !== undefined &&
    recentlyCompromisedRemoteIds.has(project.serverId) &&
    !corpScoreProjectHasCurrentProtectionRequote(input, project);
  const ownAgendas = input.playerView.own.gripOrHq.filter(
    (card) => card.known && visibleCardIsAgenda(input, card),
  ).length;
  const preparedSites = proposedScoreProjects.filter(
    (project) =>
      project.phase === "install_agenda" &&
      project.serverId !== undefined &&
      project.serverId !== "new_remote" &&
      !requiresReprotection(project) &&
      project.agendaInstanceId !== undefined,
  );
  const agendaInstancesWithPreparedRemote = new Set(
    preparedSites.map((project) => project.agendaInstanceId!),
  );
  // A quoted layer already provides staging. A new fort for that agenda
  // needs an executable install or productive protection, not more staging.
  const agendasWithReusableIce = new Set(
    preparedSites
      .filter((project) =>
        corpRemoteHasEngineQuotedReusableScoreFriction(
          input,
          project.serverId!,
        ),
      )
      .map((project) => project.agendaInstanceId!),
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
        (project.serverId === "new_remote" || !requiresReprotection(project)) &&
        agendaInstancesWithPreparedRemote.has(project.agendaInstanceId) &&
        (corpPreparedScoreProjectHasExecutableCurrentStep(
          input,
          candidates,
          project,
          centralDefenseAllocation,
          project.serverId !== "new_remote" ||
            !agendasWithReusableIce.has(project.agendaInstanceId),
        ) ||
          corpPreparedScoreProjectHasImmediateFundingSupport(
            input,
            candidates,
            project,
          )),
    ),
  );
  const agendaInstancesWithActionablePreparedRemote = new Set(
    preparedSites
      .filter((project) => actionableSites.has(project))
      .map((project) => project.agendaInstanceId!),
  );
  const hqAgendaIds = new Set(
    input.playerView.own.gripOrHq
      .filter((card) => card.known && visibleCardIsAgenda(input, card))
      .map((card) => card.instanceId),
  );
  const agendaInstancesWithPreparedConversion = new Set(
    proposedScoreProjects
      .filter(
        (project) =>
          project.phase === "convert_agenda" &&
          project.sameTurnCloseout &&
          project.feasible &&
          project.serverId !== undefined &&
          project.serverId !== "new_remote" &&
          !requiresReprotection(project) &&
          project.agendaInstanceId !== undefined &&
          hqAgendaIds.has(project.agendaInstanceId),
      )
      .map((project) => project.agendaInstanceId!),
  );
  const isFundedSameTurnInstall = (project: CorpScoreProjectSignal) =>
    project.phase === "install_agenda" &&
    project.feasible &&
    project.sameTurnCloseout &&
    project.sameTurnConversionProof === "engine_quoted_path";
  const preparedSameTurnInstalls = proposedScoreProjects.filter(
    (project) =>
      isFundedSameTurnInstall(project) &&
      project.serverId !== undefined &&
      project.serverId !== "new_remote" &&
      !requiresReprotection(project),
  );
  const hasBetterWindow = proposedScoreProjects.some(
    (p) =>
      p.feasible &&
      p.routeAssessment !== "corp_uncontested_decoy_bluff" &&
      (p.sameTurnCloseout ||
        (p.phase === "install_agenda" && !requiresReprotection(p))),
  );
  const siteProjects = proposedScoreProjects.filter(
    (project) =>
      (project.routeAssessment !== "corp_uncontested_decoy_bluff" ||
        !hasBetterWindow) &&
      !(
        project.phase === "install_agenda" &&
        project.routeAssessment !== "corp_uncontested_decoy_bluff" &&
        project.serverId === "new_remote" &&
        !assetPreservation.preservingProjectIds.has(project.projectId) &&
        project.agendaInstanceId !== undefined &&
        // A prepared fort can replace a funded install-and-score only if
        // this agenda can also finish there before the Runner acts.
        (!isFundedSameTurnInstall(project) ||
          preparedSameTurnInstalls.some(
            (other) =>
              other.agendaInstanceId === project.agendaInstanceId &&
              other.agendaPoints >= project.agendaPoints,
          )) &&
        (residentScoreDefenseBinding?.agendaInstanceId ===
          project.agendaInstanceId ||
          (agendaInstancesWithPreparedRemote.has(project.agendaInstanceId) &&
            (agendaInstancesWithActionablePreparedRemote.has(
              project.agendaInstanceId,
            ) ||
              !actionableSites.has(project))))
      ) &&
      !(
        project.phase === "convert_agenda" &&
        project.serverId === "new_remote" &&
        !assetPreservation.preservingProjectIds.has(project.projectId) &&
        project.agendaInstanceId !== undefined &&
        agendaInstancesWithPreparedConversion.has(project.agendaInstanceId)
      ),
  );
  const concreteScoreProjectsBeforeOpeningRush =
    uniqueScoreProjects(siteProjects);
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
  // Spending the last click preparing another target cannot improve this same
  // agenda's clock when an exact, protected next-turn install is ready now.
  const fundedLastClickInstalls =
    input.playerView.own.clicks === 1
      ? terminalComparedScoreProjects.filter((project) => {
          const head =
            project.actionIds?.length === 1
              ? candidates.find(
                  (candidate) => candidate.actionId === project.actionIds![0],
                )
              : undefined;
          const protection = corpScoringProtectionAssessment(
            project.protectionNeed,
          );
          return (
            project.feasible &&
            project.phase === "install_agenda" &&
            project.serverId !== undefined &&
            project.serverId !== "new_remote" &&
            head !== undefined &&
            corpAgendaInstallHasCertifiedNearTermScoreHorizon(
              input,
              head,
              project.serverId,
            ) &&
            corpScoreProtectionIsSatisfied(input, project) &&
            protection?.knowledge === "known" &&
            protection.preservesScoreCreditReserve &&
            protection.preservesHardClickReserve &&
            protection.totalSelectedAgendaPointCost === 0 &&
            protection.protection.runnerAccessSuccessProbability.numerator ===
              0 &&
            (project.fundingGap ?? 0) === 0
          );
        })
      : [];
  const fundingReconciledScoreProjects = terminalComparedScoreProjects.map(
    (project) => {
      const ready =
        project.phase === "install_agenda" &&
        !project.sameTurnCloseout &&
        !project.feasible &&
        project.protectionNeed?.baseline.knowledge === "known" &&
        !corpScoreProtectionIsSatisfied(input, project) &&
        fundedLastClickInstalls.find(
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
  const preparedProjects = continuityBoundScoreProjects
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
    .map((project) =>
      withCorpAgendaSafekeeping(input, project, candidates, previous),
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
  if (observeAlternatives) {
    // The funding pass maps the non-dominated observations in discovery
    // order. Project ID alone cannot distinguish multiple routes here.
    let next = 0;
    observeAlternatives(
      discoveredScoreProjects.map((original) => {
        if (assetPreservation.dominatedProjectIds.has(original.projectId))
          return { project: original, cut: "preserve_asset" };
        const project = proposedScoreProjects[next++]!;
        if (!siteProjects.includes(project))
          return {
            project,
            cut:
              project.routeAssessment === "corp_uncontested_decoy_bluff"
                ? "better_window"
                : project.phase === "convert_agenda"
                  ? "prepared_conversion"
                  : "prepared_install",
          };
        if (
          !concreteScoreProjectsBeforeOpeningRush.includes(project) &&
          siteProjects.some(
            (other) =>
              other !== project && other.projectId === project.projectId,
          )
        )
          return { project, cut: "same_project" };
        return {
          project,
          cut: scoreProjects.some((p) => p.projectId === project.projectId)
            ? null
            : "reserve_bank_slot",
        };
      }),
    );
  }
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
    deferredLastClickScoreProject,
    exactLastClickLiquidityHeadAvailable,
    ownAgendas,
  };
}
