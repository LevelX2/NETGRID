import { remoteCapacity } from "../scoring-remote/scoring-remote-sites";
import { capacityFundingWindow } from "../score/score-hq-capacity-conversion";
import { knownExactInstallRouteCreditCost } from "./ice-install-facts";
import { markerOrderSignals } from "./marker-order";
import {
  visibleCorpIceDefenseProfile,
} from "../../runtime/semantic-runtime-corp-effective-defense";
import { assessPaidFortIceStrength } from "./paid-fort-ice-strength-plan";
import { iceRedistributionOperationSignal } from "./ice-redistribution-operation";
import { selectiveVirusRemovalPlan } from "./selective-virus-removal";
import { runnerBadPublicityDefenseSignal } from "./runner-bad-publicity-response";
import { corpIceProtectionAndRecoverySignals } from "./installed-ice-trash-protection";
import { corpPaidBreakCountertraceSignals } from "./paid-break-countertrace";
import { corpAardvarkInterceptionSignals } from "./aardvark-interception";
import { temporaryNamedIceRezSignal } from "./temporary-named-ice-rez";
import { partitionTrashProtectionSignal } from "./partition-trash-protection";
import { innermostHqIceOperationDefenseSignal } from "./innermost-hq-ice-operation";
import { normalMaintenanceSupportSignal } from "./normal-maintenance-reserve";
import { corpMaintenanceChoiceSignal } from "./corp-maintenance-choice";
import { corpStrengthCounterTransferSignal } from "./strength-counter-transfer";
import { observeCorpAllocationOffers } from "./corp-allocation-offers";
import { isRemoteServerId } from "@netgrid/shared";
import { corpScoreHasCurrentContestedInstallAdmission } from "../score/score-agenda-window-comparison";
import { corpFortSupportRezPreparationSignals } from "./fort-support-rez-preparation";
import { corpFortTrashProtectionSignals } from "./fort-trash-protection";
import { encounterStrengthInstallSignal } from "./encounter-strength-preparation";
import { iceCounterRepairSignal } from "./ice-counter-repair";
import { iceMaintenanceRepairSignal } from "./ice-maintenance-repair";
import {
  corpArchivesRootRecoverySignal,
  corpArchivesRootRezChoiceSignal,
} from "./archives-root-recovery";
import { accessInsteadOfIce, buildCorpRezDefenseSignals } from "./defense-rez-discovery";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { corpProgramTrashDefenseSignals } from "./program-trash-signal";
import { corpInstalledBreakerCounterSignals } from "./installed-breaker-counter";
import { corpArchivesAgendaRelocationSignal } from "./archives-agenda-relocation";
import { corpStartRunRedirectInstallSignal } from "./start-run-redirect-install";
import { corpRezOrTrashDefenseChoiceSignal } from "./rez-or-trash-choice";
import { corpTraceHardwareTrashDefenseSignals } from "./trace-hardware-trash-signal";
import { corpMulticompileChoiceSignal, corpPaidMulticompileSignal } from "./multicompile-signal";
import { corpCriticalPathChoiceSignal, corpCriticalPathPreparationSignal } from "./critical-path-signal";
import { corpMainSysopRootSupportSignal, corpSysopRootSupportSignals } from "./sysop-root-support-signal";
import { corpPaidRunSubroutineDefenseSignals } from "./paid-run-subroutine-signal";
import { corpSubroutineModeDefenseSignals } from "./subroutine-mode-signal";
import { corpScoredIceInstallDefenseSignals } from "./scored-ice-install";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { type CorpCorePlanDomain } from "../../plans/corp-core-plan-contracts";
import { type CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentBasicCorpDrawCandidate } from "../../runtime/corp-draw-action-facts";
import {
  corpMissingConcreteDefenseDrawNeed,
  corpMissingConcreteScoreDefenseDrawNeed,
  corpOptionalDrawAttemptedInEventTailThisTurn,
  corpOptionalStartDrawTakenInEventTailThisTurn,
} from "../../runtime/corp-economy/corp-defensive-draw";
import { corpRestrictedRezPreparationCandidates } from "../../runtime/corp-restricted-credit-reserve";
import { technicalIdCompare, turnKey } from "../../runtime/runtime-identifiers";
import {
  candidateIsVisibleCorpIceInstall,
  isCorpInstallServerId,
} from "../../runtime/visible-action-facts";
import { archivesHasVisibleKnownAgenda } from "../../runtime/visible-server-agenda-facts";
import { corpFastAdvanceRace } from "./visible-free-break";
import { corpScoreFundingMilestone } from "../score/corp-score-funding";
import { corpFundedCentralProtectionReserve } from "./corp-server-protection-reserve";
import { scoreQuotedResourceCost } from "../score/score-quoted-resource-cost";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import {
  compareCorpScoreProtectionProjects,
  corpScoreHorizonCertificationIsCurrent,
} from "../score/score-project-signals";
import {
  corpScoreProjectNeedsProtectionMaturity,
  corpScoreProtectionIsSatisfied,
  corpScoreRemainingAdvancementClicks,
} from "../score/score-protection-needs";
import {
  allocateCorpCentralDefenseFromAiFacts,
  readKnownCorpCentralAgendaThreat,
  readCorpPublicOffServerAccessThreat,
} from "./corp-central-defense-facts-adapter";
import {
  corpGlobalDefenseInstallRoute,
  assessGlobalDefenseEntrance,
  centralPairBudget,
  corpQualitativeIceStagingSignal,
} from "./corp-defense-domain-signals";
import { terminalLayerImpact } from "./corp-terminal-agenda-defense";
import { corpRemoteHasBoundedStagedIce } from "./corp-defense-layer-certification";
import { corpRestrictedRezDefenseSignals } from "./corp-restricted-rez-defense";
import { corpIceInstallCostSupportSignals } from "./corp-ice-install-cost-support";
import {
  corpScoreProtectionHasMaterialImmediateLiquidityAlternative,
  corpScoreProtectionInstallRouteScan,
  corpScoreProtectionStagingInstallSignal,
} from "./corp-score-protection-routes";
import {
  corpDefensiveUpgradePlacement,
  corpGlobalIceSupportAssetInstallSignal,
} from "./defense-install-discovery";
import { corpAgendaPurgeDefenseChoiceSignal } from "./defense-choice-signals";
import { corpEncounterAugmentationSignal } from "./encounter-augmentation";
import {
  corpRootToHqPreparationSignal,
  isCorpRootToHqSource,
} from "./root-to-hq-preparation";
import {
  iceReserveProfile,
  corpIceReservePreparationSignal,
  corpIceReserveChoiceSignal,
} from "./ice-reserve";
import { corpRootToHqSignal } from "./root-to-hq";
import { corpMaintenancePairStrainRepairSignal } from "./maintenance-pair-strain-repair";
import { corpStartSubtypeStrainRepairSignal } from "./start-subtype-strain-repair";
import { corpSuccessfulRunIceStrainSignal } from "./successful-run-ice-strain";
import { corpSuccessfulRunGripShuffleSignal } from "./successful-run-grip-shuffle";
import {
  isStoredAccessLimitSource,
  storedAccessLimitPreparationSignal,
} from "./stored-access-limit";
import { corpTraceStartBoostSignal } from "./trace-start-boost";
import { corpRezSubtypeChoiceSignal } from "./rez-subtype";
import { corpIceRezPaymentChoiceSignal } from "./ice-rez-payment";
import { corpIceRezReserveSupportSignals } from "./ice-rez-reserve-preparation";
import {
  CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
  corpDefenseCandidateProjectsCardDraw,
  corpLayeredIceStagingParent,
  corpResidentDelayedSuccessDefenseSignals,
  corpSelectedCentralDirectInstallRouteState,
  corpTerminalCentralRezReserveSignals,
  corpTurnCommitmentContainsExactAgendaAdvance,
  mergeDefenseSignals,
} from "./defense-discovery-support";
import {
  corpResidentCentralDefenseHqHoldState,
  corpResidentDefenseDrawAttempt,
} from "./defense-memory";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import { financedCentralPlacements } from "./financed-central-placement";
import {
  currentCorpPlaybook,
  installmentOperation,
} from "../../corp-deck-playbook";
import {
  hasActiveCentralStop,
  stalledCentralSaving,
} from "./central-installment-budget";
import {
  financedScoreIce,
  retainsSearchFortAfterDraw,
  soleExposedHqAgenda,
} from "./financed-score-ice";

import {
  corpIceRezSupportOperationSignal,
  corpPostPassIceLifecycleDefenseSignal,
  corpRunDefenseAbilityAssessment,
  corpVisibleHandHasActionIceRezSupport,
} from "./defense-run-response";

