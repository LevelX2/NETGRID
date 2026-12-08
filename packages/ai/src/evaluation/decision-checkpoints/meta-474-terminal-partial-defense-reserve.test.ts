import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { bindCurrentConditionalRezModel } from "../../test-fixtures/current-conditional-rez-model.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { projectExactCorpIceRezRoute } from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpTerminalAgendaDefense } from "../../corp/defense/corp-terminal-agenda-defense";
import { assessCorpExactIceRezAgainstScoreReserves } from "../../corp/defense/corp-defense-score-reserve";
import { bindCurrentCentralAccessCompanion } from "./current-central-access.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint() {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-474-r4-g12-d403.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  bindCurrentCentralAccessCompanion(cp.input, 2);
  const state = bindCurrentConditionalRezModel(cp.input);
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  return { input, runtime: cp.runtime, state };
}

function assessment(input: AiDecisionInputWithDeckCapabilities) {
  const server = input.playerView.servers.find((s) => s.id === "rd")!;
  const sourceCard = server.ice.find((c) => c.definitionId === 457)!;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      server.ice.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
  const rezAction = input.legalActions.find((a) => a.type === "rez_ice")!;
  const candidate = candidates.find((c) => c.actionId === rezAction.actionId)!;
  const route = projectExactCorpIceRezRoute({
    input,
    candidate,
    sourceCard,
    targetServerId: server.id,
  })!;
  expect(route).toBeDefined();
  const defense = assessCorpTerminalAgendaDefense(
    input,
    server.id,
    "current-terminal-run",
  )!;
  const reserve = assessCorpExactIceRezAgainstScoreReserves({
    input,
    route,
    scoreProjects: [],
  });
  return { route, defense, reserve };
}

describe("pairing 474: reserve the best funded partial terminal defense", () => {
  it("retains the known four-credit inner tax instead of spending five on a weaker outer tax", () => {
    const { input } = checkpoint();
    const { route, defense, reserve } = assessment(input);
    expect(route.after).toMatchObject({
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 8,
    });
    const inner = input.playerView.servers
      .find((s) => s.id === "rd")!
      .ice.find(
        (c) =>
          c.effectiveRezCostQuote?.complete &&
          c.effectiveRezCostQuote.finalCredits === 4,
      )!;
    expect(inner.title).toBeDefined();
    expect(inner.effectivePostRezRunQuote).toMatchObject({
      complete: true,
      unrezzedOuterContinuation: { assumption: "outer_ice_remain_unrezzed" },
    });
    expect(reserve).toMatchObject({
      preservesReserve: false,
      availableCreditsAfterRez: 2,
      requiredCreditsAfterRez: 4,
      immediateRezIceIds: ["c2v9"],
    });
  });

  it("declines that rez through the same legal defense root, executor and current step", () => {
    const { input, runtime } = checkpoint();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      actionId: "c6",
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
    expect(plan.selectedStep!.planInstanceId).toBe(plan.rootPlanInstanceId);
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: plan.rootPlanInstanceId,
    });
    expect(plan.route!.stepId).toBe(plan.selectedStep!.stepId);
  });

  it.each([
    [8, false],
    [9, true],
  ] as const)(
    "keeps the same exact costs at the %i-credit funding boundary",
    (credits, preservesReserve) => {
      const { input } = checkpoint();
      input.playerView.own.credits = credits;
      const { reserve } = assessment(input);
      expect(reserve).toMatchObject({
        preservesReserve,
        requiredCreditsAfterRez: 4,
        availableCreditsAfterRez: credits - 5,
      });
    },
  );
});

it("declines Fire Wall, reaches Keeper and pays its actual four-credit rez", () => {
  const { input, state: initial, runtime } = checkpoint();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("decline_rez");
  const keeper = input.playerView.servers
    .find((s) => s.id === "rd")!
    .ice.find((c) => c.title === "Keeper")!;
  const prediction = keeper.effectivePostRezRunQuote!;
  expect(prediction.complete).toBe(true);
  if (!prediction.complete) throw Error("Missing Keeper continuation quote");
  let state = initial;
  const step = (
    action: NonNullable<ReturnType<typeof getLegalActions>[number]>,
  ) => {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
  };
  let rez = getLegalActions(state, "corp").find(
    (a) =>
      a.type === "rez_ice" &&
      state.cardInstances[a.source]?.definitionId === 464,
  );
  for (let n = 0; n < 12 && !rez; n++) {
    const action =
      getLegalActions(state, "corp").find((a) => a.type === "decline_rez") ??
      getLegalActions(state, "runner").find((a) => a.type === "continue_run");
    expect(action).toBeDefined();
    step(action!);
    rez = getLegalActions(state, "corp").find(
      (a) =>
        a.type === "rez_ice" &&
        state.cardInstances[a.source]?.definitionId === 464,
    );
  }
  expect(state.run?.approachedIceId).toBe(keeper.instanceId);
  expect(rez).toBeDefined();
  expect(rez!.costs).toEqual([{ credits: 4 }]);
  step(rez!);
  expect(state.corp.credits).toBe(3);
  const actual = getPlayerView(state, "corp")
    .servers.find((s) => s.id === "rd")!
    .ice.find((c) => c.instanceId === keeper.instanceId)!;
  expect(actual).toMatchObject({ title: "Keeper", rezzed: true });
  expect(actual.effectiveRunQuote?.subroutines).toEqual(
    prediction.effectiveRunQuote.subroutines,
  );
  expect(actual.effectiveRunQuote?.effectiveStrength).toBe(
    prediction.effectiveRunQuote.effectiveStrength,
  );
});

it.each(["missing", "stale", "run", "outer"] as const)(
  "does not reserve Keeper from an invalid %s continuation",
  (change) => {
    const { input } = checkpoint();
    const server = input.playerView.servers.find((s) => s.id === "rd")!;
    const keeper = server.ice.find((c) => c.title === "Keeper")!;
    const quote = keeper.effectivePostRezRunQuote!;
    if (!quote.complete || !quote.unrezzedOuterContinuation)
      throw Error("Missing native conditional Keeper quote");
    if (change === "missing") delete keeper.effectivePostRezRunQuote;
    if (change === "stale") quote.expiresAtStateVersion--;
    if (change === "run") quote.unrezzedOuterContinuation.runId++;
    if (change === "outer") quote.unrezzedOuterContinuation.skippedIceIds = [];
    expect(assessment(input).reserve.immediateRezIceIds).not.toContain(
      keeper.instanceId,
    );
  },
);
