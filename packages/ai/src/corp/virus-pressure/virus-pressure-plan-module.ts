import type {
  PlanModule,
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  corpTacticalProposal as proposal,
  corpTacticalAssessment as assessment,
  corpTacticalPlanDomain,
} from "../../plans/corp-tactical-module-support";
import type {
  CorpVirusPressureSignal,
  VirusState,
} from "./virus-pressure-types";
import { virusPressureAdmitted } from "./virus-pressure-signals";
// Convert the tactical impact scale into the Corp planner's defense utility.
const IMPACT_PER_DEFENSE_UTILITY = 250;
const PURGE_ACTION_TYPES = [
  "counter.purge_virus",
  "counter.purge_runner_virus",
] as const;

function virusPriority(signal: CorpVirusPressureSignal) {
  if (signal.opensScore) return signal.opensScore.wins ? "P1" : "P3";
  return signal.critical ? "P2" : "P5";
}

function fundingGaps(
  signal: CorpVirusPressureSignal,
): import("../../plans/plan-assessment").ResourceGap[] {
  return signal.fundingNeedId && signal.drawRoute
    ? [
        {
          needId: signal.fundingNeedId,
          capability: "credits",
          minimum: signal.drawRoute.fundingClicks,
          available: 0,
          deadline: "current_turn",
        },
      ]
    : [];
}

export function createCorpVirusPressureModule(): PlanModule {
  const routesByCandidates = new WeakMap<
    PlanSchedulerContext["actionCandidates"],
    Map<string, PlanMaterialization["candidates"]>
  >();

  function purgeCandidates(
    context: PlanSchedulerContext,
    signal: CorpVirusPressureSignal,
  ): PlanMaterialization["candidates"] {
    if (
      signal.stateVersion !== context.input.playerView.stateVersion ||
      !!signal.fundingNeedId ||
      !signal.purgeUseful
    )
      return [];

    const candidates = context.actionCandidates;
    if (signal.selectiveDrawRescue)
      return candidates.flatMap((candidate) =>
        candidate.semanticActionType === "play.corp_operation" &&
        candidate.actionId === signal.actionId
          ? [{ candidate, stepValue: 1 }]
          : [],
      );
    let routes = routesByCandidates.get(candidates);
    if (!routes) {
      routes = new Map();
      for (const candidate of candidates) {
        if (
          !PURGE_ACTION_TYPES.some(
            (type) => type === candidate.semanticActionType,
          )
        )
          continue;
        const route = { candidate, stepValue: 1 };
        const matching = routes.get(candidate.actionId);
        if (matching) matching.push(route);
        else routes.set(candidate.actionId, [route]);
      }
      routesByCandidates.set(candidates, routes);
    }
    return routes.get(signal.actionId) ?? [];
  }

  return {
    moduleId: "corp.respond_to_virus_pressure",
    side: "corp",
    discover: (context) =>
      corpTacticalPlanDomain<{ virusPressure: CorpVirusPressureSignal[] }>(
        context,
      )
        .virusPressure.filter(virusPressureAdmitted)
        .map((signal) =>
          proposal(
            "corp.respond_to_virus_pressure",
            signal.pressureId,
            { kind: "virus", signal } satisfies VirusState,
            virusPriority(signal),
            purgeCandidates(context, signal),
            signal.evidenceCode,
            { kind: "capability", id: "runner_virus_pressure" },
            "recurring_cadence",
            undefined,
            undefined,
            undefined,
            !!signal.fundingNeedId,
          ),
        ),
    assess: (instance, context, portfolio) => {
      const current = instance.moduleState as VirusState;
      return assessment(
        instance,
        virusPriority(current.signal),
        purgeCandidates(context, current.signal).length > 0,
        current.signal.impactValue / IMPACT_PER_DEFENSE_UTILITY,
        portfolio.executorInstanceId,
        "visible_state_forced",
        current.signal.opensScore?.wins === true,
        fundingGaps(current.signal),
      );
    },
    materialize: (instance, _assessment, context) => ({
      step: {
        stepId: `${instance.instanceId}:purge`,
        capability: {
          capabilityId: "purge_visible_runner_viruses",
          semanticActionTypes: (instance.moduleState as VirusState).signal
            .selectiveDrawRescue
            ? ["play.corp_operation"]
            : [...PURGE_ACTION_TYPES],
        },
        purpose: "Remove strategically material visible virus pressure.",
      },
      candidates: purgeCandidates(
        context,
        (instance.moduleState as VirusState).signal,
      ),
    }),
  };
}
