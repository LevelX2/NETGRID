import assert from "node:assert/strict";
import { afterEach, describe, expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  applyMeta557Step,
  expectMeta557Replay,
  meta557Window,
  releaseMeta557Windows,
  restoreMeta557Window,
} from "./meta557-current-window.test-support";

function current() {
  return meta557Window("root-discount");
}
function discountedIce(state: GameState, source: string) {
  const action = getLegalActions(state, "corp").find(
    (a) =>
      a.type === "rez_ice" && a.payload?.discountedRezSourceCardId === source,
  );
  assert.ok(action);
  return action;
}
afterEach(releaseMeta557Windows);

describe("pairing 557 current root-rez discount funding", () => {
  it("projects real root and discounted ICE transitions without state mutation or leakage", () => {
    const { state, input } = current();
    const before = hashGameState(state),
      initial = structuredClone(state);
    const root = input.legalActions.find((a) => a.type === "rez_card");
    assert.ok(root);
    const encoded = root.payload?.rootRezDiscountedIceQuoteJson;
    assert.ok(typeof encoded === "string");
    const quote = JSON.parse(encoded);
    expect(quote).toMatchObject({
      schemaVersion: "corp-root-rez-discounted-ice-v1",
      actionId: root.actionId,
      stateVersion: state.stateVersion,
      sourceCardInstanceId: root.source,
      ordinaryCredits: 7,
      discountedCredits: 3,
      temporaryDerezAfterRun: true,
    });
    expect(hashGameState(state)).toBe(before);
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "rootRezDiscountedIceQuoteJson",
    );
    const first = applyMeta557Step(state, root);
    expect(first.corp.credits).toBe(5);
    expect(JSON.stringify(first.eventLog.at(-1)?.publicPayload)).not.toContain(
      "rootRezDiscountedIceQuoteJson",
    );
    const ice = discountedIce(first, root.source);
    expect(ice.source).toBe(quote.targetIceInstanceId);
    expect(ice.costs).toEqual([{ credits: quote.discountedCredits }]);
    const second = applyMeta557Step(first, ice);
    expect(second.corp.credits).toBe(2);
    expect(getLegalActions(second, "runner")).toContainEqual(
      expect.objectContaining({
        payload: expect.objectContaining({ encounterWillEndRun: true }),
      }),
    );
    expect(hashGameState(initial)).toBe(before);
    expectMeta557Replay(initial, second);
  });

  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])(
    "uses the Engine quote through DTO=%s restored=%s in the real Defense owner",
    (dto, restored) => {
      const f = current(),
        initial = structuredClone(f.state);
      let input = f.input;
      if (dto) input = { ...input, ...buildAiDecisionInputDto(input) };
      const warm = restored ? restoreMeta557Window(input) : undefined;
      const before = JSON.stringify(input),
        decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(JSON.stringify(input)).toBe(before);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      );
      assert.ok(action);
      expect(action.type).toBe("rez_card");
      expect(action.payload?.rootRezDiscountedIceQuoteJson).toBeTypeOf(
        "string",
      );
      const trace = decision.decisionDebug?.planFirstDecision;
      assert.ok(trace);
      expect(
        trace.portfolio.find((p) => p.instanceId === trace.rootPlanInstanceId)
          ?.moduleId,
      ).toBe("corp.defend_servers");
      expect(trace.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: f.state.stateVersion,
      });
      expect(trace.executionOrigin).toMatchObject({
        leafPlanInstanceId: trace.leafExecutorInstanceId,
        stateVersion: f.state.stateVersion,
        timingPoint: f.state.timingPoint,
      });
      if (warm) {
        expect(decision.actionId).toBe(warm.actionId);
        expect(trace.rootPlanInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        );
        expect(trace.leafExecutorInstanceId).toBe(
          warm.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
        );
        expect(trace.route?.stepId).toBe(
          warm.decisionDebug?.planFirstDecision?.route?.stepId,
        );
      }
      const first = applyMeta557Step(f.state, action, decision.selectedChoices);
      let after = f.inputFor(first);
      if (dto) after = { ...after, ...buildAiDecisionInputDto(after) };
      const next = chooseAiAction(after);
      const nextAction = after.legalActions.find(
        (a) => a.actionId === next.actionId,
      );
      assert.ok(nextAction);
      expect(nextAction).toMatchObject({
        type: "rez_ice",
        costs: [{ credits: 3 }],
        payload: {
          discountedRezSourceCardId: action.source,
          temporaryDerezAfterRun: true,
        },
      });
      expect(next).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
      const nextTrace = next.decisionDebug?.planFirstDecision;
      assert.ok(nextTrace);
      expect(
        nextTrace.portfolio.find(
          (p) => p.instanceId === nextTrace.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      expect(nextTrace.route).toMatchObject({
        actionId: nextAction.actionId,
        stateVersion: first.stateVersion,
      });
      const second = applyMeta557Step(first, nextAction, next.selectedChoices);
      expect(second.corp.credits).toBe(2);
      expectMeta557Replay(initial, second);
    },
  );

  it.each([2, 3])(
    "uses the actual %i-credit funding boundary after fresh quotation",
    (credits) => {
      const f = current();
      const control = chooseAiAction(f.input);
      expect(
        f.input.legalActions.find((a) => a.actionId === control.actionId)?.type,
      ).toBe("rez_card");
      releaseAiMatchRuntime(f.state.matchId);
      f.state.corp.credits = credits;
      const input = f.inputFor(f.state),
        initial = structuredClone(f.state);
      const decision = chooseAiAction(input),
        action = input.legalActions.find(
          (a) => a.actionId === decision.actionId,
        );
      assert.ok(action);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      if (credits === 2) {
        expect(action.type).toBe("decline_rez");
        return;
      }
      expect(action.type).toBe("rez_card");
      const first = applyMeta557Step(f.state, action, decision.selectedChoices);
      const after = f.inputFor(first),
        next = chooseAiAction(after);
      const ice = after.legalActions.find((a) => a.actionId === next.actionId);
      assert.ok(ice);
      expect(ice).toMatchObject({ type: "rez_ice", costs: [{ credits: 3 }] });
      const second = applyMeta557Step(first, ice, next.selectedChoices);
      expect(second.corp.credits).toBe(0);
      expectMeta557Replay(initial, second);
    },
  );

  it.each([
    "missing",
    "stale",
    "source",
    "target",
    "server",
    "run",
    "unfunded",
    "no_stop",
    "unknown_break",
    "breakable",
  ])("does not prepare an uncertified current stop: %s", (kind) => {
    const f = current();
    const control = chooseAiAction(f.input),
      action = f.input.legalActions.find(
        (a) => a.actionId === control.actionId,
      );
    assert.ok(action?.payload);
    expect(action.type).toBe("rez_card");
    releaseAiMatchRuntime(f.state.matchId);
    const encoded = action.payload.rootRezDiscountedIceQuoteJson;
    assert.ok(typeof encoded === "string");
    const quote = JSON.parse(encoded);
    const ice = f.input.playerView.servers.find((s) => s.id === "rd")?.ice[0];
    assert.ok(ice?.effectiveRezResourceExchangeQuote);
    assert.ok(ice.effectiveRezResourceExchangeQuote.complete);
    if (kind === "missing") delete action.payload.rootRezDiscountedIceQuoteJson;
    if (kind === "stale") quote.stateVersion--;
    if (kind === "source") quote.sourceCardInstanceId = "other";
    if (kind === "target") quote.targetIceInstanceId = "other";
    if (kind === "server") quote.targetServerId = "hq";
    if (kind === "run") quote.runId = "other";
    if (kind === "unfunded") quote.discountedCredits = 6;
    if (kind === "no_stop")
      ice.effectiveRezResourceExchangeQuote.hardEndTheRunSubroutineCount = 0;
    if (kind === "unknown_break")
      delete ice.effectiveRezResourceExchangeQuote.runnerBreakUnavailable;
    if (kind === "breakable") {
      // Controlled quote counterfact, separate from the native execution cases.
      const effect = ice.effectiveRezResourceExchangeQuote;
      ice.effectiveRezResourceExchangeQuote = {
        context: effect.context,
        cardId: effect.cardId,
        targetServerId: effect.targetServerId,
        projectedServerId: effect.projectedServerId,
        expiresAtStateVersion: effect.expiresAtStateVersion,
        complete: true,
        hardEndTheRunSubroutineCount: effect.hardEndTheRunSubroutineCount,
        runnerBreak: {
          breakerCardId: "controlled-breaker",
          breakerDefinitionId: 217,
          requiredCredits: 0,
          pumpCredits: 0,
          breakCredits: 0,
          breakUses: 1,
          normalCreditsRequired: 0,
          nonNormalRunCreditsApplied: 0,
          canPayFromCurrentCredits: true,
          paymentEvidenceSource: "engine_icebreaker_ability",
          consumedCards: [],
        },
      };
    }
    if (kind !== "missing")
      action.payload.rootRezDiscountedIceQuoteJson = JSON.stringify(quote);
    f.input.planningStateIdentity = buildPlanningStateIdentity(f.input);
    const result = chooseAiAction(f.input);
    expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      f.input.legalActions.find((a) => a.actionId === result.actionId)?.type,
    ).toBe("decline_rez");
  });
});
