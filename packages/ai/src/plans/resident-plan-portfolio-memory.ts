import type { AiDecisionInput } from "@netgrid/shared";
import { MatchRuntimeMemory } from "../runtime/match-runtime-memory";
import {
  assertResidentPlanPortfolio,
  RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION,
  type ResidentPlanPortfolio,
} from "./resident-plan-portfolio";
import {
  PlanResolutionFailure,
  type ResidentPortfolioBindingFailure,
} from "./plan-resolution-failure";

const memory = new MatchRuntimeMemory<ResidentPlanPortfolio>();

export function residentPlanPortfolioSnapshot(
  input: AiDecisionInput,
): ResidentPlanPortfolio | undefined {
  const key = memoryKey(input);
  if (input.playerView.winner !== null) {
    memory.delete(key);
    return undefined;
  }
  const snapshot = memory.get(key);
  if (!snapshot) return undefined;
  if (
    snapshot.schemaVersion !== RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION ||
    snapshot.side !== input.side ||
    snapshot.stateVersion > input.playerView.stateVersion
  ) {
    memory.delete(key);
    throw new PlanResolutionFailure("invalid_plan_identity", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_registry",
      portfolioBinding: bindingFailure(input, snapshot, "read"),
      removalCondition:
        "Discard incompatible resident portfolio state; no v1 migration is supported.",
    });
  }
  assertResidentPlanPortfolio(snapshot, input.playerView.timingPoint);
  return structuredClone(snapshot);
}

export function rememberResidentPlanPortfolio(
  input: AiDecisionInput,
  snapshot: ResidentPlanPortfolio,
): void {
  if (
    snapshot.schemaVersion !== RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION ||
    snapshot.side !== input.side ||
    snapshot.stateVersion !== input.playerView.stateVersion
  ) {
    throw new PlanResolutionFailure("invalid_plan_identity", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_registry",
      portfolioBinding: bindingFailure(input, snapshot, "remember"),
      removalCondition:
        "Persist only a current v2 resident portfolio for the matching side.",
    });
  }
  assertResidentPlanPortfolio(snapshot, input.playerView.timingPoint);
  memory.set(
    memoryKey(input),
    structuredClone(snapshot),
    memoryContextId(input),
  );
}

export function resetResidentPlanPortfolioMemory(): void {
  memory.clear();
}

export function restoreResidentPlanPortfolioMemorySnapshot(
  input: AiDecisionInput,
  snapshot: ResidentPlanPortfolio | undefined,
): void {
  const key = memoryKey(input);
  if (!snapshot) {
    memory.delete(key);
    return;
  }
  if (
    snapshot.schemaVersion !== RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION ||
    snapshot.side !== input.side ||
    snapshot.stateVersion > input.playerView.stateVersion
  ) {
    memory.delete(key);
    throw new PlanResolutionFailure("invalid_plan_identity", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_registry",
      portfolioBinding: bindingFailure(input, snapshot, "restore"),
      removalCondition:
        "Restore only a same-side resident v2 portfolio captured no later than the checkpoint state.",
    });
  }
  assertResidentPlanPortfolio(snapshot, input.playerView.timingPoint);
  memory.set(key, structuredClone(snapshot), memoryContextId(input));
}

function bindingFailure(
  input: AiDecisionInput,
  snapshot: ResidentPlanPortfolio,
  operation: ResidentPortfolioBindingFailure["operation"],
): ResidentPortfolioBindingFailure {
  return {
    schemaVersion: "resident-portfolio-binding-failure-v1",
    operation,
    expected: {
      schemaVersion: RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION,
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      relation: operation === "remember" ? "equal" : "at_most",
    },
    actual: {
      schemaVersion: snapshot.schemaVersion,
      side: snapshot.side,
      stateVersion: snapshot.stateVersion,
    },
    violations: [
      ...(snapshot.schemaVersion !== RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION
        ? ["schema_version_mismatch"]
        : []),
      ...(snapshot.side !== input.side ? ["side_mismatch"] : []),
      ...(snapshot.stateVersion > input.playerView.stateVersion
        ? ["future_state_version"]
        : []),
      ...(operation === "remember" &&
      snapshot.stateVersion < input.playerView.stateVersion
        ? ["stale_state_version"]
        : []),
    ],
  };
}

function memoryKey(input: AiDecisionInput): string {
  return JSON.stringify([
    memoryContextId(input),
    input.side,
    input.profileId,
    RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION,
  ]);
}

function memoryContextId(input: AiDecisionInput): string {
  // Simulation and replay may select a decision scope distinct from the match ID.
  // Split at the decision suffix so a colon inside that scope stays significant.
  const decisionScope = /^(.*):\d+:(?:corp|runner)(?::[^:]+)?$/.exec(
    input.decisionId,
  )?.[1];
  return (
    decisionScope ||
    input.matchId ||
    input.decisionId.split(":")[0] ||
    input.variationKey
  );
}