function hasProtectedHqExit(
  input: AiDecisionInput,
  scoreProjects: readonly CorpScoreProjectSignal[],
  exposedAgenda: string | undefined,
) {
  return (
    exposedAgenda &&
    scoreProjects.some(
      (p) =>
        p.phase === "install_agenda" &&
        p.agendaInstanceId === exposedAgenda &&
        p.feasible &&
        !p.fundingGap &&
        p.serverId &&
        isRemoteServerId(p.serverId) &&
        p.protectionNeed?.baseline.knowledge === "known" &&
        p.protectionNeed.baseline.protection.runnerAccessSuccessProbability
          .numerator === 0 &&
        corpScoreProtectionIsSatisfied(input, p),
    )
  );
}

export function buildCorpDefenseNeeds({
  input,
  comparisonSite,
  observeInstallation,
  exclusions,
  financedSearch,
  terminalRezReserveSignals,
  candidates,
  scoreProjects,
  centralDefenseAllocation,
  exactScoreProtectionInstallActionIds,
  remoteProjects,
  deferredLastClickScoreProject,
  exactLastClickLiquidityHeadAvailable,
  selectedScoreProtectionSignals,
  scorePlanPrecedesRedundantCapacityDefense,
  scoreProtectionProjects,
  exactExecutableScoreProjectAvailable,
  ambushes,
  defenseDrawSignals,
  consumedDefenseDrawSignals,
  agendaPurgeDefenseChoice,
  runRedirectDefenseChoice,
}: {
  input: AiDecisionInput;
  comparisonSite?: string;
  exclusions?: import("../../plans/corp-strategy-probe").CorpStrategyProbe["exclusions"];
  observeInstallation?: import("../../plans/corp-resource-probe").CorpResourceObserver["installation"];
  financedSearch: boolean;
  terminalRezReserveSignals: CorpGenericDefenseSignal[];
  candidates: readonly ActionSemanticCandidate[];
  scoreProjects: CorpScoreProjectSignal[];
  centralDefenseAllocation: CorpCentralDefenseAllocation | undefined;
  exactScoreProtectionInstallActionIds: Set<string>;
  remoteProjects: CorpCorePlanDomain["remoteProjects"];
  deferredLastClickScoreProject: CorpScoreProjectSignal | undefined;
  exactLastClickLiquidityHeadAvailable: boolean;
  selectedScoreProtectionSignals: CorpDefenseSignal[];
  scorePlanPrecedesRedundantCapacityDefense: (serverId: "hq" | "rd") => boolean;
  scoreProtectionProjects: CorpScoreProjectSignal[];
  exactExecutableScoreProjectAvailable: boolean;
  ambushes: CorpPlanDomain["ambushes"];
  defenseDrawSignals: CorpDefenseSignal[];
  consumedDefenseDrawSignals: CorpDefenseSignal[];
  agendaPurgeDefenseChoice: CorpGenericDefenseSignal | undefined;
  runRedirectDefenseChoice: CorpGenericDefenseSignal | undefined;
}) {
  const routeByOffer = new Map<
    string,
    ReturnType<typeof corpGlobalDefenseInstallRoute>
  >();
  function installRouteFor(
    candidate: ActionSemanticCandidate,
    serverId: Parameters<typeof corpGlobalDefenseInstallRoute>[2],
  ) {
    const key = candidate.actionId + ":" + serverId;
    if (!routeByOffer.has(key)) {
      routeByOffer.set(
        key,
        corpGlobalDefenseInstallRoute(
          input,
          candidate,
          serverId,
          centralDefenseAllocation,
          CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
          observeInstallation,
        ),
      );
    }
    return routeByOffer.get(key);
  }

  // Re-evaluate the operation on the installed board. Only a sibling of
  // this specific operation can replace it on the other central.
  function hasExposedAlternative(candidate: ActionSemanticCandidate) {
    if (
      !candidate.sourceCardInstanceId ||
      centralDefenseAllocation?.status !== "known"
    )
      return false;
    return candidates.some((other) => {
      if (
        other.sourceCardInstanceId !== candidate.sourceCardInstanceId ||
        other.actionId === candidate.actionId
      )
        return false;
      const sibling = corpIceRezSupportOperationSignal(
        input,
        other,
        centralDefenseAllocation,
        scoreProjects,
      );
      return (
        sibling?.kind === "generic" &&
        (sibling.serverId === "hq" || sibling.serverId === "rd") &&
        centralDefenseAllocation.evidence[sibling.serverId].expectedAgendaLoss
          .numerator > 0
      );
    });
  }
  const financedPlacements = financedCentralPlacements(
    input,
    candidates,
    centralDefenseAllocation,
    scoreProjects,
  );
  const exposedAgenda = soleExposedHqAgenda(input, centralDefenseAllocation);
  const protectedExit = hasProtectedHqExit(input, scoreProjects, exposedAgenda);
  const stagedAfterDraw = retainsSearchFortAfterDraw(
    input,
    centralDefenseAllocation,
  );
  const mergedDefenseNeeds: CorpCorePlanDomain["defenseNeeds"] =
    mergeDefenseSignals([
      ...corpFortTrashProtectionSignals(
        input,
        candidates,
        scoreProjects,
        centralDefenseAllocation,
      ),
      ...corpFortSupportRezPreparationSignals(
        input,
        candidates,
        scoreProjects,
        centralDefenseAllocation,
      ),
      ...candidates.flatMap((candidate) => {
        const recovery = corpArchivesRootRecoverySignal(
          input,
          candidate,
          centralDefenseAllocation,
        );
        return recovery ? [recovery] : [];
      }),
      ...corpSysopRootSupportSignals(input, candidates),
      ...corpCriticalPathChoiceSignal(input, candidates),
      ...candidates.flatMap(candidate => {
        const criticalPath = corpCriticalPathPreparationSignal(input, candidate);
        return criticalPath ? [criticalPath] : [];
      }),
      ...corpMulticompileChoiceSignal(input, candidates),
      ...candidates.flatMap(candidate=>{
        const signal=selectiveVirusRemovalPlan(input,candidate);
        return signal?[signal]:[];
      }),

      ...candidates.flatMap(candidate => {
        const deployment = corpPaidMulticompileSignal(input, candidate);
        return deployment ? [deployment] : [];
      }),
      ...candidates.flatMap(candidate => {
        const support = corpMainSysopRootSupportSignal(input, candidate);
        return support ? [support] : [];
      }),
      ...[corpArchivesRootRezChoiceSignal(input, candidates)].filter(
        (signal): signal is CorpGenericDefenseSignal => signal !== undefined,
      ),
      ...corpResidentDelayedSuccessDefenseSignals(input),
      ...terminalRezReserveSignals,
      ...corpIceRezReserveSupportSignals(input, candidates, scoreProjects, [
        ...terminalRezReserveSignals,
        ...selectedScoreProtectionSignals,
      ]),
      ...candidates.flatMap((candidate) => {
        const recovery = corpArchivesAgendaRelocationSignal(input, candidate);
        return recovery ? [recovery] : [];
      }),
      ...candidates.flatMap((candidate): CorpDefenseSignal[] => {
        if (
          iceReserveProfile(candidate.sourceDefinitionId) &&
          candidate.actionType !== "resolve_choice"
        ) {
          const signal = corpIceReservePreparationSignal(
            input,
            candidate,
            scoreProjects,
            centralDefenseAllocation,
          );
          return signal ? [signal] : [];
        }
        if (
          isStoredAccessLimitSource(candidate.sourceDefinitionId) &&
          ["install_card", "rez_card"].includes(candidate.actionType)
        ) {
          const limit = storedAccessLimitPreparationSignal(
            input,
            candidate,
            scoreProjects,
            centralDefenseAllocation,
          );
          return limit ? [limit] : [];
        }
        if (
          isCorpRootToHqSource(candidate.sourceDefinitionId) &&
          ["install_card", "rez_card", "repair_card"].includes(
            candidate.actionType,
          )
        ) {
          const rescue = corpRootToHqPreparationSignal(
            input,
            candidate,
            scoreProjects,
            centralDefenseAllocation,
          );
          return rescue ? [rescue] : [];
        }
        const partition = partitionTrashProtectionSignal(input, candidate);
        if (partition) return [partition];
        const restructured = innermostHqIceOperationDefenseSignal(
          input,
          candidate,
        );
        if (restructured) return [restructured];
        const redistribution = iceRedistributionOperationSignal(input, candidate);
        if (redistribution) return [redistribution];

        const preparation = normalMaintenanceSupportSignal(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (preparation) return [preparation];
        const maintenanceRepair = iceMaintenanceRepairSignal(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (maintenanceRepair) return [maintenanceRepair];
        const repair = iceCounterRepairSignal(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (repair) return [repair];
        const encounterStrength = encounterStrengthInstallSignal(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (encounterStrength) return [encounterStrength];
        const transfer = corpStrengthCounterTransferSignal(input, candidate);
        if (transfer) return [transfer];
        const postPassIceLifecycle = corpPostPassIceLifecycleDefenseSignal(
          input,
          candidate,
        );
        if (postPassIceLifecycle) return [postPassIceLifecycle];
        const redirectInstall = corpStartRunRedirectInstallSignal(
          input,
          candidate,
          centralDefenseAllocation,
          scoreProjects,
        );
        if (redirectInstall) return [redirectInstall];
        const globalSupportInstall = corpGlobalIceSupportAssetInstallSignal(
          input,
          candidate,
          scoreProjects,
          candidates,
        );
        if (globalSupportInstall) return [globalSupportInstall];
        const defensiveUpgradePlacement = corpDefensiveUpgradePlacement(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (defensiveUpgradePlacement?.signal) {
          return [defensiveUpgradePlacement.signal];
        }
        const centralPlacement = financedPlacements.get(candidate.actionId);
        if (centralPlacement) return [centralPlacement];
        const fundedOpening = financedScoreIce(
          input,
          candidate,
          scoreProjects,
          centralDefenseAllocation,
        );
        if (fundedOpening) return [fundedOpening];
        const iceRezSupport = corpIceRezSupportOperationSignal(
          input,
          candidate,
          centralDefenseAllocation,
          scoreProjects,
        );
        if (iceRezSupport) {
          if (
            iceRezSupport.kind === "generic" &&
            (iceRezSupport.serverId === "hq" ||
              iceRezSupport.serverId === "rd") &&
            candidate.sourceDefinitionId &&
            installmentOperation(candidate.sourceDefinitionId) &&
            currentCorpPlaybook(input)?.reuseFinancedFort &&
            centralDefenseAllocation?.status === "known"
          ) {
            const risk =
              centralDefenseAllocation.evidence[iceRezSupport.serverId];
            // Recheck the real installation after paying for the remote.
            // Until then only a sibling of the very same contract competes.
            if (
              iceRezSupport.serverId === "hq" &&
              exposedAgenda &&
              (protectedExit ||
                (candidate.sourceCardInstanceId &&
                  candidates.some(
                    (other) =>
                      other.actionType === "play_operation" &&
                      other.sourceCardInstanceId ===
                        candidate.sourceCardInstanceId &&
                      other.actionId !== candidate.actionId &&
                      financedScoreIce(
                        input,
                        other,
                        scoreProjects,
                        centralDefenseAllocation,
                      )?.phase === "activate_run_defense",
                  )))
            )
              return [];
            if (
              risk.threat !== "terminal" &&
              risk.expectedAgendaLoss.numerator === 0 &&
              (financedPlacements.size > 0 || hasExposedAlternative(candidate))
            )
              return [];
          }
          return [iceRezSupport];
        }
        if (candidateIsVisibleCorpIceInstall(input, candidate)) {
          if (exactScoreProtectionInstallActionIds.has(candidate.actionId)) {
            return [];
          }
          const serverId = candidateTargetIds(candidate).find(
            isCorpInstallServerId,
          );
          if (!serverId || !candidate.sourceDefinitionId) return [];
          const residentRemoteProtectionProject = remoteProjects.find(
            (project) =>
              project.need?.capability === "improve_remote_protection_path",
          );
          if (
            isRemoteServerId(serverId) &&
            residentRemoteProtectionProject !== undefined &&
            residentRemoteProtectionProject.serverId !== serverId
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "other_remote_target",
            });
            return [];
          }
          const route = installRouteFor(candidate, serverId);
          if (
            (serverId === "hq" || serverId === "rd") &&
            currentCorpPlaybook(input)?.reuseFinancedFort &&
            (route?.disposition === "funding_only" ||
              route?.progressKind === "score_material_capacity_release" ||
              route?.progressKind === "staged_central_defense") &&
            hasActiveCentralStop(input, serverId)
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "existing_stop",
            });
            return [];
          }
          const remoteProtectionParent =
            residentRemoteProtectionProject?.serverId === serverId
              ? residentRemoteProtectionProject
              : undefined;
          const boundRemoteProtectionParent =
            remoteProtectionParent && candidate.sourceCardInstanceId
              ? remoteProtectionParent
              : undefined;
          if (
            route?.progressKind === "agenda_capacity_defense_conversion" &&
            deferredLastClickScoreProject !== undefined &&
            exactLastClickLiquidityHeadAvailable &&
            (serverId === "hq" || serverId === "rd") &&
            scorePlanPrecedesRedundantCapacityDefense(serverId)
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "last_click_income",
            });
            return [];
          }
          const selectedScoreProtectionPrecedesAdditionalCentralLayer =
            (serverId === "hq" || serverId === "rd") &&
            selectedScoreProtectionSignals.length > 0 &&
            !(
              centralDefenseAllocation?.status === "known" &&
              centralDefenseAllocation.selectedServerId === serverId &&
              centralDefenseAllocation.evidence[serverId].threat === "material"
            ) &&
            (() => {
              const installedIceCount =
                input.playerView.servers.find(
                  (server) => server.id === serverId,
                )?.ice.length ?? 0;
              const centralThreat =
                centralDefenseAllocation?.status === "known"
                  ? centralDefenseAllocation.evidence[serverId].threat
                  : undefined;
              return (
                installedIceCount > 0 &&
                centralThreat !== "terminal" &&
                (centralThreat !== "acute" || installedIceCount >= 3)
              );
            })() &&
            centralDefenseAllocation?.status === "known" &&
            centralDefenseAllocation.evidence[serverId].threat !== "terminal";
          if (
            (serverId === "hq" || serverId === "rd") &&
            ((scorePlanPrecedesRedundantCapacityDefense(serverId) &&
              (route?.progressKind === "agenda_capacity_defense_conversion" ||
                route?.progressKind === "score_material_capacity_release")) ||
              selectedScoreProtectionPrecedesAdditionalCentralLayer)
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: selectedScoreProtectionPrecedesAdditionalCentralLayer
                ? "score_precedes_layer"
                : "score_precedes_capacity",
            });
            return [];
          }
          if (!route) {
            // In an isolated site comparison, income and other discretionary
            // projects are competing proposals, not reasons to hide this one.
            const compareSite =
              comparisonSite === serverId && !!boundRemoteProtectionParent;
            let skippedParent: "liquidity" | "executable_score" | undefined;
            const layeredRemoteParent = corpLayeredIceStagingParent(
              scoreProtectionProjects,
              remoteProjects,
              serverId,
              !compareSite &&
                corpScoreProtectionHasMaterialImmediateLiquidityAlternative(
                  input,
                  candidates,
                ),
              !compareSite && exactExecutableScoreProjectAvailable,
              exclusions && ((reason) => { skippedParent = reason; }),
            );
            const coherentScorePlanPrecedesQualitativeStaging =
              (serverId === "hq" || serverId === "rd") &&
              scorePlanPrecedesRedundantCapacityDefense(serverId);
            const protectedScoreProjectPrecedesQualitativeStaging =
              layeredRemoteParent === undefined &&
              scoreProjects.some(
                (project) =>
                  project.feasible &&
                  project.serverId !== undefined &&
                  project.serverId !== "new_remote" &&
                  corpScoreProtectionIsSatisfied(input, project),
              );
            const exactAlternativeExists = candidates.some(
              (alternative) =>
                alternative.actionId !== candidate.actionId &&
                candidateIsVisibleCorpIceInstall(input, alternative) &&
                candidateTargetIds(alternative).includes(serverId) &&
                installRouteFor(alternative, serverId) !== undefined,
            );
            const terminalCentralExposure =
              (serverId === "hq" || serverId === "rd") &&
              readKnownCorpCentralAgendaThreat({ input, serverId })?.threat ===
                "terminal";
            // The score project may keep priority if this central already
            // has a stop or a protection reserve we can pay on this board.
            const boundScoreProtectionPrecedesQualitativeStaging =
              !compareSite &&
              selectedScoreProtectionSignals.length > 0 &&
              (!terminalCentralExposure ||
                hasActiveCentralStop(input, serverId) ||
                corpServerProtectionClaims(input, undefined, {
                  centralOnly: true,
                }).claims.some(
                  (claim) =>
                    claim.serverId === serverId &&
                    claim.credits <= input.playerView.own.credits,
                ));
            const exactBoundDefenseAlternativeExists =
              input.playerView.servers.some(
                (candidateServer) =>
                  candidateServer.id === serverId &&
                  candidateServer.ice.length > 0,
              ) &&
              candidates.some((alternative) => {
                if (
                  alternative.actionId === candidate.actionId ||
                  !candidateIsVisibleCorpIceInstall(input, alternative)
                ) {
                  return false;
                }
                const alternativeServerId = candidateTargetIds(
                  alternative,
                ).find(isCorpInstallServerId);
                return (
                  alternativeServerId !== undefined &&
                  alternativeServerId !== serverId &&
                  // An unrelated development route cannot suppress a funded
                  // response to known match-point exposure. The staging owner
                  // still checks its own cost, reserve and pressure contract.
                  (!terminalCentralExposure ||
                    ((alternativeServerId === "hq" ||
                      alternativeServerId === "rd") &&
                      readKnownCorpCentralAgendaThreat({
                        input,
                        serverId: alternativeServerId,
                      })?.threat === "terminal")) &&
                  installRouteFor(alternative, alternativeServerId) !==
                    undefined
                );
              });
            const blocked =
              stagedAfterDraw &&
              serverId === "new_remote" &&
              layeredRemoteParent?.kind === "remote"
                ? "after_draw"
                : exactAlternativeExists
                  ? "same_site_alternative"
                  : exactBoundDefenseAlternativeExists &&
                      layeredRemoteParent === undefined
                    ? "other_site_alternative"
                    : coherentScorePlanPrecedesQualitativeStaging
                      ? "score_plan"
                      : boundScoreProtectionPrecedesQualitativeStaging
                        ? "bound_protection"
                        : protectedScoreProjectPrecedesQualitativeStaging
                          ? "secured_project"
                          : undefined;
            const observe =
              exclusions &&
              ((
                staging: import("../../plans/corp-defense-contracts").CorpIceStagingReview,
              ) => {
                exclusions.push({
                  actionId: candidate.actionId,
                  reason: "no_install_projection",
                  staging,
                  ...(boundRemoteProtectionParent?.need && candidate.sourceCardInstanceId
                    ? {
                        remote: {
                          source: candidate.sourceCardInstanceId,
                          need: boundRemoteProtectionParent.need,
                          parent: skippedParent ?? layeredRemoteParent?.kind ?? "none",
                        },
                      }
                    : {}),
                });
              });
            if (blocked) {
              observe?.({ status: "skipped", reason: blocked });
              return [];
            }
            const qualitativeStaging = corpQualitativeIceStagingSignal(
              input,
              candidate,
              serverId,
              centralDefenseAllocation,
              CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
              layeredRemoteParent,
              observe && { observe },
            );
            return qualitativeStaging ? [qualitativeStaging] : [];
          }
          const targetCentralThreat =
            centralDefenseAllocation?.status === "known" &&
            (serverId === "hq" || serverId === "rd")
              ? centralDefenseAllocation.evidence[serverId].threat
              : undefined;
          if (
            (serverId === "hq" || serverId === "rd") &&
            route.disposition === "funding_only" &&
            targetCentralThreat !== undefined &&
            targetCentralThreat !== "terminal" &&
            stalledCentralSaving(input, route.rezFundingGap)
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "stalled_funding",
            });
            return [];
          }
          // Funding a full-price central rez over several turns can wait for
          // a single funded search. Preserve current stops and terminal defense.
          if (
            financedSearch &&
            (serverId === "hq" || serverId === "rd") &&
            route.disposition === "funding_only" &&
            route.rezFundingGap > input.playerView.own.clicks &&
            targetCentralThreat !== undefined &&
            targetCentralThreat !== "terminal"
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "funded_search_first",
            });
            return [];
          }
          // On the last click a funded agenda also frees one HQ slot. An
          // unrezzable first layer cannot stop the imminent access.
          if (
            (route.progressKind === "agenda_capacity_defense_conversion" ||
              route.disposition === "funding_only") &&
            route.rezFundingGap > 0 &&
            input.playerView.own.clicks === 1 &&
            input.playerView.own.agendaPoints === 0 &&
            targetCentralThreat !== undefined &&
            targetCentralThreat !== "terminal" &&
            currentCorpPlaybook(input)?.opening === "protected_score" &&
            scoreProjects.some((project) => {
              const protection = project.protectionNeed?.baseline;
              return (
                project.phase === "install_agenda" &&
                project.feasible &&
                !project.fundingGap &&
                project.serverId &&
                isRemoteServerId(project.serverId) &&
                protection?.knowledge === "known" &&
                protection.protection.runnerAccessSuccessProbability
                  .numerator === 0 &&
                corpScoreProtectionIsSatisfied(input, project)
              );
            })
          ) {
            exclusions?.push({
              actionId: candidate.actionId,
              reason: "protected_opening_first",
            });
            return [];
          }
          if (
            (serverId === "hq" || serverId === "rd") &&
            route.disposition === "funding_only" &&
            centralDefenseAllocation?.status === "known" &&
            targetCentralThreat !== "terminal" &&
            scoreProjects.some((project) => {
              const risk = project.agendaWindowComparison;
              return (
                corpScoreHasCurrentContestedInstallAdmission(input, project) &&
                !project.fundingGap &&
                risk?.knowledge === "known" &&
                risk.disposition === "improves_access_exposure" &&
                (targetCentralThreat !== "acute" ||
                  !risk.after.servers.some(
                    (s) =>
                      s.serverId === serverId &&
                      s.accessProbability.numerator > 0 &&
                      s.maximumPoints > 0,
                  )) &&
                risk.after.servers.some(
                  (s) =>
                    s.serverId === project.serverId &&
                    s.accessProbability.numerator === 0,
                )
              );
            })
          )
            return [];
          const targetCentralMissingCoverage =
            (serverId === "hq" || serverId === "rd") &&
            input.playerView.servers.some(
              (server) => server.id === serverId && server.ice.length === 0,
            );
          const selectedCentralServerId =
            centralDefenseAllocation?.status === "known"
              ? centralDefenseAllocation.selectedServerId
              : undefined;
          const selectedCentralServerHasNoRezzedIce =
            selectedCentralServerId !== undefined &&
            input.playerView.servers.some(
              (server) =>
                server.id === selectedCentralServerId &&
                server.ice.every((ice) => ice.rezzed !== true),
            );
          const boundedFallbackCoveragePressure =
            targetCentralMissingCoverage &&
            selectedCentralServerId !== undefined &&
            serverId !== selectedCentralServerId &&
            centralDefenseAllocation?.status === "known" &&
            centralDefenseAllocation.evidence[selectedCentralServerId]
              .threat === "material" &&
            selectedCentralServerHasNoRezzedIce;
          const offServerPressure = readCorpPublicOffServerAccessThreat(
            input,
            serverId,
          )?.threat;
          const centralPressure =
            offServerPressure === "terminal"
              ? "terminal"
              : serverId === "hq" || serverId === "rd"
                ? targetCentralThreat === "acute" ||
                  targetCentralThreat === "terminal" ||
                  (targetCentralThreat === "material" &&
                    (targetCentralMissingCoverage ||
                      selectedCentralServerId === serverId))
                  ? targetCentralThreat
                  : boundedFallbackCoveragePressure
                    ? "material"
                    : undefined
                : offServerPressure === "material"
                  ? "material"
                  : undefined;
          const visibleAgendaExposure =
            serverId === "archives" && archivesHasVisibleKnownAgenda(input);
          const visibleAgendaExposureDefense =
            visibleAgendaExposure &&
            route.disposition === "productive" &&
            route.progressKind !== "scoreline_central_tax_allocation" &&
            route.progressKind !== "score_material_capacity_release" &&
            route.progressKind !== "agenda_capacity_defense_conversion" &&
            route.progressKind !== "staged_central_defense";
          const unfundedOrdinaryCentralStaging =
            (serverId === "hq" || serverId === "rd") &&
            input.playerView.own.credits === 0 &&
            (route.rezFundingGap ?? 0) > 0 &&
            targetCentralThreat === undefined &&
            !visibleAgendaExposure &&
            !scoreProjects.some(
              (project) =>
                project.feasible ||
                project.terminalScore ||
                project.conversion?.runnerStealIsMatchpoint === true,
            );
          if (unfundedOrdinaryCentralStaging) return [];
          const centralPair =
            centralPressure === "material" && !boundRemoteProtectionParent
              ? centralPairBudget(
                  input,
                  serverId,
                  centralDefenseAllocation,
                  route,
                )
              : undefined;
          const impact =
            (serverId === "hq" || serverId === "rd") &&
            centralPressure === "terminal" &&
            offServerPressure !== "terminal" &&
            !targetCentralMissingCoverage
              ? terminalLayerImpact(input, serverId, candidate.actionId)
              : undefined;
          const terminalCentralInstallIsImmediatelyRelevant =
            centralPressure === "terminal" &&
            impact !== "already_stopped" &&
            impact !== "no_reduction" &&
            (route.progressKind === "engine_certified_access" ||
              (typeof route.rezFundingGap === "number" &&
                route.rezFundingGap <= 3) ||
              input.playerView.servers.some(
                (server) => server.id === serverId && server.ice.length < 3,
              ));
          return [
            {
              kind: "generic",
              defenseId: `install:${serverId}:${candidate.actionId}`,
              serverId,
              phase: boundRemoteProtectionParent
                ? ("install_defense_support" as const)
                : ("install_ice" as const),
              sourceDefinitionIds: [candidate.sourceDefinitionId],
              actionIds: [candidate.actionId],
              ...(boundRemoteProtectionParent?.need
                ? {
                    parentKind: "remote" as const,
                    parentProjectId: boundRemoteProtectionParent.projectId,
                    parentNeedId: boundRemoteProtectionParent.need.needId,
                    sourceCardInstanceId: candidate.sourceCardInstanceId,
                  }
                : {}),
              urgent:
                terminalCentralInstallIsImmediatelyRelevant ||
                visibleAgendaExposure,
              ...(visibleAgendaExposureDefense
                ? { visibleAgendaExposureDefense: true as const }
                : {}),
              ...(centralPressure ? { centralPressure } : {}),
              ...(centralPressure === undefined &&
              route.progressKind === "scoreline_central_tax_allocation"
                ? { centralPressure: "material" as const }
                : {}),
              immediateInstallSupport:
                route.disposition === "productive" &&
                route.progressKind === "staged_central_defense" &&
                route.rezFundingGap > 0 &&
                corpVisibleHandHasActionIceRezSupport(input),
              ...(centralPair ? { centralPair } : {}),
              installRoute: route,
              value:
                route.progressKind === "engine_certified_access"
                  ? 12
                  : route.progressKind === "funded_structured_central_defense"
                    ? 11
                    : route.progressKind === "scoreline_central_tax_allocation"
                      ? 10
                      : route.progressKind === "score_material_capacity_release"
                        ? 10
                        : route.progressKind ===
                            "agenda_capacity_defense_conversion"
                          ? 10
                          : route.progressKind === "staged_central_defense"
                            ? 9
                            : 1,
              evidenceCode:
                route.disposition === "funding_only"
                  ? `corp_defense_exact_route_funding_required:${serverId}:${candidate.actionId}`
                  : route.progressKind === "scoreline_central_tax_allocation"
                    ? `corp_scoreline_central_tax_allocation:${serverId}:${candidate.actionId}`
                    : route.progressKind === "score_material_capacity_release"
                      ? `corp_score_material_capacity_release:${serverId}:${candidate.actionId}`
                      : route.progressKind ===
                          "agenda_capacity_defense_conversion"
                        ? `corp_agenda_capacity_defense_conversion:${serverId}:${candidate.actionId}`
                        : route.progressKind === "staged_central_defense"
                          ? `corp_staged_central_defense:${serverId}:${candidate.actionId}:rez_gap_${route.rezFundingGap}`
                          : visibleAgendaExposureDefense
                            ? "engine_certified_visible_agenda_exposure_defense"
                            : "engine_certified_global_defense_access_probability_reduced",
            },
          ];
        }
        if (candidate.semanticActionType === "corp_window.rez") {
          return buildCorpRezDefenseSignals(
            input,
            candidate,
            scoreProjects,
            ambushes,
            centralDefenseAllocation,
          );
        }
        if (candidate.semanticActionType === "corp_window.decline_rez") {
          return [
            {
              kind: "generic",
              defenseId: `decline-rez:${candidate.actionId}`,
              serverId: input.playerView.run?.attackedServerId ?? "unknown",
              phase: "decline_rez" as const,
              sourceDefinitionIds: [],
              actionIds: [candidate.actionId],
              urgent: false,
              value: 0,
              evidenceCode: "visible_rez_window_decline",
            },
          ];
        }
        if (
          candidate.actionType === "continue_run" &&
          input.playerView.timingPoint === "run.encounter_ice" &&
          input.legalActions.some(
            (action) =>
              action.actionId === candidate.actionId &&
              action.side === "corp" &&
              action.source === "game_rule",
          )
        ) {
          return [
            {
              kind: "generic",
              defenseId: `pass-encounter:${candidate.actionId}`,
              serverId: input.playerView.run!.attackedServerId,
              phase: "pass_encounter" as const,
              sourceDefinitionIds: [],
              actionIds: [candidate.actionId],
              urgent: true,
              value: 0,
              evidenceCode: "corp_paid_encounter_window_pass",
            },
          ];
        }
        if (
          candidate.actionType === "activated_card_ability" ||
          candidate.actionType === "trigger_ability" ||
          candidate.semanticActionType === "card_ability.trigger" ||
          candidate.semanticActionType === "run.end_by_corp"
        ) {
          const assessment = corpRunDefenseAbilityAssessment(input, candidate);
          if (assessment?.productive) {
            return [
              {
                kind: "generic",
                defenseId: `activate-run-defense:${candidate.actionId}`,
                serverId: assessment.serverId,
                phase: "activate_run_defense" as const,
                sourceDefinitionIds: candidate.sourceDefinitionId
                  ? [candidate.sourceDefinitionId]
                  : [],
                actionIds: [candidate.actionId],
                urgent: true,
                value: assessment.value,
                evidenceCode: assessment.evidenceCode,
              },
            ];
          }
        }
        return [];
      }),
      ...selectedScoreProtectionSignals,
      ...[
        corpIceRezPaymentChoiceSignal(input, candidates),
        corpRezSubtypeChoiceSignal(input, candidates),
        corpTraceStartBoostSignal(input, candidates),
        corpEncounterAugmentationSignal(input, candidates),
        corpRootToHqSignal(input, candidates),
        corpSuccessfulRunIceStrainSignal(input, candidates),
        corpSuccessfulRunGripShuffleSignal(input, candidates),
        corpMaintenancePairStrainRepairSignal(input, candidates),
        corpStartSubtypeStrainRepairSignal(input, candidates),
        corpMaintenanceChoiceSignal(input, candidates),
        corpIceReserveChoiceSignal(input, candidates),
      ].filter((s): s is CorpGenericDefenseSignal => s !== undefined),
      ...corpRestrictedRezDefenseSignals(input, scoreProjects),
      ...defenseDrawSignals,
      ...consumedDefenseDrawSignals,
      ...(agendaPurgeDefenseChoice ? [agendaPurgeDefenseChoice] : []),
      ...(runRedirectDefenseChoice ? [runRedirectDefenseChoice] : []),
      ...[
        corpRezOrTrashDefenseChoiceSignal(input, candidates, scoreProjects),
        temporaryNamedIceRezSignal(input, candidates),
      ].filter(
        (signal): signal is CorpGenericDefenseSignal => signal !== undefined,
      ),
      ...corpProgramTrashDefenseSignals(input, candidates),
      ...corpInstalledBreakerCounterSignals(input, candidates),
      ...corpTraceHardwareTrashDefenseSignals(input, candidates),
      ...corpSysopRootSupportSignals(input, candidates),
      ...corpSubroutineModeDefenseSignals(input, candidates),
      ...corpPaidRunSubroutineDefenseSignals(input, candidates),
      ...corpPaidBreakCountertraceSignals(input, candidates),
      ...markerOrderSignals(input, candidates),
      ...corpAardvarkInterceptionSignals(input, candidates),
      ...corpCriticalPathChoiceSignal(input, candidates),
      ...runnerBadPublicityDefenseSignal(input, candidates),
      ...corpIceProtectionAndRecoverySignals(input, candidates),
      ...corpScoredIceInstallDefenseSignals(input, candidates),
      ...candidates.flatMap((candidate) => {
        const assessed = assessPaidFortIceStrength(
          input, candidate, scoreProjects, centralDefenseAllocation,
        );
        return assessed?.signal ? [assessed.signal] : [];
      }),
    ]);
  const genuineCurrentDefenseThreat = mergedDefenseNeeds.some(
    (signal) =>
      signal.kind === "generic" &&
      signal.urgent &&
      (signal.phase === "activate_run_defense" ||
        (signal.phase === "rez_response" &&
          signal.rezWindowVerdict === "productive")),
  );
  const preserve = genuineCurrentDefenseThreat
    ? accessInsteadOfIce(input, mergedDefenseNeeds)
    : undefined;
  const defenseNeeds: CorpCorePlanDomain["defenseNeeds"] =
    mergedDefenseNeeds.map((signal) =>
      signal.kind === "generic" && signal.phase === "decline_rez"
        ? {
            ...signal,
            urgent: genuineCurrentDefenseThreat,
            ...(preserve
              ? { rezWindowVerdict: "productive" as const, value: 2 }
              : {}),
            evidenceCode: preserve
              ? `corp_preserve_conditional_access:${preserve.source}:credits_${preserve.price}`
              : genuineCurrentDefenseThreat
                ? "visible_rez_window_decline_with_genuine_defense_threat"
                : [
                    "visible_rez_window_decline_without_defense_threat",
                    ...mergedDefenseNeeds.flatMap((need) =>
                      need.kind === "generic" &&
                      need.phase === "rez_response" &&
                      need.rezWindowVerdict === "nonproductive" &&
                      (need.rezReserveAssessment?.opportunity.reason ===
                        "funded_alternative_protection" ||
                        need.rezReserveAssessment?.opportunity.reason ===
                          "assessment_unknown" ||
                        need.rezReserveAssessment?.opportunity.reason ===
                          "defer_empty_fort" ||
                        need.rezReserveAssessment?.opportunity.reason ===
                          "cheaper_inner_stop" ||
                        need.rezReserveAssessment?.opportunity.reason ===
                          "terminal_access_unchanged")
                        ? [need.evidenceCode]
                        : [],
                    ),
                  ].join(";"),
          }
        : signal,
    );
  defenseNeeds.push(
    ...corpIceInstallCostSupportSignals(input, candidates, defenseNeeds),
  );
  return { defenseNeeds };
}

