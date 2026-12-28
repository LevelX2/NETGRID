import { runnerRunSpendDeclarationWindow } from "./run-window-spend-declaration";
import { runnerRunStartExposureWindow } from "./run-window-start-exposure";
import { runnerRdReorderWindow } from "./run-window-rd-reorder-choice";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { ActiveRunnerRunRoot } from "../../plans/runner-run-origin-contract";
import {
  type RunnerPlanDomain,
  type RunnerRunRiskReassessmentSignal,
} from "../../plans/runner-tactical-plan-contracts";
import { accessCommitmentForEvaluation } from "../../run-analysis/runner-plan-run-route-facts";
import {
  runnerFutureEncounterDamageJackOutAssessment,
  runnerKnownAccessDamageJackOutAssessment,
  runnerVisibleLethalIceDamageJackOutAssessment,
} from "../../runner-damage-threat-assessment";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { maintenancePreventionRunWindow } from "./maintenance-prevention-choice";
import { assessCurrentAccessWindow } from "./run-window-access";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { runnerExposedIceSafetyAssessment } from "./run-window-expose-viewing";
import {
  isRunnerRunWindowCandidate,
  runnerRestrictedRunSequenceAction,
} from "./run-window-action-facts";
import {
  currentEncounterHasUnbrokenResolvableDeflector,
  currentRunAbortAssessment,
  runnerBindExactRunWindowPhaseRoute,
  runnerCurrentEncounterRequiresDamagePreservingBreak,
  runnerCurrentEncounterRequiresProgramPreservingBreak,
  runnerExactRunWindowPhaseActionIds,
  runnerFullPathCommitmentRequiresEncounterBreak,
  runnerInformationProbeRequiresEncounterBreak,
  runnerTerminalContestPreservesNonlethalDamageContinuation,
  visibleEncounterMitigation,
} from "./run-window-assessment";

