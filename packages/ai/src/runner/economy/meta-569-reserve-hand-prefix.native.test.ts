import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, beforeAll, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { RunnerExactFundingRouteRequest } from "../../plans/runner-funding-service-contract";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { runnerExactFundingRouteContract } from "../../runtime/runner-exact-funding-routes";

function fixture() {
  const saved = readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta569-networking-reserve.json",
      import.meta.url,
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    engineState: GameState;
  };
  const validation = validateGameState(saved.engineState);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  return saved;
}
let saved: ReturnType<typeof fixture>;
beforeAll(() => {
  saved = fixture();
  const positive = current(saved.engineState);
  const route = runnerExactFundingRouteContract(
    positive,
    candidatesFor(positive),
    request(positive),
  );
  expect(route.routeAssessment.handPreparation).toMatchObject({ drawCount: 1 });
  expect(
    positive.legalActions.find(
      (a) => a.actionId === route.routeAssessment.firstStepActionId,
    )?.type,
  ).toBe("draw_card");
});
function current(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: saved.input.ownDeckSnapshot!,
    difficulty: saved.input.difficulty,
    profileId: saved.input.profileId,
  });
}
function apply(
  state: GameState,
  actionId: string,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function replay(initial: GameState, final: GameState) {
  const result = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error("Funding prefix replay rejected");
  expect(hashState(result.state)).toBe(hashState(final));
}
function candidatesFor(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function request(
  input: AiDecisionInputWithDeckCapabilities,
): RunnerExactFundingRouteRequest {
  return {
    demandId: "runner-portfolio-credit-reserve",
    sourcePlanId: "runner.economy:runner-portfolio-credit-reserve",
    purpose: "phase_reserve",
    priority: "phase_reserve",
    hardness: "soft",
    deadline: "end_of_current_turn",
    targetCredits: 23,
    remainingClicks: input.playerView.own.clicks,
    allowIncrementalProgress: true,
    requiredEndTurnHandBuffer: 3,
    reserveDevelopment: { minimumHandBuffer: 3 },
  };
}

afterEach(resetResidentPlanPortfolioMemory);
it("uses the actual draw -> Networking -> credit prefix for 11 credits and the same hand floor", () => {
  const initial = structuredClone(saved.engineState);
  let state = initial;
  const first = current(state);
  restoreAiRuntimeCheckpoint(
    first,
    first.ownDeckSnapshot!.deckSnapshotId,
    saved.runtime,
  );
  let preparation:
    | NonNullable<
        ReturnType<
          typeof runnerExactFundingRouteContract
        >["routeAssessment"]["handPreparation"]
      >
    | undefined;
  for (const [index, type] of [
    "draw_card",
    "play_event",
    "gain_credit",
  ].entries()) {
    const input = index === 0 ? first : current(state);
    const before = JSON.stringify(input),
      decision = chooseAiAction(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(type);
    const plan = decision.decisionDebug!.planFirstDecision!;
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const root = portfolio.instances.find(
      (p) => p.instanceId === plan.rootPlanInstanceId,
    )!;
    expect(root.moduleId).toBe("runner.economy");
    expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    if (index === 0) {
      const need = (
        root.moduleState as {
          need: {
            kind: string;
            routeAssessment: ReturnType<
              typeof runnerExactFundingRouteContract
            >["routeAssessment"];
          };
        }
      ).need;
      expect(need.kind).toBe("portfolio_reserve");
      preparation = need.routeAssessment.handPreparation!;
      expect(preparation.drawCount).toBe(1);
      expect(preparation.projectedEndHand).toBeGreaterThanOrEqual(
        preparation.requiredHandBuffer,
      );
      expect(need.routeAssessment.firstStepActionId).toBe(action.actionId);
    }
    state = apply(state, action.actionId, decision.selectedChoices);
    expect(state.runner.grip.length).toBeGreaterThanOrEqual(
      preparation!.requiredHandBuffer,
    );
  }
  expect(state.runner.credits).toBe(preparation!.projectedEndCredits);
  expect(state.runner.grip.length).toBe(preparation!.projectedEndHand);
  expect(state.runner.clicks).toBe(0);
  replay(initial, state);
});

it.each([
  "two_clicks",
  "empty_stack",
  "draw_cost_drift",
  "stale_draw",
  "foreground_parent",
  "near_target",
  "already_funded",
] as const)("does not certify the prefix with %s", (change) => {
  const state = structuredClone(saved.engineState);
  if (change === "two_clicks") state.runner.clicks = 2;
  if (change === "empty_stack")
    for (const id of [...state.runner.stack]) {
      removeFromAllZones(state, id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "heap" },
        faceup: true,
      });
      state.runner.heap.push(id);
    }
  const input = current(state),
    demand = request(input);
  const draw = input.legalActions.find((a) => a.type === "draw_card");
  // These two cases deliberately corrupt a previously valid offered fact.
  if (change === "draw_cost_drift") {
    expect(draw).toBeDefined();
    draw!.costs = [{ clicks: 1, credits: 2 }];
  }
  if (change === "stale_draw") {
    expect(draw).toBeDefined();
    draw!.expiresAtStateVersion--;
  }
  if (change === "foreground_parent") demand.purpose = "foreground_plan";
  if (change === "near_target")
    demand.targetCredits = input.playerView.own.credits + 1;
  if (change === "already_funded")
    demand.targetCredits = input.playerView.own.credits;
  const route = runnerExactFundingRouteContract(
    input,
    candidatesFor(input),
    demand,
  );
  expect(route.routeAssessment.handPreparation).toBeUndefined();
  expect(
    route.routeActionIds.some(
      (id) =>
        input.legalActions.find((a) => a.actionId === id)?.type === "draw_card",
    ),
  ).toBe(false);
});

it("quotes two real draws when a larger final hand floor is required", () => {
  const input = current(saved.engineState),
    demand = request(input);
  demand.reserveDevelopment = { minimumHandBuffer: 4 };
  const route = runnerExactFundingRouteContract(
    input,
    candidatesFor(input),
    demand,
  );
  const preparation = route.routeAssessment.handPreparation!;
  expect(preparation).toMatchObject({ drawCount: 2, requiredHandBuffer: 4 });
  let state = saved.engineState;
  const initial = structuredClone(state);
  for (let n = 0; n < preparation.drawCount; n++) {
    const draw = getLegalActions(state, "runner").find(
      (a) => a.type === "draw_card",
    )!;
    state = apply(state, draw.actionId);
  }
  const funding = getLegalActions(state, "runner").find(
    (a) => a.type === "play_event" && a.payload?.gainCreditsAmount,
  )!;
  expect(funding).toBeDefined();
  state = apply(state, funding.actionId);
  expect(state.runner.grip.length).toBe(preparation.projectedEndHand);
  expect(state.runner.grip.length).toBeGreaterThanOrEqual(
    preparation.requiredHandBuffer,
  );
  expect(state.runner.credits).toBe(preparation.projectedEndCredits);
  replay(initial, state);
});
