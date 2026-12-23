import { runnerDevelopmentRunAccessServices } from "../../run-analysis/runner-development-run-access";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { PlanFirstLiveDependencies } from "./contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import {
  prepareRunnerHandCards,
  type RunnerHandDevelopmentEvaluation,
} from "../../runner/hand-development/hand-development-evaluation";
import type { RunnerRigDemandProjection } from "../../runner/rig-demand/runner-rig-demand-projection";
import { runnerRestrictedProgramInstallSequenceSignals } from "../../runner/hand-development/development-restricted-sequence";
import {
  reassessActiveInformationRunParent,
  activeRunRootPlan,
} from "../../runner/run-window/run-window-origin";
import {
  runnerRunRiskContractReassessment,
  runnerRunWindowActionAssessments,
} from "../../runner/run-window/run-window-assessment";
import { runnerExposeInformationSignals } from "../../runner/expose-information/expose-information-signals";
import { runnerDiscardChoicePlanBinding } from "../../runner/defense-recovery/runner-discard-choice-plan";
import { projectInternalRunnerRunActions } from "../../actions/run-action-projection";
import {
  type RunnerDecisionFacts,
  type RunnerDomainContext,
  prepareRunnerDomain,
  discoverRunnerCoverageForFrame,
} from "./runner-domain";
import { runnerEconomyHandFacts } from "../../runner-economy-posture";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { bindRunnerCoverageSearchProgramTrashSacrifices } from "../../runner/rig-coverage/coverage-bindings";
import {
  runnerCoverageRigDemandInputsComplete,
  buildRunnerRigDemandProjectionForCoverage,
} from "../runner-rig-demand-adapter";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { bindRunnerCoverageRepairPreparations } from "../../runner/rig-coverage/maintenance-breaker-repair";
import { runnerActionDispositions } from "./runner-dispositions";
import { turnKey } from "../runtime-identifiers";
import type { AiDecisionInputWithDeckCapabilities } from "../ai-decision-input";
import type { RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";
import {
  type TransientPlanSignal,
  TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
} from "../../plans/transient-plan-signals";

export function runnerContext(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  dependencies: PlanFirstLiveDependencies,
  previous: ResidentPlanPortfolio | undefined,
): PlanSchedulerContext {
  const deckCapabilities = dependencies.deckCapabilitiesForInput(input);
  const strategicIntent = dependencies.runnerStrategicIntentForInput(
    input,
    deckCapabilities,
  );
  const factsInput = { input, strategicIntent, deckCapabilities };
  const runInput = { ...factsInput, actionCandidates: candidates };
  const projections = projectInternalRunnerRunActions(runInput);
  const runAccessInstallations = runnerDevelopmentRunAccessServices(
    runInput,
    projections,
  );
  const handCards = prepareRunnerHandCards(runInput);
  const evaluateHandDevelopment = (
    rigDemandProjection?: RunnerRigDemandProjection,
  ) =>
    dependencies
      .evaluateRunnerHandDevelopment(
        {
          ...runInput,
          runAccessInstallations,
          ...(rigDemandProjection ? { rigDemandProjection } : {}),
        },
        handCards,
      )
      .map((evaluation) => {
        if (!evaluation.legalActionId) return evaluation;
        const action = input.legalActions.find(
          (candidate) => candidate.actionId === evaluation.legalActionId,
        );
        if (!action) return evaluation;
        const assessment =
          dependencies.runnerProgramInstallTrashAssessmentForAction(
            input,
            action,
          );
        if (
          assessment?.memoryRequired !== true ||
          assessment.canFreeRequiredMemory
        ) {
          return evaluation;
        }
        return {
          ...evaluation,
          availability: "missing_mu" as const,
          strategicFit: "blocked" as const,
          deferReason: "missing_mu" as const,
          evidence: [
            ...evaluation.evidence,
            "runner_program_trash_install_has_no_acceptable_sacrifice",
            ...assessment.evidence,
          ],
        };
      });
  const restrictedProgramInstallSequenceDevelopments =
    runnerRestrictedProgramInstallSequenceSignals(input, candidates, previous);
  const activeRunRoot = reassessActiveInformationRunParent(
    input,
    activeRunRootPlan(previous, input),
  );
  const runRiskReassessment = runnerRunRiskContractReassessment(
    input,
    activeRunRoot,
  );
  const exposeInformation = runnerExposeInformationSignals(
    input,
    candidates,
    previous,
  );
  const discardChoiceBinding = runnerDiscardChoicePlanBinding({
    input,
    candidates,
    ...(dependencies.discardKeepScore
      ? { discardKeepScore: dependencies.discardKeepScore }
      : {}),
  });
  const assessProgramInstallTarget =
    dependencies.runnerProgramInstallTrashAssessmentForCard;
  function factsForHand(
    handDevelopment: RunnerHandDevelopmentEvaluation[],
    previousFacts?: RunnerDecisionFacts,
  ): RunnerDecisionFacts {
    if (previousFacts?.handDevelopment === handDevelopment)
      return previousFacts;
    const economyKey = JSON.stringify(runnerEconomyHandFacts(handDevelopment));
    if (previousFacts?.economyKey === economyKey) {
      return { ...previousFacts, handDevelopment };
    }
    const economy = dependencies.buildRunnerEconomyPosture({
      ...factsInput,
      handDevelopmentEvaluations: handDevelopment,
    });
    const runTargets = dependencies.evaluateRunnerRunTargets(
      { ...runInput, handDevelopmentEvaluations: handDevelopment },
      { projections, economy },
    );
    return { handDevelopment, economyKey, economy, runTargets };
  }
  const domainContext: RunnerDomainContext = {
    ...runInput,
    evaluateInstallOption: (installChoiceOptionId, installMemoryAssessment) => {
      const params = {
        ...runInput,
        runAccessInstallations,
        installChoiceOptionId,
        ...(installMemoryAssessment ? { installMemoryAssessment } : {}),
        ...(rigDemandProjection ? { rigDemandProjection } : {}),
      };
      return dependencies.evaluateRunnerHandDevelopment(
        params,
        prepareRunnerHandCards(params),
      );
    },
    activeRunRoot,
    runRiskReassessment,
    exposeInformation,
    previous,
    discardChoiceBinding,
    restrictedProgramInstallSequenceDevelopments,
    discardKeepScore: dependencies.discardKeepScore,
    assessProgramInstallTarget,
  };

  let initialFacts: RunnerDecisionFacts | undefined;
  let initialDomain: ReturnType<typeof prepareRunnerDomain> | undefined;
  let coverageWithoutRuns: RunnerCoverageGapSignal[] | undefined;
  let rigDemandProjection: RunnerRigDemandProjection | undefined;
  if (runnerRigDemandProjectionInputAvailable(input)) {
    const needsRunFacts =
      projections.some(
        (projection) => projection.projectionStatus === "concrete_target",
      ) || previous?.pendingRunnerCostPenaltySupportOrigin !== undefined;
    let coverageGaps: RunnerCoverageGapSignal[];
    if (!needsRunFacts) {
      coverageWithoutRuns = discoverRunnerCoverageForFrame(domainContext);
      coverageGaps = bindRunnerCoverageSearchProgramTrashSacrifices(
        input,
        { coverageGaps: coverageWithoutRuns },
        assessProgramInstallTarget,
      ).coverageGaps;
    } else {
      initialFacts = factsForHand(evaluateHandDevelopment());
      initialDomain = prepareRunnerDomain(domainContext, initialFacts);
      coverageGaps = initialDomain.coverageGapsForRigDemand();
    }
    if (
      runnerCoverageRigDemandInputsComplete({
        input,
        deckCapabilities,
        coverageGaps,
      })
    ) {
      rigDemandProjection = buildRunnerRigDemandProjectionForCoverage({
        input,
        strategicIntent,
        deckCapabilities,
        coverageGaps,
        rolesForDefinitionId: rolesForDeckDoctrineCard,
      });
    }
  }
  const handDevelopment =
    initialFacts &&
    (!rigDemandProjection || initialFacts.handDevelopment.length === 0)
      ? initialFacts.handDevelopment
      : evaluateHandDevelopment(rigDemandProjection);
  const facts = factsForHand(handDevelopment, initialFacts);
  const { economy, runTargets } = facts;
  const reusableCoverage =
    runTargets === initialFacts?.runTargets
      ? initialDomain?.rawCoverageGaps
      : runTargets.length === 0
        ? coverageWithoutRuns
        : undefined;
  const prepared =
    !rigDemandProjection && initialDomain
      ? initialDomain
      : prepareRunnerDomain(
          domainContext,
          facts,
          rigDemandProjection,
          reusableCoverage,
        );
  const runWindowActionAssessments = runnerRunWindowActionAssessments(
    input,
    candidates,
    runTargets,
    economy,
    dependencies,
    activeRunRoot,
    runRiskReassessment,
  );
  const unboundDomain = bindRunnerCoverageRepairPreparations(
    input,
    prepared.finish(runWindowActionAssessments),
  );
  const domain = bindRunnerCoverageSearchProgramTrashSacrifices(
    input,
    unboundDomain,
    assessProgramInstallTarget,
  );
  const actionDispositions = runnerActionDispositions(
    input,
    candidates,
    domain,
    handDevelopment,
    runTargets,
    dependencies.runnerProgramInstallTrashAssessmentForAction,
  );
  return {
    input,
    actionCandidates: candidates,
    actionDispositions,
    transientSignals: runnerTransientPlanSignals(input, domain),
    turnKey: turnKey(input),
    domain,
  };
}

function runnerRigDemandProjectionInputAvailable(
  input: AiDecisionInput,
): boolean {
  const extended = input as AiDecisionInputWithDeckCapabilities;
  const memoryUsed = input.playerView.own.memoryUsed;
  const memoryLimit = input.playerView.own.memoryLimit;
  return (
    extended.planningStateIdentity !== undefined &&
    typeof memoryUsed === "number" &&
    Number.isSafeInteger(memoryUsed) &&
    memoryUsed >= 0 &&
    typeof memoryLimit === "number" &&
    Number.isSafeInteger(memoryLimit) &&
    memoryLimit >= 0
  );
}

function runnerTransientPlanSignals(
  input: AiDecisionInput,
  domain: RunnerPlanDomain,
): TransientPlanSignal[] {
  const current = {
    schemaVersion: TRANSIENT_PLAN_SIGNAL_SCHEMA_VERSION,
    side: "runner" as const,
    observedAtStateVersion: input.playerView.stateVersion,
  };
  const remoteSignals: TransientPlanSignal[] = domain.remoteContests.flatMap(
    (signal) =>
      signal.marginalValue > 0 &&
      (signal.knownAgendaThreat ||
        signal.terminalPatternThreat ||
        signal.reachable ||
        signal.supportNeedId !== undefined)
        ? [
            {
              ...current,
              signalId: `runner-remote:${signal.contestId}`,
              planModuleId: "runner.contest_remote",
              planDedupeKey: signal.contestId,
              kind:
                signal.knownAgendaThreat || signal.terminalPatternThreat
                  ? "threat"
                  : "goal",
              scope: "tactical",
              evidenceCode: signal.evidenceCode,
              guarantee: signal.knownAgendaThreat
                ? "visible_state_forced"
                : "robust_but_reactive",
              target: { kind: "server", id: signal.serverId },
            },
          ]
        : [],
  );
  const defense = domain.defense;
  const survivalNeedOpen =
    defense.activeTags > 0 ||
    defense.pendingDamage > 0 ||
    defense.damagePreventionNeeded ||
    defense.handSize < defense.minimumHandBuffer ||
    defense.forgoUnsafeRunCapacity ||
    defense.discardChoiceBinding !== undefined ||
    defense.scoreBonusBinding !== undefined ||
    defense.trashShieldInstallActionId !== undefined ||
    defense.ripCounterShieldInstallActionId !== undefined ||
    defense.scoreBonusInstallActionId !== undefined ||
    defense.negotiatedChoiceBinding !== undefined ||
    defense.negotiatedInitiatorActionId !== undefined ||
    defense.agendaScoreLicenseInstallActionId !== undefined ||
    defense.damageReplacementBinding !== undefined ||
    defense.maintenancePreventionChoice !== undefined ||
    defense.programTrashBackupBinding !== undefined ||
    defense.reactionReserveNeed !== undefined ||
    defense.persistentHazardCounterRemovalAvailable ||
    defense.persistentHazardCounterFundingNeed !== undefined ||
    (defense.defenseSupportInstallActionIds?.length ?? 0) > 0;
  const survivalSignals: TransientPlanSignal[] = survivalNeedOpen
    ? [
        {
          ...current,
          signalId: "runner-survival:runner",
          planModuleId: "runner.defense_and_recovery",
          planDedupeKey: "runner",
          kind: "threat",
          scope: "tactical",
          evidenceCode:
            defense.evidenceCodes[0] ?? "runner_visible_survival_need",
          guarantee: "robust_but_reactive",
          target: { kind: "player", id: "runner" },
        },
      ]
    : [];
  const terminalSignals: TransientPlanSignal[] = domain.terminalWins.map(
    (signal) => ({
      ...current,
      signalId: `runner-terminal:${signal.terminalId}`,
      planModuleId: "runner.secure_terminal_win",
      planDedupeKey: signal.terminalId,
      kind: "goal",
      scope: "tactical",
      evidenceCode: signal.evidenceCode,
      guarantee: "rules_proven",
      target: { kind: "player", id: "corp" },
    }),
  );
  return [...remoteSignals, ...survivalSignals, ...terminalSignals];
}
