import { assertReplayFacts, restoreFixtureInput } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { isRemoteServerId } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { corpIceRezSupportOperationHasPositiveCurrentIncome } from "../../corp/defense/corp-defense-rez-support-facts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { applyAction } from "@netgrid/engine";
function readCaptures() {
  return JSON.parse(
    readFileSync(
      new URL("./fixtures/meta584-rez-purpose.json", import.meta.url),
      "utf8",
    ),
  ) as {
    states: Record<
      string,
      {
        input: AiDecisionInputWithDeckCapabilities;
        runtime: AiRuntimeCheckpointV1;
        validation: Record<string, boolean>;
        observedActionId: string;
      }
    >;
  };
}

const captures = readCaptures().states;
function capture(key: string) {
  const { input: stored, ...metadata } = captures[key]!;
  const cp = structuredClone(metadata);
  const restored = restoreFixtureInput(stored);
  assertReplayFacts(cp.validation);
  const input = { ...restored, ...buildAiDecisionInputDto(restored) };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return { ...cp, input };
}
afterEach(resetResidentPlanPortfolioMemory);
it.each(["g5d43", "g29d124"])(
  "does not buy zero-income empty-remote ICE solely to reduce HQ: %s",
  (key) => {
    const { input, observedActionId } = capture(key);
    const old = input.legalActions.find(
      (a) => a.actionId === observedActionId,
    )!;
    const fort = input.playerView.servers.find((s) =>
      s.ice.some((i) => i.instanceId === old.payload!.targetCardId),
    )!;
    expect(isRemoteServerId(fort.id)).toBe(true);
    expect(fort.root).toEqual([]);
    expect(input.playerView.own.clicks).toBe(1);
    expect(old.payload?.xValue).toBe(1);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(
      action.type === "play_operation" &&
        action.payload?.targetCardId === old.payload?.targetCardId,
    ).toBe(false);
    if (action.type === "play_operation" && action.source === old.source) {
      const quote = JSON.parse(
        String(action.payload!.operationFreeRezRunQuoteJson),
      );
      expect(quote.postRez.complete).toBe(true);
      expect(quote.postRez.creditGainOnRez.creditsAfter).toBeGreaterThan(
        input.playerView.own.credits,
      );
    }
    expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
    });
  },
);
it.each(["g6d278", "g7d68", "g25d18"])(
  "preserves the exact positive income operation under hand management: %s",
  (key) => {
    const { input, observedActionId } = capture(key);
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(observedActionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const chosen = input.legalActions.find((a) => a.actionId === decision.actionId)!;
    expect(chosen.type).toBe("play_operation");
    expect(chosen.expiresAtStateVersion).toBe(input.playerView.stateVersion);
    expect(corpIceRezSupportOperationHasPositiveCurrentIncome(input, chosen)).toBe(true);
  },
);

it.each(["g3d82", "g13d54"])("executes actual positive liquidity before optional rez preparation: %s", key => {
  const saved = capture(key);
  const { state, input } = corpVisibleBoardCompanion(saved.input);
  resetResidentPlanPortfolioMemory();
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(a => a.actionId === decision.actionId)!;
  expect(action.type).toBe("play_operation");
  expect(action.actionId).not.toBe(saved.observedActionId);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.economy");
  const result = applyAction(state, { matchId: state.matchId, side: "corp", actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.credits).toBeGreaterThan(state.corp.credits);
  expect(result.state.corp.archives).toContain(action.source);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});

it("separates actual positive payout from a same-source counter variant with no net gain", () => {
  const { input, observedActionId } = capture("g6d278");
  const positive = input.legalActions.find(
    (a) => a.actionId === observedActionId,
  )!;
  const equalBank = input.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.source === positive.source &&
      a.payload?.targetCardId === positive.payload?.targetCardId &&
      a.payload?.xValue === 3,
  )!;
  expect(equalBank).toBeDefined();
  expect(
    corpIceRezSupportOperationHasPositiveCurrentIncome(input, positive),
  ).toBe(true);
  expect(
    corpIceRezSupportOperationHasPositiveCurrentIncome(input, equalBank),
  ).toBe(false);
});
it.each([
  "missing",
  "state",
  "source",
  "target",
  "server",
  "counter",
  "income",
])("fails closed on a broken current payout quote: %s", (kind) => {
  const { input, observedActionId } = capture("g25d18");
  const action = input.legalActions.find(
    (a) => a.actionId === observedActionId,
  )!;
  const quote = JSON.parse(
    String(action.payload!.operationFreeRezRunQuoteJson),
  );
  if (kind === "state") quote.postRez.expiresAtStateVersion--;
  if (kind === "source") quote.sourceCardId = "other_source";
  if (kind === "target") quote.postRez.cardId = "other_ice";
  if (kind === "server") quote.postRez.targetServerId = "other_server";
  if (kind === "counter") quote.counterAmount++;
  if (kind === "income") quote.postRez.creditGainOnRez.creditsAfter++;
  action.payload!.operationFreeRezRunQuoteJson = JSON.stringify(quote);
  if (kind === "missing") delete action.payload!.operationFreeRezRunQuoteJson;
  expect(() =>
    corpIceRezSupportOperationHasPositiveCurrentIncome(input, action),
  ).toThrow(PlanResolutionFailure);
});
