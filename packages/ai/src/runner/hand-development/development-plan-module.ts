import { runnerAssessedCandidates } from "../../plans/runner-assessed-candidates";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { sameRunnerInstallVariant } from "../../runtime/runner-action-source-facts";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import { runnerDevelopmentCardAdmission } from "../../plans/runner-development-contracts";
import {
  runnerTacticalAssessment as assessment,
  domain,
  exactRunnerParentSupportResourceGaps,
  runnerTacticalProposal as proposal,
  state,
} from "../../plans/runner-tactical-module-support";
import { DevelopmentState, RunnerDevelopmentSignal } from "./development-types";
import {
  inspectHandLimitAccess,
  type HandLimitProbe,
} from "./hand-limit-access";

const routes = runnerAssessedCandidates(developmentCandidates);

export function developmentModule(probe?: HandLimitProbe): PlanModule {
  return {
    moduleId: "runner.develop_board_and_hand",
    side: "runner",
    discover: (context) => {
      if (probe) {
        probe.observations.push(
          inspectHandLimitAccess(context, probe.read(context.input)),
        );
      }
      return domain(context).developments.flatMap((signal) => {
        const admission = runnerDevelopmentCardAdmission({
          assignedDomainPlanIds: signal.assignedDomainPlanIds,
          ...(signal.purposeCode
            ? { concretePurposeCode: signal.purposeCode }
            : {}),
          duplicateAlreadyInstalled: signal.duplicateAlreadyInstalled,
          affordableOrSupportable: signal.affordableOrSupportable,
        });
        if (!admission.admitted) return [];
        const candidates = developmentCandidates(context, signal);
        return [
          proposal(
            "runner.develop_board_and_hand",
            signal.developmentId,
            { kind: "development", signal } satisfies DevelopmentState,
            signal.priorityClass,
            signal.assignedDomainPlanIds,
            {
              kind: signal.targetKind ?? "card",
              id: String(signal.definitionId),
            },
            signal.supportNeedId !== undefined || candidates.length > 0,
            `${signal.evidenceCode}:${admission.reasonCode}`,
            undefined,
            {
              phase: signal.phase,
              blockerCode:
                signal.phase === "fund"
                  ? "development_funding_route_unavailable_this_turn"
                  : signal.phase === "prepare_restricted_sequence"
                    ? "productive_program_bundle_not_ready"
                    : "development_action_route_unavailable",
              ...(signal.evidenceCodes
                ? { evidenceCodes: signal.evidenceCodes }
                : {}),
            },
          ),
        ];
      });
    },
    assess: (instance, context, portfolio) => {
      const current = state<DevelopmentState>(instance);
      const routeExists = routes.hasRoute(context, current.signal);
      const resourceGaps = exactRunnerParentSupportResourceGaps(
        context,
        instance,
        current.signal.supportNeedId,
        routeExists,
      );
      const result = assessment(
        instance,
        current.signal.priorityClass,
        routeExists,
        current.signal.value,
        portfolio.executorInstanceId,
        undefined,
        "visible_state_forced",
        resourceGaps,
      );
      if (!routeExists && current.signal.supportNeedId) {
        result.blockers = [
          {
            code: "waiting_for_bound_funding_support",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: current.signal.supportNeedId },
          },
        ];
      }
      return result;
    },
    materialize: (instance, _assessment, context) => {
      const current = state<DevelopmentState>(instance);
      const funding = current.signal.phase === "fund";
      const preparingRestrictedSequence =
        current.signal.phase === "prepare_restricted_sequence";
      const openingRestrictedSequence =
        current.signal.phase === "open_restricted_sequence";
      const executingRestrictedSequence =
        current.signal.phase === "execute_restricted_sequence";
      const completingRestrictedSequence =
        current.signal.phase === "complete_restricted_sequence";
      const resolvingEventInstallChoice =
        current.signal.phase === "resolve_event_install_choice";
      return {
        step: {
          stepId: `${instance.instanceId}:${current.signal.phase}`,
          capability: {
            capabilityId: preparingRestrictedSequence
              ? "prepare_productive_program_install_sequence"
              : openingRestrictedSequence
                ? "open_committed_program_install_sequence"
                : executingRestrictedSequence
                  ? "execute_next_committed_program_install"
                  : completingRestrictedSequence
                    ? "complete_committed_program_install_sequence"
                    : resolvingEventInstallChoice
                      ? "resolve_bound_event_install_choice"
                      : funding
                        ? `fund_${current.signal.definitionId}`
                        : `develop_${current.signal.definitionId}`,
            semanticActionTypes: current.signal.semanticActionTypes,
            ...(funding ||
            openingRestrictedSequence ||
            executingRestrictedSequence ||
            completingRestrictedSequence ||
            resolvingEventInstallChoice ||
            current.signal.targetKind === "capability"
              ? {}
              : {
                  requiredSourceDefinitionIds: [current.signal.definitionId],
                }),
          },
          ...(funding ||
          openingRestrictedSequence ||
          executingRestrictedSequence ||
          completingRestrictedSequence ||
          resolvingEventInstallChoice ||
          current.signal.targetKind === "capability"
            ? {}
            : {
                target: {
                  kind: "card" as const,
                  id: String(current.signal.definitionId),
                },
              }),
          purpose: openingRestrictedSequence
            ? "Open a Valu-Pak sequence only for a concrete, resource-feasible ordered program-install commitment."
            : preparingRestrictedSequence
              ? "Keep Valu-Pak resident while waiting for a concrete bundle of currently meaningful, jointly feasible programs."
              : executingRestrictedSequence
                ? "Execute the next program in the committed Valu-Pak installation order."
                : completingRestrictedSequence
                  ? "Close the completed Valu-Pak installation sequence without ending the Runner turn."
                  : resolvingEventInstallChoice
                    ? "Resolve the Engine-opened event install choice from the exact resident development-plan target binding."
                    : funding
                      ? `Fund the resident ${current.signal.definitionId} development plan.`
                      : `Develop ${current.signal.definitionId} for ${current.signal.purposeCode ?? "assigned domain plan"}.`,
        },
        candidates: routes.materialize(context, current.signal),
      };
    },
  };
}

