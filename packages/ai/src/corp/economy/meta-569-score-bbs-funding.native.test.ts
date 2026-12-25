import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import type { GameState } from "@netgrid/shared";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { corpFreeRezPayoutPreparation } from "./free-rez-payout-preparation";
import type {
  EconomyState,
  CorpEconomyDevelopmentSignal,
  CorpEconomyParentFundingSignal,
} from "./economy-types";
function fixture(name: "bbs" | "accounts" = "bbs") {
  return readCompactReplay(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta569-score-" +
        name +
        "-funding.json",
      import.meta.url,
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
    engineState: GameState;
  };
}
afterEach(resetResidentPlanPortfolioMemory);
function prefix(name: "bbs" | "accounts", actionTypes: string[]) {
  const saved = fixture(name);
  let current = structuredClone(saved.engineState);
  if (name === "bbs") {
    // Keep the financing subject independent of a mandatory-discard boundary.
    // This uninstalled upgrade is unrelated to the finite-pool setup. Keeping
    // the whole old seven-card HQ made the first protection quote unknown and
    // its chosen score-support Need disappear after the real installation.
    const unrelated = current.corp.hq.find(
      (id) => current.cardInstances[id]!.definitionId === 572,
    )!;
    expect(unrelated).toBeDefined();
    removeFromAllZones(current, unrelated);
    current.corp.archives.push(unrelated);
    Object.assign(current.cardInstances[unrelated]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: false,
      rezzed: false,
    });
    // The financing test needs an actual protected endpoint. Otherwise the
    // installation makes a defense draw newly actionable and correctly
    // invalidates this funding Need. The Runner has no code-gate breaker.
    const remote = current.corp.servers.find((s) => s.id === "r3")!;
    for (const id of remote.ice)
      Object.assign(current.cardInstances[id]!, { rezzed: true, faceup: true });
  }
  const initial = current;
  expect(validateGameState(current)).toEqual({ ok: true, errors: [] });
  let expectedParent: string | undefined;
  let expectedNeed: string | undefined;
  let campaignSource: string | undefined;
  for (const [index, type] of actionTypes.entries()) {
    const input = buildAiDecisionInput(current, "corp", {
      ownDeckSnapshot: saved.input.ownDeckSnapshot!,
      difficulty: "hard",
    });
    if (name === "accounts") {
      // Isolate the liquid funding route from the independently productive
      // long-term BBS campaign in this historical hand.
      input.legalActions = input.legalActions.filter(
        (a) =>
          !(
            a.type === "install_card" &&
            current.cardInstances[a.source]?.definitionId === 521
          ),
      );
      input.playerView.legalActions = input.legalActions;
    }
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    if (index === 0)
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        saved.runtime,
      );
    const before = JSON.stringify(input),
      result = chooseAiAction(input),
      action = input.legalActions.find((a) => a.actionId === result.actionId)!;
    expect(JSON.stringify(input)).toBe(before);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(action.type).toBe(type);
    if (name === "bbs" && action.type === "install_card") {
      campaignSource = action.source;
      expect(current.corp.hq).toContain(campaignSource);
      expect(current.cardInstances[campaignSource]?.definitionId).toBe(521);
    }
    if (name === "bbs") expect(action.source).toBe(campaignSource);
    if (name === "accounts" && action.type === "play_operation") {
      expect(current.corp.hq).toContain(action.source);
      expect(current.cardInstances[action.source]?.definitionId).toBe(493);
    }
    const creditsBefore = current.corp.credits;
    const clicksBefore = current.corp.clicks;
    const fortsBefore = current.corp.servers.map((fort) => fort.id);
    const storedBefore = current.cardInstances[action.source]?.counters?.bit ?? 0;
    if (name === "bbs" && index === 0) {
      const debug = result.decisionDebug!.planFirstDecision!;
      const root = residentPlanPortfolioSnapshot(input)!.instances.find(
        (instance) => instance.instanceId === debug.rootPlanInstanceId,
      )!;
      expect(root.moduleId).toBe("corp.score_agenda");
      expectedParent = root.instanceId;
      expectedNeed = debug.selectedPlan!.parentNeedId!;
      expect(root.openNeedIds).toContain(expectedNeed);
    }
    expect(
      result.decisionDebug?.planFirstDecision,
      JSON.stringify({
        index,
        root: result.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        selected: result.decisionDebug?.planFirstDecision?.selectedPlan,
        expectedParent,
        expectedNeed,
      }),
    ).toMatchObject({
      ...(name === "bbs" ? { rootPlanInstanceId: expectedParent } : {}),
      selectedPlan: {
        moduleId: "corp.economy",
        ...(name === "bbs"
          ? { parentInstanceId: expectedParent, parentNeedId: expectedNeed }
          : {}),
      },
      route: { actionId: action.actionId, stateVersion: current.stateVersion },
    });
    const applied = applyAction(current, {
      matchId: current.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: current.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error("Real Engine prefix rejected");
    current = applied.state;
    if (name === "bbs") {
      if (action.type === "install_card") {
        expect(current.corp.hq).not.toContain(action.source);
        const offeredFort = action.payload?.serverId;
        const newForts = current.corp.servers.filter((fort) => !fortsBefore.includes(fort.id));
        if (offeredFort === "new_remote") expect(newForts).toHaveLength(1);
        const actualFort = offeredFort === "new_remote" ? newForts[0]?.id : offeredFort;
        expect(current.corp.servers.find((fort) => fort.id === actualFort)?.root).toContain(action.source);
        expect(current.cardInstances[action.source]).toMatchObject({
          zone: { zone: "serverRoot", serverId: actualFort },
          rezzed: false,
        });
        expect(current.corp.credits).toBe(creditsBefore);
        expect(current.corp.clicks).toBe(clicksBefore - 1);
        expect(current.cardInstances[action.source]!.counters?.bit ?? 0).toBe(0);
      } else if (action.type === "rez_card") {
        expect(current.cardInstances[action.source]?.rezzed).toBe(true);
        expect(current.corp.credits).toBe(creditsBefore);
        expect(current.corp.clicks).toBe(clicksBefore);
        expect(current.cardInstances[action.source]!.counters?.bit).toBe(16);
      } else {
        expect(current.corp.credits - creditsBefore).toBe(2);
        expect(current.corp.clicks).toBe(clicksBefore - 1);
        expect(current.cardInstances[action.source]!.counters?.bit).toBe(storedBefore - 2);
      }
    }
    if (name === "accounts" && action.type === "play_operation") {
      expect(current.corp.hq).not.toContain(action.source);
      expect(current.corp.archives).toContain(action.source);
      expect(
        action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      ).toBe(5);
      expect(current.corp.credits - creditsBefore).toBe(4);
    }
    expect(validateGameState(current)).toEqual({ ok: true, errors: [] });
  }
  const replay = replayEvents(
    initial,
    current.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Replay rejected");
  expect(hashState(replay.state)).toBe(hashState(current));
  return current;
}
it("keeps install, free rez and both real payouts on the exact Score funding Need", () => {
  const end = prefix("bbs", [
    "install_card",
    "rez_card",
    "activated_card_ability",
    "activated_card_ability",
  ]);
  expect([end.corp.credits, end.corp.clicks]).toEqual([4, 0]);
});
it("releases the funding binding when its actual credit target is already met", () => {
  const state = prefix("bbs", ["install_card"]);
  const saved = fixture();
  const before = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: saved.input.ownDeckSnapshot!,
    difficulty: "hard",
  });
  const previous = residentPlanPortfolioSnapshot(before)!;
  const old = (
    previous.instances.find(
      (instance) => instance.instanceId === previous.executorInstanceId,
    )!.moduleState as EconomyState
  ).signal as CorpEconomyParentFundingSignal;
  // Explicit funded counterposition: preserve the installed BBS, score target
  // and legal free rez; remove the primary financing deficit itself.
  state.corp.credits = old.scoreFundingMilestone!.targetCredits;
  const input = buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: saved.input.ownDeckSnapshot!,
    difficulty: "hard",
  });
  expect(
    input.legalActions.some(
      (a) =>
        a.type === "rez_card" &&
        state.cardInstances[a.source]!.definitionId === 521,
    ),
  ).toBe(true);
  const decision = chooseAiAction(input);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan!.parentNeedId,
  ).not.toBe(old.parentNeedId);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
});
it("executes Basic -> Basic -> Accounts Receivable when the independent long-term BBS installation is excluded", () => {
  const end = prefix("accounts", [
    "gain_credit",
    "gain_credit",
    "play_operation",
  ]);
  expect([end.corp.credits, end.corp.clicks]).toEqual([9, 0]);
});
it.each([
  "two_clicks",
  "one_click",
  "urgent_parent",
  "near_target",
  "stale",
] as const)("does not certify the setup after %s changes", (change) => {
  const saved = fixture(),
    input = buildAiDecisionInput(saved.engineState, "corp", {
      ownDeckSnapshot: saved.input.ownDeckSnapshot!,
      difficulty: "hard",
    });
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    saved.runtime,
  );
  chooseAiAction(input);
  const signals = residentPlanPortfolioSnapshot(input)!
    .instances.filter((i) => i.moduleId === "corp.economy")
    .map((i) => (i.moduleState as EconomyState).signal);
  const signal = structuredClone(
    signals.find(
      (s) =>
        s.kind === "parent_funding" &&
        s.fundingRouteAssessment?.freeRezPayoutPreparation,
    )! as CorpEconomyParentFundingSignal,
  );
  const campaigns = signals.filter(
    (s): s is CorpEconomyDevelopmentSignal => s.kind === "develop_campaign",
  );
  expect(signal.fundingRouteAssessment?.freeRezPayoutPreparation).toBeDefined();
  if (change === "two_clicks") input.playerView.own.clicks = 2;
  if (change === "one_click") input.playerView.own.clicks = 1;
  if (change === "urgent_parent") signal.delegatedPriorityClass = "P2";
  if (change === "near_target") {
    signal.gap = 1;
    signal.scoreFundingMilestone = {
      ...signal.scoreFundingMilestone!,
      remainingGap: 1,
      targetCredits: input.playerView.own.credits + 1,
    };
  }
  if (change === "stale")
    input.legalActions.find(
      (a) =>
        a.actionId ===
        signal.fundingRouteAssessment!.freeRezPayoutPreparation!.actionId,
    )!.expiresAtStateVersion--;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
  });
  expect(
    corpFreeRezPayoutPreparation(
      input,
      candidates,
      signal,
      signal.fundingRouteAssessment!.freeRezPayoutPreparation!
        .basicFundingActionId,
      campaigns,
    ),
  ).toBeUndefined();
});