export function buildCorpDefenseProtectionSignals({
  newScoreFortFor,
  scoreProjects: initialScoreProjects,
  resources,
  drawObservations,
  compareOrders,
  input,
  residentScoreAgendaInstanceId,
  candidates,
  centralDefenseAllocation,
  previous,
  residentDrawAttempt,
  eventDrawAttempted,
  currentTurnKey,
  defenseDrawAttemptConsumed,
}: {
  scoreProjects: readonly CorpScoreProjectSignal[];
  newScoreFortFor?: string;
  resources?: import("../../plans/corp-resource-probe").CorpResourceObserver;
  drawObservations?: import("../../runtime/corp-economy/corp-defensive-draw").CorpScoreDrawObservation[];
  compareOrders?: boolean;
  input: AiDecisionInput;
  residentScoreAgendaInstanceId: string | undefined;
  candidates: readonly ActionSemanticCandidate[];
  centralDefenseAllocation: CorpCentralDefenseAllocation | undefined;
  previous: ResidentPlanPortfolio | undefined;
  residentDrawAttempt: ReturnType<typeof corpResidentDefenseDrawAttempt>;
  eventDrawAttempted: boolean;
  currentTurnKey: string;
  defenseDrawAttemptConsumed: boolean;
}) {
  const scoreProjects = initialScoreProjects.map((project) => ({ ...project }));
  const scoreProtectionProjects = scoreProjects
    .filter(
      (project) =>
        project.terminalDefense === undefined &&
        // Score has already certified the last executable winning window.
        // An ordinary protection scan must not add a funding detour that
        // consumes that window's required advance clicks.
        !(
          project.lastDrawScoreSurvival &&
          project.terminalScore &&
          project.feasible
        ) &&
        !(
          project.routeAssessment ===
            "corp_resident_score_parent_dominates_sibling_route" ||
          project.routeAssessment ===
            "corp_ready_score_sibling_dominates_preparation"
        ) &&
        project.protectionNeed !== undefined &&
        !corpScoreHorizonCertificationIsCurrent(input, project) &&
        (!corpScoreProtectionIsSatisfied(input, project) ||
          corpScoreProjectNeedsProtectionMaturity(project)) &&
        !(
          project.phase === "install_agenda" &&
          project.agendaInstanceId === residentScoreAgendaInstanceId &&
          project.serverId !== undefined &&
          project.serverId !== "new_remote" &&
          corpRemoteHasBoundedStagedIce(
            input,
            project.serverId,
            project.agendaPoints,
            corpScoreRemainingAdvancementClicks(input, project),
          )
        ),
    )
    .sort(compareCorpScoreProtectionProjects);
  // One portfolio delegates one protection need. In the alternative
  // portfolio examine the requested project first, even with multiple
  // agendas in HQ. Keep the resident-project veto and every route check.
  if (newScoreFortFor) {
    const index = scoreProtectionProjects.findIndex(
      (p) =>
        p.phase === "install_agenda" &&
        p.agendaInstanceId === newScoreFortFor &&
        p.serverId === "new_remote",
    );
    if (index > 0)
      scoreProtectionProjects.unshift(
        ...scoreProtectionProjects.splice(index, 1),
      );
  }
  const scoreProtectionRouteScans = scoreProtectionProjects.map((project) => ({
    project,
    scan: corpScoreProtectionInstallRouteScan(
      input,
      candidates,
      project,
      resources?.route,
    ),
  }));
  if (resources) {
    for (const { project, scan } of scoreProtectionRouteScans) {
      const state = scan.directInstallRouteState;
      resources.scan(
        project,
        state.knowledge === "unknown" ? "unknown" : state.disposition,
        scan.fundingGap,
      );
    }
  }
  const allocationOffers =
    resources || compareOrders
      ? observeCorpAllocationOffers(
          input,
          candidates,
          centralDefenseAllocation,
          scoreProtectionRouteScans,
          (actionId, fort, assessment) =>
            resources?.initialCenter(
              actionId,
              fort,
              assessment,
              initialScoreProjects,
            ),
        )
      : undefined;
  if (allocationOffers) resources?.beforeSelection(allocationOffers);
  const hasResidentScoreProtectionProject = scoreProtectionProjects.some(
    (project) =>
      project.serverId !== undefined &&
      project.serverId !== "new_remote" &&
      project.phase !== "install_agenda" &&
      project.feasible,
  );
  for (const { project, scan } of scoreProtectionRouteScans) {
    // A future agenda in a not-yet-created remote must not preempt an
    // existing, resident score project. Without a resident project it remains
    // a valid score-protection route in its own right.
    if (
      project.serverId === "new_remote" &&
      hasResidentScoreProtectionProject
    ) {
      continue;
    }
    if (
      !corpScoreHasCurrentContestedInstallAdmission(input, project) &&
      (project.fundingGap ?? 0) === 0 &&
      scan.fundingGap !== undefined &&
      scan.fundingGap > 0
    ) {
      project.fundingGap = scan.fundingGap;
      project.routeAssessment = "corp_score_protection_funding_gap";
      project.evidenceCode = `corp_score_protection_funding_gap:${project.serverId ?? "unbound"}:${scan.fundingGap}`;
    }
  }
  for (const project of scoreProjects) {
    const milestone = corpScoreFundingMilestone(
      project,
      input.playerView.own.credits,
    );
    if (milestone) project.fundingMilestone = milestone;
    else delete project.fundingMilestone;
  }
  const coherentScoreHandConversionAvailable =
    input.playerView.own.clicks >= 3 &&
    scoreProjects.some(
      (project) =>
        project.phase === "install_agenda" &&
        project.actionIds?.some((actionId) => {
          const action = input.legalActions.find(
            (legalAction) => legalAction.actionId === actionId,
          );
          const sourceCard = input.playerView.own.gripOrHq.find(
            (card) => card.instanceId === action?.source,
          );
          return (
            action?.type === "install_card" &&
            action.expiresAtStateVersion === input.playerView.stateVersion &&
            sourceCard?.known === true &&
            sourceCard.type === "agenda"
          );
        }) === true,
    );
  const exactExecutableScoreProjectAvailable = scoreProjects.some(
    (project) =>
      project.feasible &&
      project.actionIds?.some((actionId) =>
        input.legalActions.some(
          (action) =>
            action.actionId === actionId &&
            action.expiresAtStateVersion === input.playerView.stateVersion,
        ),
      ) === true,
  );
  const scorePlanPrecedesRedundantCapacityDefense = (
    serverId: "hq" | "rd",
  ): boolean => {
    if (
      !coherentScoreHandConversionAvailable &&
      !exactExecutableScoreProjectAvailable
    )
      return false;
    const server = input.playerView.servers.find((s) => s.id === serverId);
    if (!server?.ice.length) return false;
    // An active, Engine-quoted layer preserves the existing score-versus-
    // capacity tradeoff. This asserts a paid defense contribution, not a
    // guaranteed stop. Unrezzed, unfunded material supplies no such fact.
    const activeDefenseContribution = server.ice.some((ice) => {
      const quote = ice.effectiveRunQuote;
      if (
        !ice.rezzed ||
        !quote ||
        quote.iceInstanceId !== ice.instanceId ||
        quote.iceDefinitionId !== ice.definitionId ||
        (quote.subroutines.length === 0 &&
          !quote.conditionalEncounterEffects?.length)
      )
        return false;
      const profile = visibleCorpIceDefenseProfile(ice, quote.subroutines);
      return (
        profile.hasImmediateStop ||
        profile.hasMeaningfulTaxOrDamage ||
        profile.hasEncounterDisruption
      );
    });
    if (activeDefenseContribution) return true;
    const protection = assessGlobalDefenseEntrance(input, server);
    return (
      protection.knowledge === "known" &&
      protection.fundedProtection &&
      protection.protection.runnerAccessSuccessProbability.numerator === 0
    );
  };
  const agendaCapacityDefenseConversionAvailable = candidates.some(
    (candidate) => {
      if (!candidateIsVisibleCorpIceInstall(input, candidate)) return false;
      const serverId = candidateTargetIds(candidate).find(
        isCorpInstallServerId,
      );
      if (serverId !== "hq" && serverId !== "rd") return false;
      if (scorePlanPrecedesRedundantCapacityDefense(serverId)) return false;
      return (
        corpGlobalDefenseInstallRoute(
          input,
          candidate,
          serverId,
          centralDefenseAllocation,
          CORP_DEFENSE_DOMAIN_SIGNAL_FACTS,
        )?.progressKind === "agenda_capacity_defense_conversion"
      );
    },
  );
  const selectedCentralDirectInstallRouteState =
    corpSelectedCentralDirectInstallRouteState(
      input,
      candidates,
      centralDefenseAllocation,
    );
  const fundingWindow = capacityFundingWindow(input, scoreProjects);
  const selectedScoreProtectionSignals: CorpDefenseSignal[] =
    scoreProjects.flatMap((project) => {
      const defense = project.terminalDefense;
      const install = defense?.install;
      return defense && install
        ? [
            {
              kind: "score_protection_terminal_install" as const,
              defenseId: `terminal-protection:${project.projectId}:${install.actionId}`,
              serverId: defense.serverId,
              phase:
                install.placement === "ice"
                  ? ("install_ice" as const)
                  : ("install_defense_support" as const),
              parentProjectId: project.projectId,
              parentNeedId: defense.need.needId,
              delegatedPriorityClass: corpScorePriorityClass(project),
              actionId: install.actionId,
              sourceCardInstanceId: install.sourceCardInstanceId,
              sourceDefinitionId: install.sourceDefinitionId,
              evidenceCode: project.evidenceCode,
            },
          ]
        : [];
    });
  for (const { project, scan } of scoreProtectionRouteScans) {
    if (
      project.serverId === "new_remote" &&
      hasResidentScoreProtectionProject
    ) {
      resources?.examine(project, "resident_project");
      continue;
    }
    if (
      project.feasible &&
      project.phase === "install_agenda" &&
      project.uncertainty?.currentActionScope === "exact_install_only" &&
      (project.fundingGap ?? 0) === 0
    ) {
      resources?.examine(project, "direct_install_only");
      continue;
    }
    resources?.examine(project, "examined");
    // A tax on a hypothetical empty server is measured against the
    // best available destination for this agenda, not an empty board.
    // Keep an actual stop or an improvement that pays for its extra cost.
    const routes = scan.productiveRoutes.filter(({ projection }) => {
      if (
        input.profileId !== "corp-maestro-v0.1-hard" ||
        project.serverId !== "new_remote" ||
        project.phase !== "install_agenda" ||
        projection.effect !== "progress" ||
        !project.agendaInstanceId
      )
        return true;
      const next = projection.after.protection;
      if (
        next.runnerAccessSuccessProbability.numerator !==
        next.runnerAccessSuccessProbability.denominator
      )
        return true;
      return !scoreProjects.some((p) => {
        if (
          p.phase !== "install_agenda" ||
          p.agendaInstanceId !== project.agendaInstanceId ||
          !p.serverId ||
          !isRemoteServerId(p.serverId) ||
          !input.playerView.servers.some(
            (s) =>
              s.id === p.serverId &&
              remoteCapacity(input.playerView, s) === "vacant" &&
              s.ice.length,
          ) ||
          p.routeAssessment ===
            "corp_recently_compromised_score_remote_requires_reprotection"
        )
          return false;
        const quote = p.protectionNeed?.agendaInstallProtection;
        const old = quote?.assessment;
        if (
          !quote ||
          quote.observedAtStateVersion !== input.playerView.stateVersion ||
          old?.knowledge !== "known" ||
          old.rezSearchIncomplete ||
          !old.preservesHardClickReserve ||
          !old.preservesScoreCreditReserve ||
          old.totalSelectedAgendaPointCost
        )
          return false;
        const extraCost =
          knownExactInstallRouteCreditCost(projection) -
          old.totalSelectedRezCost;
        const extraTax =
          old.protection.runnerCreditsRemainingOnBestAccessPath -
          next.runnerCreditsRemainingOnBestAccessPath;
        return old.fundedProtection || extraTax <= extraCost;
      });
    });
    if (scan.productiveRoutes.length && !routes.length) continue;
    if (routes.length > 0) {
      selectedScoreProtectionSignals.push(
        ...routes.map(({ candidate, projection }) => ({
          kind: "score_protection_install" as const,
          defenseId: `score-protection-install:${project.projectId}:${candidate.actionId}`,
          serverId: projection.targetServerId,
          phase: "install_ice" as const,
          parentProjectId: project.projectId,
          parentNeedId: project.protectionNeed!.needId,
          delegatedPriorityClass: corpScorePriorityClass(project),
          actionId: candidate.actionId,
          sourceCardInstanceId: projection.sourceCardInstanceId,
          sourceDefinitionId: projection.sourceDefinitionId,
          effect: projection.effect,
          runnerAccessSuccessProbability:
            projection.after.protection.runnerAccessSuccessProbability,
          totalInstallAndRezCredits:
            knownExactInstallRouteCreditCost(projection),
          projection,
          evidenceCode: `score_protection_${projection.effect}:${project.projectId}:${projection.targetServerId}`,
        })),
      );
      break;
    }
    // Rank within this one delegated need. Price cannot prove that two ICE
    // have interchangeable effects on the runner or future scoring windows.
    const staging = candidates
      .flatMap(
        (candidate) =>
          corpScoreProtectionStagingInstallSignal(
            input,
            candidate,
            project,
            scan,
            candidates,
            centralDefenseAllocation,
          ) ?? [],
      )
      .sort(
        (left, right) =>
          left.totalCredits - right.totalCredits ||
          technicalIdCompare(left.signal.actionId, right.signal.actionId),
      );
    if (staging.length > 0) {
      selectedScoreProtectionSignals.push(
        ...staging.map(({ signal }) => signal),
      );
      break;
    }
    const protectionNeed = project.protectionNeed;
    if (!protectionNeed || project.capacityDevelopment || fundingWindow) continue;
    const drawSignals: CorpDefenseSignal[] = candidates.flatMap((candidate) => {
      if (!corpDefenseCandidateProjectsCardDraw(candidate)) return [];
      // The exact draw need and admission own follow-up capacity, including
      // a bounded overflow that a subsequent ICE installation can release.
      // Rejecting an operation here would bypass its net source consumption.
      const action = input.legalActions.find(
        (legalAction) => legalAction.actionId === candidate.actionId,
      );
      if (!action) return [];
      const clickCost = candidate.costProfile.clickCost;
      const cardsDrawn = candidate.economyProjection?.cardsDrawn;
      const netHandDelta = candidate.economyProjection?.netHandDelta;
      const drawActionProjection = exactCurrentBasicCorpDrawCandidate(
        input,
        candidate,
      )
        ? ({
            knowledge: "known" as const,
            actionId: candidate.actionId,
            observedAtStateVersion: input.playerView.stateVersion,
            clickCost: 1,
            cardsDrawn: 1,
            netHandDelta: 1,
          } as const)
        : Number.isSafeInteger(clickCost) &&
            (clickCost ?? -1) >= 0 &&
            Number.isSafeInteger(cardsDrawn) &&
            (cardsDrawn ?? 0) > 0 &&
            Number.isSafeInteger(netHandDelta) &&
            (netHandDelta ?? -1) >= 0
          ? ({
              knowledge: "known" as const,
              actionId: candidate.actionId,
              observedAtStateVersion: input.playerView.stateVersion,
              clickCost: clickCost!,
              cardsDrawn: cardsDrawn!,
              netHandDelta: netHandDelta!,
            } as const)
          : ({ knowledge: "unknown" as const } as const);
      const deterministicParentContinuationActionId =
        project.phase === "advance_agenda" &&
        corpTurnCommitmentContainsExactAgendaAdvance(previous, project)
          ? project.actionIds?.find((actionId) =>
              input.legalActions.some(
                (legalAction) =>
                  legalAction.actionId === actionId &&
                  legalAction.type === "advance_card" &&
                  legalAction.expiresAtStateVersion ===
                    input.playerView.stateVersion,
              ),
            )
          : undefined;
      const need = corpMissingConcreteScoreDefenseDrawNeed(
        {
          input,
          action,
          protectionNeed,
          directInstallRouteState: scan.directInstallRouteState,
          drawActionProjection,
          agendaCapacityDefenseConversionAvailable,
          ...(deterministicParentContinuationActionId
            ? {
                deterministicParentContinuationActionId,
              }
            : {}),
          attemptState: {
            residentAttemptedThisTurn: residentDrawAttempt !== undefined,
            eventTailAttemptedThisTurn: eventDrawAttempted,
          },
        },
        drawObservations,
      );
      if (!need) return [];
      return [
        {
          kind: "score_protection_draw",
          defenseId: need.needId,
          serverId: need.serverId,
          phase: "draw_for_ice",
          parentProjectId: need.parentProjectId,
          parentNeedId: protectionNeed.needId,
          delegatedPriorityClass: corpScorePriorityClass(project),
          actionId: candidate.actionId,
          cleanupReplacementDraw: need.cleanupReplacementDraw,
          drawAttemptState: {
            turnKey: currentTurnKey,
            remainingAttempts: 1,
          },
          evidenceCode: `score_plan_requires_effective_ice_draw:${need.parentProjectId}:${need.serverId}`,
        },
      ];
    });
    if (drawSignals.length > 0) {
      selectedScoreProtectionSignals.push(...drawSignals);
      break;
    }
  }
  const protectedExit = hasProtectedHqExit(
    input,
    scoreProjects,
    soleExposedHqAgenda(input, centralDefenseAllocation),
  );
  const terminalRezReserveSignals = corpTerminalCentralRezReserveSignals(
    input,
    centralDefenseAllocation,
    candidates,
    scoreProjects,
  ).filter((need) => need.serverId !== "hq" || !protectedExit);
  const terminalRezPreparations = terminalRezReserveSignals.flatMap((need) =>
    need.targetIceInstanceId && need.rezReserveNeed
      ? corpRestrictedRezPreparationCandidates(input, candidates, {
          targetIceInstanceId: need.targetIceInstanceId,
          targetServerId: need.serverId,
          requiredRezCredits: need.rezReserveNeed.requiredCredits,
        })
      : [],
  );
  const optionalStartDrawTaken =
    corpOptionalStartDrawTakenInEventTailThisTurn(input);
  const defenseDrawSignals: CorpDefenseSignal[] = candidates.flatMap(
    (candidate) => {
      if (defenseDrawAttemptConsumed || optionalStartDrawTaken) return [];
      if (!corpDefenseCandidateProjectsCardDraw(candidate)) return [];
      const action = input.legalActions.find(
        (legalAction) => legalAction.actionId === candidate.actionId,
      );
      if (!action) return [];
      const need = corpMissingConcreteDefenseDrawNeed(
        input,
        action,
        undefined,
        centralDefenseAllocation,
        selectedCentralDirectInstallRouteState,
        terminalRezPreparations,
      );
      // In the reviewed single-ICE list a speculative search for another
      // copy cannot claim the draw. Current direct defense is still evaluated.
      if (!need || corpFastAdvanceRace(input)) return [];
      // An unknown ICE draw must not spend the last clicks of a funded
      // closeout. A conversion from HQ also has to preserve central cash.
      // Direct Defense routes stay in the comparison.
      if (
        scoreProjects.some((project) => {
          const { phase, agendaInstanceId, serverId } = project;
          const advancing = phase === "advance_agenda";
          const converting = input.profileId === "corp-maestro-v0.1-hard" &&
            (phase === "install_agenda" || phase === "convert_agenda");
          if ((!advancing && !converting) || !project.feasible ||
              !project.sameTurnCloseout || !project.sameTurnConversionResourceCost)
            return false;
          const cost = scoreQuotedResourceCost(project, input);
          const { own, servers, stateVersion } = input.playerView;
          if (!cost || cost.clicks > own.clicks || cost.clicks <= need.remainingActionCapacity)
            return false;
          const reserve = advancing ? 0 : corpFundedCentralProtectionReserve(input, agendaInstanceId);
          if (cost.credits + reserve > own.credits) return false;
          if (phase === "convert_agenda" && !servers.some(site =>
              site.id === serverId && site.root.some(card =>
                card.type === "agenda" && card.instanceId === agendaInstanceId)))
            return false;
          return input.legalActions.some((head) => {
            if (head.expiresAtStateVersion !== stateVersion ||
                !project.actionIds?.includes(head.actionId)) return false;
            if (advancing) return head.type === "advance_card" && head.source === agendaInstanceId;
            if (phase === "install_agenda") return head.type === "install_card" &&
              head.source === agendaInstanceId && head.payload?.serverId === serverId;
            return true;
          });
        })
      )
        return [];
      // The exact funded winning install removes this draw's agenda target
      // without increasing total exposure. Drawing unknown protection for the
      // vacated central is no longer an independent survival obligation.
      if (
        scoreProjects.some((project) => {
          const comparison = project.agendaWindowComparison;
          return (
            (project.terminalScore || project.safekeeping !== undefined) &&
            corpScoreHasCurrentContestedInstallAdmission(input, project) &&
            comparison?.knowledge === "known" &&
            comparison.before.servers.some(
              (server) =>
                server.serverId === need.serverId && server.maximumPoints > 0,
            ) &&
            !comparison.after.servers.some(
              (server) =>
                server.serverId === need.serverId && server.maximumPoints > 0,
            )
          );
        })
      )
        return [];
      return [
        {
          kind: "generic",
          defenseId: `draw-for-ice:${need.serverId}`,
          serverId: need.serverId,
          phase: "draw_for_ice" as const,
          sourceDefinitionIds: [],
          actionIds: [candidate.actionId],
          urgent: need.urgent,
          centralPressure: need.centralPressure,
          value: need.planValue,
          evidenceCode: `corp_missing_concrete_defense_draw:${need.serverId}`,
          drawAttemptState: {
            turnKey: currentTurnKey,
            remainingAttempts: 1,
          },
        },
      ];
    },
  );
  const exactScoreProtectionInstallActionIds = new Set(
    selectedScoreProtectionSignals.flatMap((signal) =>
      signal.kind === "score_protection_terminal_install" ||
      signal.kind === "score_protection_install" ||
      signal.kind === "score_protection_staging_install"
        ? [signal.actionId]
        : [],
    ),
  );
  return {
    allocationOffers,
    scoreProjects,
    terminalRezReserveSignals,
    exactScoreProtectionInstallActionIds,
    selectedScoreProtectionSignals,
    scorePlanPrecedesRedundantCapacityDefense,
    scoreProtectionProjects,
    exactExecutableScoreProjectAvailable,
    defenseDrawSignals,
  };
}

