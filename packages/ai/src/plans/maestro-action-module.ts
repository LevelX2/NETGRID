import type { PlanModule, PlanSchedulerContext } from "./plan-scheduler";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";

function current(context: PlanSchedulerContext) {
  const ids = (context.domain as CorpPlanDomain | undefined)?.maestroActionIds;
  return ids ? context.actionCandidates.filter((c) => ids.has(c.actionId)) : [];
}

// A current execution binding, without a strategy, future claim or bonus.
// Only the isolated Maestro comparison supplies IDs. The normal portfolio
// cannot discover this executor and the next observation expires it.
export function createMaestroActionModule(): PlanModule {
  const moduleId = "corp.maestro_action";
  return {
    moduleId,
    side: "corp",
    discover(context) {
      if (!current(context).length) return [];
      return [
        {
          moduleId,
          side: "corp",
          moduleVersion: "1",
          dedupeKey: String(context.input.playerView.stateVersion),
          strategyLineIds: [],
          executionClass: "bounded_sequence",
          initialViability: "ready",
          persistencePolicy: "flexible_support",
          retentionPolicy: {
            blockedStateVersionTtl: 0,
            dormantStateVersionTtl: 0,
            completedHistoryStateVersionTtl: 0,
            abandonWhenTargetMissing: true,
            protectedWhileNeedOpen: false,
            protectedWhileCommitted: false,
          },
          target: { kind: "player", id: "corp" },
          phase: "current_action",
          milestone: "action_applied",
          moduleState: { stateVersion: context.input.playerView.stateVersion },
          blockers: [],
          resumeConditions: [],
          completionConditions: [{ code: "action_applied" }],
          abandonmentConditions: [{ code: "state_changed" }],
          evidenceRefs: [
            { code: "current_engine_action", source: "visible_state" },
          ],
        },
      ];
    },
    assess(instance, context) {
      const ready =
        instance.dedupeKey === String(context.input.playerView.stateVersion) &&
        current(context).length > 0;
      return {
        instanceId: instance.instanceId,
        side: "corp",
        priorityClaim: {
          requestedClass: "P6",
          reasonCode: "neutral_progress",
          horizon: "current_window",
        },
        intentFit: "none",
        readiness: ready ? "executable_now" : "nonviable",
        ...(ready
          ? {
              nextStepPreview: {
                stepId: instance.instanceId,
                capability: "current_engine_action",
                purpose: "Compare the current legal command.",
              },
            }
          : {}),
        feasibility: {
          currentRouteHeadPossible: ready,
          projectedActionCount: ready ? 1 : 0,
          opponentCanReact: true,
          confidence: "rules_proven",
        },
        resourceGaps: [],
        expectedOutcome: {
          outcomeKind: "current_action",
          minimumValue: 0,
          expectedValue: 0,
          maximumValue: 0,
          terminal: false,
          guarantee: "speculative",
        },
        continuity: {
          isCurrentForeground: false,
          sameObjectiveAsForeground: false,
          switchingCost: 0,
          progressAtRisk: 0,
        },
        blockers: [],
        withinClassValue: 0,
        evidenceCodes: ["current_engine_action"],
      };
    },
    materialize(instance, _assessment, context) {
      const actions = current(context);
      return {
        step: {
          stepId: instance.instanceId,
          capability: {
            capabilityId: "current_engine_action",
            semanticActionTypes: [
              ...new Set(actions.map((c) => c.semanticActionType)),
            ],
          },
          purpose: "Execute one current command selected by Maestro.",
        },
        candidates: actions.map((candidate) => ({ candidate, stepValue: 0 })),
      };
    },
  };
}
