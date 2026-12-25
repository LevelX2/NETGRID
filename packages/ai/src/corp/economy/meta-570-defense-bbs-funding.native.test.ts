import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpFreeRezPayoutPreparation } from "./free-rez-payout-preparation";
import type {
  CorpEconomyDevelopmentSignal,
  CorpEconomyParentFundingSignal,
  EconomyState,
} from "./economy-types";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import {
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "../score/score-checkpoint.native.test-support";

afterEach(resetResidentPlanPortfolioMemory);
function position() {
  const saved = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta570-defense-bbs-funding.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    engineState: GameState;
  };
  const input = fresh(saved.engineState, saved.input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    saved.runtime,
  );
  return { state: saved.engineState, input };
}
function fresh(state: GameState, source: AiDecisionInputWithDeckCapabilities) {
  return buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: source.ownDeckSnapshot!,
    difficulty: "hard",
  });
}
function signals(input: AiDecisionInputWithDeckCapabilities) {
  const all = residentPlanPortfolioSnapshot(input)!
    .instances.filter((i) => i.moduleId === "corp.economy")
    .map((i) => (i.moduleState as EconomyState).signal);
  const signal = all.find(
    (s): s is CorpEconomyParentFundingSignal =>
      s.kind === "parent_funding" &&
      s.incrementalDefenseReserve?.serverId === "hq",
  )!;
  expect(signal).toBeDefined();
  expect(signal.parentPlanModuleId).toBe("corp.defend_servers");
  const campaigns = all.filter(
    (s): s is CorpEconomyDevelopmentSignal => s.kind === "develop_campaign",
  );
  return { signal, campaigns };
}
function prepare(
  input: AiDecisionInputWithDeckCapabilities,
  signal: CorpEconomyParentFundingSignal,
  campaigns: CorpEconomyDevelopmentSignal[],
) {
  return corpFreeRezPayoutPreparation(
    input,
    buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }),
    signal,
    signal.fundingRouteAssessment!.freeRezPayoutPreparation!
      .basicFundingActionId,
    campaigns,
  );
}
function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it("funds the native next-runner HQ reserve through free setup without delaying its two-click deadline", () => {
  const p = position();
  const first = scoreCheckpointDecision(p.input);
  const { signal } = signals(p.input);
  const preparation = signal.fundingRouteAssessment!.freeRezPayoutPreparation!;
  expect(preparation).toBeDefined();
  expect(first.root.moduleId).toBe("corp.defend_servers");
  expect(first.root.instanceId).toBe(signal.parentPlanInstanceId);
  expect(first.action.type).toBe("install_card");
  expect(first.action.source).toBe(preparation.sourceInstanceId);
  // Printed BBS #521: free rez, 16 hosted, 2 credits per one-click withdrawal.
  expect(p.state.cardInstances[first.action.source]!.definitionId).toBe(521);
  expect(preparation).toMatchObject({
    sourceDefinitionId: 521, poolCreditsOnRez: 16,
    payoutCredits: 2, payoutClicks: 1, currentPayoutExecutions: 2,
    projectedCurrentCredits: 4,
  });
  expect(
    preparation.setupClicks + Math.ceil(signal.gap / preparation.payoutCredits),
  ).toBeLessThanOrEqual(signal.gap);
  let current = applyScoreCheckpointDecision(p.state, first.decision);
  expect(current.corp.credits).toBe(p.state.corp.credits);
  expect(current.corp.clicks).toBe(p.state.corp.clicks - 1);
  expect(current.cardInstances[preparation.sourceInstanceId]!.counters?.bit ?? 0).toBe(0);
  const rezInput = fresh(current, p.input);
  const rez = scoreCheckpointDecision(rezInput);
  expect(rez.action).toMatchObject({
    type: "rez_card",
    source: preparation.sourceInstanceId,
  });
  expect(rez.root.instanceId).toBe(first.root.instanceId);
  const beforeRez = current;
  current = applyScoreCheckpointDecision(current, rez.decision);
  expect(current.corp.credits).toBe(beforeRez.corp.credits);
  expect(current.corp.clicks).toBe(beforeRez.corp.clicks);
  const pool = () =>
    current.cardInstances[preparation.sourceInstanceId]!.counters?.bit ?? 0;
  expect(pool()).toBe(16);
  for (let payout = 0; payout < 2; payout++) {
    const input = fresh(current, p.input);
    const next = scoreCheckpointDecision(input);
    expect(next.action).toMatchObject({
      type: "activated_card_ability",
      source: preparation.sourceInstanceId,
      payload: { cardImplementationTakesHostedCredits: true },
    });
    const before = current;
    current = applyScoreCheckpointDecision(current, next.decision);
    expect(current.corp.credits - before.corp.credits).toBe(
      2,
    );
    expect(current.corp.clicks).toBe(before.corp.clicks - 1);
    expect(pool()).toBe(16 - 2 * (payout + 1));
  }
  expect(current.corp.credits).toBe(
    p.state.corp.credits + 4,
  );
  expect(current.corp.credits).toBeGreaterThanOrEqual(
    signal.incrementalDefenseReserve!.targetCredits,
  );
  expect(pool()).toBe(12);
  expect(current.corp.clicks).toBe(0);
  expect(getPlayerView(current, "corp").own.agendaPoints).toBe(
    p.input.playerView.own.agendaPoints,
  );
  expectScoreCheckpointReplay(p.state, current);
});
it.each([
  { credits: 1, useBank: false },
  { credits: 2, useBank: true },
  { credits: 3, useBank: true },
])(
  "compares a current terminal defense draw with two bank payouts from $credits credits",
  ({ credits, useBank }) => {
    const p = position();
    const bank = p.input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 521,
    )!;
    const install = getLegalActions(p.state, "corp").find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "new_remote" &&
        a.source === bank.instanceId,
    )!;
    const state = apply(p.state, install);
    state.corp.credits = credits;
    expect(state.corp.clicks).toBe(2);
    const input = fresh(state, p.input);
    const result = scoreCheckpointDecision(input);
    const { signal } = signals(input);
    const preparation =
      signal.fundingRouteAssessment!.freeRezPayoutPreparation!;
    expect(preparation.currentPayoutExecutions).toBe(
      useBank ? state.corp.clicks : 1,
    );
    expect(preparation.projectedCurrentCredits).toBe(
      preparation.currentPayoutExecutions * preparation.payoutCredits,
    );
    expect(result.action.type).toBe(useBank ? "rez_card" : "draw_card");
    if (!useBank) {
      expect(
        state.corp.credits + preparation.projectedCurrentCredits,
      ).toBeLessThan(signal.incrementalDefenseReserve!.targetCredits);
      const after = applyScoreCheckpointDecision(state, result.decision);
      expect(after.corp.hq.length).toBe(state.corp.hq.length + 1);
      expectScoreCheckpointReplay(state, after);
      return;
    }
    expect(result.action.source).toBe(bank.instanceId);
    expect(result.root.instanceId).toBe(signal.parentPlanInstanceId);
    const rezzed = applyScoreCheckpointDecision(state, result.decision);
    const next = scoreCheckpointDecision(fresh(rezzed, input));
    expect(next.root.instanceId).toBe(result.root.instanceId);
    expect(next.action).toMatchObject({
      type: "activated_card_ability",
      source: bank.instanceId,
      payload: { cardImplementationTakesHostedCredits: true },
    });
    const current = applyScoreCheckpointDecision(rezzed, next.decision);
    expect(current.corp.credits).toBe(credits + preparation.payoutCredits);
    expect(current.corp.clicks).toBe(
      rezzed.corp.clicks - preparation.payoutClicks,
    );
    expect(current.cardInstances[bank.instanceId]!.counters?.bit).toBe(
      preparation.poolCreditsOnRez - preparation.payoutCredits,
    );
    // This is the current draw-versus-funding boundary. Later payouts remain
    // freshly planned: this board may unlock another useful HQ ICE layer.
    // The full two-payout native route is proved independently above.
    expectScoreCheckpointReplay(state, current);
  },
);
it.each([
  "two_clicks",
  "near_target",
  "urgent_parent",
  "stale_target",
  "missing_ice",
  "stale_action",
  "wrong_owner",
  "missing_parent",
] as const)(
  "preserves the defense deadline and exact binding with %s",
  (change) => {
    const p = position();
    scoreCheckpointDecision(p.input);
    const { signal: original, campaigns } = signals(p.input);
    expect(prepare(p.input, original, campaigns)).toEqual(
      original.fundingRouteAssessment!.freeRezPayoutPreparation,
    );
    const signal = structuredClone(original);
    let input = structuredClone(p.input);
    if (change === "two_clicks") {
      const state = structuredClone(p.state);
      state.corp.clicks = 2;
      input = fresh(state, p.input);
    }
    if (change === "near_target") {
      signal.gap = 1;
      signal.incrementalDefenseReserve!.targetCredits =
        input.playerView.own.credits + 1;
    }
    if (change === "urgent_parent") signal.parentPriorityClass = "P1";
    if (change === "stale_target")
      signal.incrementalDefenseReserve!.targetCredits++;
    if (change === "missing_ice")
      signal.incrementalDefenseReserve!.iceInstanceId = "departed-ice";
    if (change === "stale_action")
      input.legalActions.find(
        (a) =>
          a.actionId ===
          signal.fundingRouteAssessment!.freeRezPayoutPreparation!.actionId,
      )!.expiresAtStateVersion--;
    if (change === "wrong_owner")
      signal.parentPlanModuleId = "corp.ambush_and_bluff";
    if (change === "missing_parent") delete signal.parentPlanInstanceId;
    expect(prepare(input, signal, campaigns)).toBeUndefined();
  },
);
it("binds free setup to typed Defense ownership independently of a plan identity's spelling", () => {
  const p = position();
  scoreCheckpointDecision(p.input);
  const { signal: original, campaigns } = signals(p.input);
  expect(prepare(p.input, original, campaigns)).toBeDefined();
  const signal = {
    ...original,
    parentPlanInstanceId: "current-defense-parent",
  };
  expect(prepare(p.input, signal, campaigns)).toMatchObject({
    parentPlanInstanceId: signal.parentPlanInstanceId,
    parentNeedId: original.parentNeedId,
  });
});