export function prepareCorpDefenseDiscovery({
  input,
  previous,
  candidates,
}: {
  input: AiDecisionInput;
  previous: ResidentPlanPortfolio | undefined;
  candidates: readonly ActionSemanticCandidate[];
}) {
  const currentTurnKey = turnKey(input);
  const centralDefenseHqHoldState = corpResidentCentralDefenseHqHoldState(
    previous,
    input,
  );
  const centralDefenseHqHoldCadence = centralDefenseHqHoldState.cadence;
  const centralDefenseHqHoldSelection = centralDefenseHqHoldState.selection;
  const centralDefenseAllocation = allocateCorpCentralDefenseFromAiFacts({
    input,
    hqHoldCadence: centralDefenseHqHoldCadence,
  });
  const agendaPurgeDefenseChoice = corpAgendaPurgeDefenseChoiceSignal(
    input,
    candidates,
    centralDefenseAllocation,
  );
  const residentDrawAttempt = corpResidentDefenseDrawAttempt(previous, input);
  const eventDrawAttempted =
    corpOptionalDrawAttemptedInEventTailThisTurn(input);
  const defenseDrawAttemptConsumed =
    residentDrawAttempt !== undefined || eventDrawAttempted;
  const consumedDefenseDrawSignals: CorpDefenseSignal[] =
    defenseDrawAttemptConsumed
      ? [
          {
            kind: "generic",
            defenseId: `optional-draw-attempt:${currentTurnKey}`,
            serverId: residentDrawAttempt?.serverId ?? "unknown",
            phase: "draw_for_ice",
            sourceDefinitionIds: [],
            actionIds: [],
            urgent: false,
            value: 0,
            evidenceCode:
              residentDrawAttempt !== undefined
                ? "corp_optional_defense_draw_attempt_resident"
                : "corp_optional_defense_draw_attempt_event_validation",
            drawAttemptState: {
              turnKey: currentTurnKey,
              remainingAttempts: 0,
              selectedAtStateVersion:
                residentDrawAttempt?.selectedAtStateVersion ??
                Math.max(0, input.playerView.stateVersion - 1),
            },
          },
        ]
      : [];
  return {
    centralDefenseAllocation,
    residentDrawAttempt,
    eventDrawAttempted,
    currentTurnKey,
    defenseDrawAttemptConsumed,
    consumedDefenseDrawSignals,
    agendaPurgeDefenseChoice,
    centralDefenseHqHoldCadence,
    centralDefenseHqHoldSelection,
  };
}
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