export function buildRunnerRunWindowSignals({
  candidates,
  input,
  previous,
  economy,
  activeRunRoot,
  runRiskReassessment,
  runWindowActionAssessments,
  runTargets,
}: {
  candidates: readonly ActionSemanticCandidate[];
  input: AiDecisionInput;
  previous?: ResidentPlanPortfolio | undefined;
  economy: RunnerEconomyPosture;
  activeRunRoot: ActiveRunnerRunRoot | undefined;
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined;
  runWindowActionAssessments: NonNullable<
    RunnerPlanDomain["runWindows"][number]["actionAssessments"]
  >;
  runTargets: readonly RunnerRunTargetEvaluation[];
}) {
  const spendDeclaration = runnerRunSpendDeclarationWindow(input, previous);
  if (spendDeclaration) return { runWindows: [spendDeclaration] };
  const rdOrder = runnerRdReorderWindow(input, previous);
  if (rdOrder) return { runWindows: [rdOrder] };
  const exposure = runnerRunStartExposureWindow(input, economy, previous);
  if (exposure) return { runWindows: [exposure] };
  const prevention = maintenancePreventionRunWindow(
    input,
    candidates,
    activeRunRoot,
    previous,
  );
  if (prevention) return { runWindows: [prevention] };
  const actionsById = currentLegalActionsById(input);
  const windowCandidates = candidates.filter((candidate) =>
    isRunnerRunWindowCandidate(input, candidate, actionsById),
  );
  const hasRunWindowCandidate = windowCandidates.length > 0;
  const runWindows = hasRunWindowCandidate
    ? (() => {
        const futureEncounterSafetyAssessment =
          runnerFutureEncounterDamageJackOutAssessment(input);
        const visibleIceDamageSafetyAssessment =
          runnerVisibleLethalIceDamageJackOutAssessment(
            input,
            currentRunRemainingIce(input),
          );
        const preservesTerminalNonlethalDamageContest =
          runnerTerminalContestPreservesNonlethalDamageContinuation(
            activeRunRoot,
            visibleIceDamageSafetyAssessment,
          );
        const exposedIceSafety = runnerExposedIceSafetyAssessment(
          input,
          activeRunRoot,
        );
        const safetyAssessment =
          exposedIceSafety ??
          futureEncounterSafetyAssessment ??
          (preservesTerminalNonlethalDamageContest
            ? undefined
            : visibleIceDamageSafetyAssessment) ??
          runnerKnownAccessDamageJackOutAssessment(input) ??
          (preservesTerminalNonlethalDamageContest
            ? undefined
            : currentRunAbortAssessment(
                input,
                activeRunRoot,
                runRiskReassessment,
              ));
        const encounterMitigation = visibleEncounterMitigation(input);
        const currentEncounterRequiresDamageBreak =
          runnerCurrentEncounterRequiresDamagePreservingBreak(
            input,
            activeRunRoot,
          );
        const informationProbeRequiresEncounterBreak =
          runnerInformationProbeRequiresEncounterBreak(input, activeRunRoot);
        const fullPathEncounterRequiresBreak =
          runnerFullPathCommitmentRequiresEncounterBreak(
            input,
            runWindowActionAssessments,
            activeRunRoot,
            runRiskReassessment,
          );
        const informationConversionRequiresEncounterBreak =
          (activeRunRoot?.informationBoundaryReassessment?.decision ===
            "convert_to_access" ||
            activeRunRoot?.informationBoundaryReassessment?.decision ===
              "convert_to_contest") &&
          input.legalActions.some(
            (action) =>
              action.type === "continue_run" &&
              action.payload?.encounterContinue === true &&
              action.payload?.encounterWillEndRun === true,
          );
        const exactPhaseActionIds = runnerExactRunWindowPhaseActionIds(
          input,
          windowCandidates,
          actionsById,
          runWindowActionAssessments,
          safetyAssessment !== undefined,
          currentEncounterRequiresDamageBreak ||
            runnerCurrentEncounterRequiresProgramPreservingBreak(input) ||
            informationProbeRequiresEncounterBreak ||
            currentEncounterHasUnbrokenResolvableDeflector(input) ||
            fullPathEncounterRequiresBreak ||
            informationConversionRequiresEncounterBreak,
        );
        const {
          actionAssessments: exactPhaseActionAssessments,
          accessCommitment: accessWindowCommitment,
        } = assessCurrentAccessWindow(
          input,
          economy,
          activeRunRoot?.accessCommitment,
          runnerBindExactRunWindowPhaseRoute(
            runWindowActionAssessments,
            exactPhaseActionIds,
          ),
        );
        const restrictedRunSequenceActions = windowCandidates.flatMap(
          (candidate) => {
            const action = runnerRestrictedRunSequenceAction(
              input,
              candidate,
              actionsById,
            );
            return action ? [action] : [];
          },
        );
        const restrictedRunSequence =
          !input.playerView.run && restrictedRunSequenceActions.length > 0;
        // Restricted runs attach their server to the exact action signal below.
        // The remaining window actions, such as decline, have no run target.
        const windowServerId = input.playerView.run?.attackedServerId;
        const signal = {
          windowId: `run:${input.playerView.run?.runId ?? input.playerView.stateVersion}`,
          ...(windowServerId ? { serverId: windowServerId } : {}),
          rootPlanInstanceId:
            activeRunRoot?.instanceId ??
            (restrictedRunSequence
              ? "rules.restricted_action_sequence"
              : "rules.access_window"),
          leafPlanInstanceId: planInstanceIdForProposal({
            moduleId: "runner.convert_run_window",
            dedupeKey: `run:${input.playerView.run?.runId ?? input.playerView.stateVersion}`,
          }),
          semanticActionTypes: [
            ...new Set(
              windowCandidates.map((candidate) => candidate.semanticActionType),
            ),
          ],
          purposeCode: restrictedRunSequence
            ? "continue_engine_restricted_run_sequence"
            : "convert_active_run_window",
          evidenceCode: restrictedRunSequence
            ? "runner_engine_restricted_run_sequence_continuation"
            : (safetyAssessment?.evidenceCode ??
              encounterMitigation ??
              (input.playerView.run
                ? "visible_active_run"
                : "legal_access_window_without_run_snapshot")),
          ...(accessWindowCommitment
            ? { accessCommitment: accessWindowCommitment }
            : {}),
          ...(activeRunRoot?.postBreakTrashCommitment
            ? {
                postBreakTrashCommitment: structuredClone(
                  activeRunRoot.postBreakTrashCommitment,
                ),
              }
            : {}),
          ...(runRiskReassessment ? { runRiskReassessment } : {}),
          ...(safetyAssessment
            ? {
                safetyIntent: "jack_out" as const,
                safetyEvidenceCode: safetyAssessment.evidenceCode,
              }
            : {}),
          ...(exposedIceSafety?.exposedIceSafetyExit
            ? { exposedIceSafetyExit: exposedIceSafety.exposedIceSafetyExit }
            : {}),
          ...(encounterMitigation
            ? {
                encounterIntent: "mitigate_threat" as const,
                encounterEvidenceCode: encounterMitigation,
              }
            : {}),
          ...(Object.keys(exactPhaseActionAssessments).length > 0
            ? { actionAssessments: exactPhaseActionAssessments }
            : {}),
        };
        if (!restrictedRunSequence) {
          return [
            ...(activeRunRoot?.restrictedRunBinding
              ? [
                  {
                    ...activeRunRoot.restrictedRunBinding,
                    semanticActionTypes: [],
                    actionAssessments: {},
                  },
                ]
              : []),
            signal,
          ];
        }
        const boundSignals = restrictedRunSequenceActions.map((action) => {
          const evaluation = runTargets.find(
            (entry) => entry.actionId === action.actionId,
          );
          const assessment = exactPhaseActionAssessments[action.actionId];
          if (
            !evaluation ||
            !assessment ||
            evaluation.targetServerId !== action.payload?.serverId
          ) {
            throw new PlanResolutionFailure("invalid_plan_identity", {
              side: input.side,
              stateVersion: input.playerView.stateVersion,
              timingPoint: input.playerView.timingPoint,
              legalActionTypes: [action.type],
              unresolvedActionIds: [action.actionId],
              owner: "plan_registry",
              removalCondition:
                "Bind each restricted run action to its exact current target evaluation and run-window assessment before plan selection.",
            });
          }
          const windowId = `${signal.windowId}:${action.actionId}`;
          return {
            ...signal,
            windowId,
            serverId: evaluation.targetServerId,
            leafPlanInstanceId: planInstanceIdForProposal({
              moduleId: "runner.convert_run_window",
              dedupeKey: windowId,
            }),
            semanticActionTypes: ["run.start"],
            accessCommitment: accessCommitmentForEvaluation(input, evaluation),
            actionAssessments: { [action.actionId]: assessment },
          };
        });
        const restrictedActionIds = new Set(
          restrictedRunSequenceActions.map((action) => action.actionId),
        );
        const remainingAssessments = Object.fromEntries(
          Object.entries(exactPhaseActionAssessments).filter(
            ([id]) => !restrictedActionIds.has(id),
          ),
        );
        return [
          ...boundSignals,
          ...(Object.keys(remainingAssessments).length > 0
            ? [{ ...signal, actionAssessments: remainingAssessments }]
            : []),
        ];
      })()
    : [];
  return { runWindows };
}
