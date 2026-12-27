import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { quoteRunnerRunTarget } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import {
  assessRunnerRunFundingAdmission,
  runnerRunTargetIsDirectlyConvertible,
} from "../../runtime/runner-run-funding-admission";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { runnerRunFundingSupport } from "../../run-analysis/runner-plan-run-funding";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { currentRemoteReserveFixture } from "./current-remote-reserve.test-support";
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function quote(input: AiDecisionInputWithDeckCapabilities, serverId = "r1") {
  const action = input.legalActions.find(
    (offered) =>
      offered.type === "start_run" && offered.payload?.serverId === serverId,
  )!;
  expect(action).toBeDefined();
  return {
    action,
    ...quoteRunnerRunTarget({
      input,
      runActionId: action.actionId,
      targetServerId: serverId,
    })!,
  };
}

describe("terminal Remote reserve belongs to the current contest", () => {
  function stoppingFixture(credits: number) {
    const { state, input } = currentRemoteReserveFixture(credits, false);
    const remote = state.corp.servers.find((server) => server.id === "r1")!;
    for (const id of remote.ice) {
      const card = state.cardInstances[id]!;
      card.rezzed = card.definitionId === 75;
      card.faceup = card.rezzed;
    }
    return {
      state,
      input: buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: input.ownDeckSnapshot!,
      }),
    };
  }

  function funding(input: AiDecisionInputWithDeckCapabilities) {
    const { target, economy } = quote(input);
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    return runnerRunFundingSupport(
      input,
      economy,
      target,
      [target],
      candidates,
    );
  }

  it("spends the available known-path budget on its last click despite unknown ICE", () => {
    const { input } = currentRemoteReserveFixture(3, false, 1);
    const { action, target, economy } = quote(input);
    expect(target.routeQuote).toMatchObject({ knownCost: 3, fundingGap: 0 });
    expect(target.routeQuote!.unknownIceCount).toBeGreaterThan(0);
    expect(target.routeQuote!.reachability).toBe("conditional_access");
    expect(target.prerunReserveQuote).toMatchObject({
      purpose: "contest",
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
      creditGap: 0,
    });
    expect(target.fundingNeed).toMatchObject({
      reason: "none",
      protectedLiquidReserve: 0,
    });
    // Every consumer sees the same current budget without a private override.
    expect(runnerRunTargetIsDirectlyConvertible({ target, economy })).toBe(
      true,
    );
    expect(
      assessRunnerRunFundingAdmission({
        input,
        target,
        economy,
        runTargets: [target],
      }),
    ).toMatchObject({
      targetDirectlyConvertible: true,
      concreteFundingGap: 0,
      reasonCode: "target_already_directly_convertible",
    });
    const before = JSON.stringify({
      view: input.playerView,
      legal: input.legalActions,
    });
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(action.actionId);
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: planInstanceIdForProposal({
        moduleId: "runner.contest_remote",
        dedupeKey: "remote:r1",
      }),
      selectedPlan: { moduleId: "runner.contest_remote" },
      route: {
        actionId: action.actionId,
        stateVersion: input.playerView.stateVersion,
      },
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      JSON.stringify({ view: input.playerView, legal: input.legalActions }),
    ).toBe(before);
    expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  });

  it("keeps the ordinary reserve on the same nonterminal Remote", () => {
    const { input } = currentRemoteReserveFixture(3, false);
    input.playerView.opponent.agendaPoints = 2;
    const { action, target } = quote(input);
    expect(target.prerunReserveQuote).toMatchObject({
      riskTolerance: "standard",
      status: "blocked",
    });
    expect(target.prerunReserveQuote!.requiredCredits).toBeGreaterThan(0);
    const decision = chooseAiAction(input);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it("uses spare clicks to fund the uncertain terminal path and runs under the same Remote owner", () => {
    const { state: initialState, input: fixtureInput } =
      currentRemoteReserveFixture(3, false);
    RealEngineFixtureBuilder.forState(initialState).withRunnerGripSize(0);
    const initialInput = buildAiDecisionInput(initialState, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: fixtureInput.ownDeckSnapshot!,
    });
    const support = funding(initialInput)!;
    expect(support.routeAssessment).toMatchObject({
      status: "covered_guaranteed",
      projectedGap: 0,
    });
    let state = initialState;
    let input = initialInput;
    const events = [] as import("@netgrid/shared").GameEvent[];
    while (state.runner.clicks > 1) {
      const decision = chooseAiAction(input);
      const selected = input.legalActions.find(
        (offered) => offered.actionId === decision.actionId,
      )!;
      expect(selected.type).toBe("gain_credit");
      expect(
        decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      ).toBe(support.parentPlanInstanceId);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: selected.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!applied.ok) throw new Error(applied.error.message);
      expect(applied.state.runner.credits).toBe(state.runner.credits + 1);
      events.push(applied.event);
      state = applied.state;
      input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: initialInput.ownDeckSnapshot!,
        eventTail: [...(initialInput.eventTail ?? []), ...events],
      });
    }
    expect(state.runner.credits).toBe(6);
    const next = input;
    const run = quote(next).action;
    const continued = chooseAiAction(next);
    expect(continued.actionId).toBe(run.actionId);
    expect(continued.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: support.parentPlanInstanceId,
      selectedPlan: { moduleId: "runner.contest_remote" },
      route: {
        actionId: run.actionId,
        stateVersion: next.playerView.stateVersion,
      },
    });
    expect(continued.fallbackUsed || continued.timeoutUsed).toBe(false);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: run.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.run?.attackedServerId).toBe("r1");
    const replay = replayEvents(initialState, [...events, applied.event]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(applied.state));
  });

  it("does not add speculative cash to a fully known terminal path", () => {
    const { state, input } = currentRemoteReserveFixture(3, false);
    const remote = state.corp.servers.find((server) => server.id === "r1")!;
    // Keep the native known 3-credit route; remove the two hidden ICE.
    for (const id of remote.ice.filter(
      (id) => !state.cardInstances[id]!.rezzed,
    )) {
      remote.ice = remote.ice.filter((iceId) => iceId !== id);
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    const exposed = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    const { action, target } = quote(exposed);
    expect(target.routeQuote).toMatchObject({
      reachability: "guaranteed_access",
      knownCost: 3,
      unknownIceCount: 0,
    });
    expect(funding(exposed)).toBeUndefined();
    expect(chooseAiAction(exposed).actionId).toBe(action.actionId);
  });

  it("starts the terminal attack when the cash reserve is already sufficient", () => {
    const { input } = currentRemoteReserveFixture(30, false);
    const { action, economy } = quote(input);
    expect(input.playerView.own.credits).toBeGreaterThanOrEqual(
      economy.desiredCreditReserve,
    );
    expect(funding(input)).toBeUndefined();
    expect(chooseAiAction(input).actionId).toBe(action.actionId);
  });

  it("finances the complete known route rather than stopping at its first unpaid prefix", () => {
    const { state, input } = currentRemoteReserveFixture(2, false);
    const remote = state.corp.servers.find((server) => server.id === "r1")!;
    const blocks = remote.ice.find(
      (id) => state.cardInstances[id]!.definitionId === 75,
    )!;
    const wall = remote.ice.find(
      (id) => state.cardInstances[id]!.definitionId === 490,
    )!;
    const brain = remote.ice.find(
      (id) => state.cardInstances[id]!.definitionId === 69,
    )!;
    remote.ice = [wall, brain, blocks];
    for (const id of remote.ice) {
      state.cardInstances[id]!.rezzed = id !== brain;
      state.cardInstances[id]!.faceup = id !== brain;
    }
    const exposed = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    const support = funding(exposed);
    expect(support).toBeDefined();
    if (support!.routeAssessment.status === "covered_guaranteed") {
      expect(support!.routeAssessment.totalClickCost).toBeGreaterThan(1);
    } else {
      expect(support!.routeActionIds).toEqual([]);
    }
  });

  it("preserves an explicit additional obligation instead of treating it as speculative cash", () => {
    const { input } = currentRemoteReserveFixture(3, false);
    const { target, economy } = quote(input);
    expect(
      runnerRunTargetIsDirectlyConvertible({
        target,
        economy,
        requiredPostRunReserve: 2,
      }),
    ).toBe(false);
  });

  it("retains a known break lock and hard stop in an otherwise terminal contest", () => {
    const replay = readCompactReplay(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-422-known-barrier-d280.json",
        import.meta.url,
      ),
    );
    restoreAiRuntimeCheckpoint(
      replay.input,
      replay.input.ownDeckSnapshot!.deckSnapshotId,
      replay.runtime,
    );
    const { action, target } = quote(replay.input, "r2");
    expect(target).toMatchObject({
      pathPassability: "blocked_unbreakable",
      routeQuote: { reachability: "no_access" },
    });
    const decision = chooseAiAction(replay.input);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      replay.input.legalActions.some(
        (offered) => offered.actionId === decision.actionId,
      ),
    ).toBe(true);
  });

  it("never treats known lethal damage as a speculative hand buffer", () => {
    const { state, input } = currentRemoteReserveFixture(20, false);
    RealEngineFixtureBuilder.forState(state).withRunnerGripSize(0);
    for (const id of state.runner.rig.programs.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      state.cardInstances[id]!.rezzed = false;
      state.cardInstances[id]!.faceup = true;
    }
    state.runner.memoryUsed = 0;
    const exposed = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    const { action, target } = quote(exposed);
    expect(target.prerunReserveQuote).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
    });
    expect(target.pathPassability).not.toBe("reachable");
    expect(target.routeQuote?.reachability).toBe("no_access");
    const decision = chooseAiAction(exposed);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it("does not erase a real known-path payment gap in the saved Salazar decision", () => {
    const replay = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-941dab6aa9a05dd1-d187-replay.json",
          import.meta.url,
        ),
        "utf8",
      ),
    )) as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
      validation: Record<string, boolean>;
    };
    assertReplayFacts(replay.validation);
    expect(replay.input.matchId).toBe("match_941dab6aa9a05dd1");
    expect(replay.input.playerView.opponent).not.toHaveProperty("gripOrHq");
    restoreAiRuntimeCheckpoint(
      replay.input,
      replay.input.ownDeckSnapshot!.deckSnapshotId,
      replay.runtime,
    );
    const { action, target } = quote(replay.input);
    expect(target.prerunReserveQuote).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      requiredCredits: 0,
    });
    expect(target.fundingNeed.protectedLiquidReserve).toBe(0);
    expect(target.routeQuote!.fundingGap).toBeGreaterThan(0);
    const decision = chooseAiAction(replay.input);
    expect(decision.actionId).not.toBe(action.actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
});