function developmentCandidates(
  context: PlanSchedulerContext,
  signal: RunnerDevelopmentSignal,
): PlanMaterialization["candidates"] {
  const actions = currentLegalActionsById(context.input);
  const admitted = context.actionCandidates.filter(
    (candidate) =>
      signal.actionIds.includes(candidate.actionId) &&
      !context.actionDispositions?.some(
        (disposition) => disposition.actionId === candidate.actionId,
      ) &&
      (signal.phase === "fund" ||
        signal.phase === "open_restricted_sequence" ||
        signal.phase === "execute_restricted_sequence" ||
        signal.phase === "complete_restricted_sequence" ||
        signal.phase === "resolve_event_install_choice" ||
        signal.targetKind === "capability" ||
        candidate.sourceDefinitionId === signal.definitionId) &&
      signal.semanticActionTypes.includes(candidate.semanticActionType) &&
      candidate.actorSide === "runner" &&
      candidate.stateVersion === context.input.playerView.stateVersion &&
      actions.get(candidate.actionId)?.type === candidate.actionType,
  );
  return admitted
    .filter((candidate) => {
      if (candidate.semanticActionType !== "install.card") return true;
      const action = actions.get(candidate.actionId)!;
      return (
        action.payload?.runnerProgramTrashBeforeInstall !== true ||
        !admitted.some(
          (other) =>
            other.semanticActionType === "install.card" &&
            sameRunnerInstallVariant(action, actions.get(other.actionId)),
        )
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue:
        signal.phase === "fund"
          ? signal.value +
            Math.min(
              signal.fundingGap ?? 0,
              Math.max(
                0,
                candidate.economyProjection?.netLiquidCreditGain ?? 0,
              ),
            ) *
              20
          : signal.value,
    }));
}
