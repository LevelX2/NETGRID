import { independentCorpDraw } from "./independent-draw";
import {
  corpTacticalAssessment as assessment,
  domain,
  corpTacticalProposal as proposal,
  state,
} from "../../plans/corp-tactical-module-support";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

export type HandState = { kind: "hand"; signal: CorpHandManagementSignal };

export function handModule(): PlanModule {
  const actionIndexes = new WeakMap<
    PlanSchedulerContext["actionCandidates"],
    ReadonlyMap<string, ActionSemanticCandidate>
  >();
  function candidatesFor(
    context: PlanSchedulerContext,
    signal: CorpHandManagementSignal,
  ) {
    let index = actionIndexes.get(context.actionCandidates);
    if (!index) {
      index = new Map(
        context.actionCandidates.map((candidate) => [
          candidate.actionId,
          candidate,
        ]),
      );
      actionIndexes.set(context.actionCandidates, index);
    }
    return handCandidates(context, signal, index);
  }
  return {
    moduleId: "corp.hand_and_agenda_management",
    side: "corp",
    discover: (context) =>
      domain(context)
        .handManagement.filter(
          (signal) =>
            (signal.phase !== "draw_for_plan" &&
              signal.phase !== "develop_card") ||
            (signal.parentPlanInstanceId !== undefined &&
              signal.parentNeedId !== undefined),
        )
        .map((signal) =>
          proposal(
            "corp.hand_and_agenda_management",
            signal.handPlanId,
            { kind: "hand", signal } satisfies HandState,
            corpHandPriorityClass(signal),
            candidatesFor(context, signal),
            [signal.evidenceCode, ...(signal.diagnosticEvidence ?? [])],
            signal.sourceDefinitionIds?.[0]
              ? { kind: "card", id: String(signal.sourceDefinitionIds[0]) }
              : { kind: "player", id: "corp" },
            signal.parentPlanInstanceId && signal.parentNeedId
              ? "flexible_support"
              : signal.phase === "unique_cleanup" ||
                  signal.phase === "fort_capacity_cleanup" ||
                  signal.phase === "discard_window" ||
                  signal.phase === "draw_filter_window" ||
                  signal.phase === "hq_shuffle_window" ||
                  signal.phase === "hq_retain_payment_window" ||
                  signal.phase === "rd_reorder_window" ||
                  signal.phase === "score_build_window" ||
                  signal.phase === "subroutine_draw_window" ||
                  signal.phase === "upgrade_exchange_choice" ||
                  signal.phase === "upgrade_exchange_search" ||
                  signal.phase === "hq_upgrade_install" ||
                  signal.phase === "hq_upgrade_activation" ||
                  signal.phase === "hand_archive_window" ||
                  signal.phase === "optional_start_draw_window"
                ? "locked_sequence"
                : "sticky_goal",
            signal.parentPlanInstanceId,
            signal.parentNeedId,
          ),
        ),
    assess: (instance, context, portfolio) => {
      const current = state<HandState>(instance);
      return assessment(
        instance,
        corpHandPriorityClass(current.signal),
        candidatesFor(context, current.signal).length > 0,
        current.signal.value,
        portfolio.executorInstanceId,
        "visible_state_forced",
      );
    },
    materialize: (instance, _assessment, context) => {
      const current = state<HandState>(instance);
      const candidates = candidatesFor(context, current.signal);
      return {
        step: {
          stepId: `${instance.instanceId}:${current.signal.phase}`,
          capability: {
            capabilityId: current.signal.phase,
            semanticActionTypes: [
              ...new Set([
                ...handSemanticTypes(current.signal.phase),
                ...candidates.map(
                  ({ candidate }) => candidate.semanticActionType,
                ),
              ]),
            ],
            ...(current.signal.sourceDefinitionIds
              ? {
                  requiredSourceDefinitionIds:
                    current.signal.sourceDefinitionIds,
                }
              : {}),
          },
          purpose: current.signal.concretePurposeCode,
        },
        candidates,
      };
    },
  };
}

function handSemanticTypes(phase: CorpHandManagementSignal["phase"]): string[] {
  if (phase === "independent_draw") return ["draw.card"];
  if (phase === "draw_for_plan" || phase === "search_agenda")
    return ["draw.card", "play.corp_operation", "card_ability.trigger"];
  if (phase === "develop_card")
    return [
      "install.card",
      "play.corp_operation",
      "card_ability.trigger",
      "economy.gain_credit",
      "draw.card",
    ];
  if (phase === "root_departure_draw") return ["install.card"];
  if (phase === "resolve_hq_overflow")
    return ["install.card", "play.corp_operation"];
  return ["choice.resolve", "play.corp_operation"];
}

function handCandidates(
  context: PlanSchedulerContext,
  signal: CorpHandManagementSignal,
  byActionId: ReadonlyMap<string, ActionSemanticCandidate>,
): PlanMaterialization["candidates"] {
  if (
    signal.routeAllowed === false ||
    (signal.phase === "resolve_hq_overflow" &&
      signal.overflowResolutionState.remainingConversions <= 0)
  )
    return [];
  const allowedTypes = handSemanticTypes(signal.phase);
  return signal.actionIds.flatMap((actionId, priorityIndex) => {
    const candidate = byActionId.get(actionId);
    if (
      !candidate ||
      (signal.sourceDefinitionIds &&
        (candidate.sourceDefinitionId === undefined ||
          !signal.sourceDefinitionIds.includes(
            candidate.sourceDefinitionId,
          ))) ||
      (signal.sourceInstanceId &&
        candidate.sourceCardInstanceId !== signal.sourceInstanceId)
    )
      return [];
    if (signal.phase === "independent_draw") {
      const current = independentCorpDraw(context, actionId);
      if (
        !("signal" in current) ||
        current.signal.phase !== "independent_draw" ||
        JSON.stringify(current.signal.independentDraw) !==
          JSON.stringify(signal.independentDraw)
      )
        return [];
    }
    const projectedDraw =
      signal.phase === "draw_for_plan" &&
      (candidate.economyProjection?.cardsDrawn ?? 0) > 0;
    if (
      !signal.exactActionRoute &&
      !projectedDraw &&
      !allowedTypes.includes(candidate.semanticActionType)
    )
      return [];

    const value =
      "routeValues" in signal ? signal.routeValues[actionId] : signal.value;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new PlanResolutionFailure("plan_materialization_failed", {
        side: context.input.side,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
        legalActionTypes: context.input.legalActions.map(
          (action) => action.type,
        ),
        unresolvedActionIds: [actionId],
        owner: "plan_module",
        removalCondition:
          "Bind a finite valuation to the exact Corp Hand route.",
      });
    }
    return [
      {
        candidate,
        stepValue:
          value +
          (signal.phase === "resolve_hq_overflow"
            ? signal.actionIds.length - priorityIndex
            : 0) +
          (signal.phase === "draw_for_plan"
            ? Math.max(0, candidate.economyProjection?.cardsDrawn ?? 0) * 10 +
              Math.max(
                0,
                candidate.economyProjection?.netLiquidCreditGain ?? 0,
              ) *
                5
            : 0),
      },
    ];
  });
}

export function corpHandPriorityClass(
  signal: CorpHandManagementSignal,
): NonNullable<CorpHandManagementSignal["priorityClass"]> {
  if (signal.phase === "resolve_hq_overflow") return "P5";
  return signal.priorityClass ?? "P5";
}
