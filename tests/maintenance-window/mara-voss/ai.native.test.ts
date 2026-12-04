import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  validateGameState,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { scored } from "../running-on-borrowed-time/fixture";
import { fixture, selection, corpDeck, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
function native() {
  const f = fixture();
  for (const id of [f.ice, f.other]) {
    Object.assign(f.state.cardInstances[id]!, {
      definitionId: 491,
      strengthModifier: 3,
      counters: { strain: 3 },
    });
  }
  const rd = f.state.corp.servers.find((s) => s.id === "rd")!;
  rd.ice = rd.ice.filter((id) => id !== f.other);
  f.state.corp.servers.push({
    id: "r2",
    kind: "remote",
    label: "Remote 2",
    root: [],
    ice: [f.other],
  });
  f.state.cardInstances[f.other]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "r2",
  };
  addRezzedCorpRootForTest(f.state, 63, "r2", "mara-protected-agenda");
  addInstalledRunnerProgramForTest(f.state, 248, "mara-breaker");
  scored(f.state, 2, "runner");
  f.state.runner.credits = 3;
  const input = buildAiDecisionInput(f.state, "corp", {
    difficulty: "hard",
    decisionId: "mara-native",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  return { ...f, input };
}

it("chooses and executes the complete two-fort repair through the native Defense plan", () => {
  const f = native();
  const action = selection(f.state, f.source, [f.ice, f.other]);
  for (const field of [
    "corpIceCounterRepairQuoteJson",
    "corpIceCounterRepairSecondQuoteJson",
  ]) {
    expect(JSON.parse(String(action.payload?.[field]))).toMatchObject({
      complete: true,
      creditCost: 2,
      clickCost: 1,
      beforeExchange: { runnerBreak: { canPayFromCurrentCredits: true } },
      afterExchange: { runnerBreak: { canPayFromCurrentCredits: false } },
    });
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
    ).not.toContain(field);
    expect(JSON.stringify(getPlayerView(f.state, "runner"))).not.toContain(
      field,
    );
  }
  const decision = chooseAiAction(f.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(debug.selectedStep?.stepId).toMatch(/:allocate$/);
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: debug.selectedStep!.planInstanceId,
    stepId: debug.selectedStep!.stepId,
  });
  expect(decision.actionId).toBe(action.actionId);
  const r = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  expect(validateGameState(r.state).ok).toBe(true);
  for (const id of [f.ice, f.other])
    expect(r.state.cardInstances[id]!.counters?.strain ?? 0).toBe(0);
  expect(r.state.corp.credits).toBe(f.state.corp.credits - 2);
  expect(r.state.corp.clicks).toBe(f.state.corp.clicks - 1);
  assertReplay(f.state, r.state);
});

it.each(["missing", "target", "cost"] as const)(
  "fails closed on a %s second target quote",
  (kind) => {
    const f = native();
    const action = f.input.legalActions.find(
      (a) =>
        a.source === f.source &&
        a.payload?.iceCounterSecondTargetId === f.other,
    )!;
    if (kind === "missing")
      delete action.payload!.corpIceCounterRepairSecondQuoteJson;
    else {
      const quote = JSON.parse(
        String(action.payload!.corpIceCounterRepairSecondQuoteJson),
      );
      if (kind === "target") quote.targetIceInstanceId = f.untouched;
      if (kind === "cost") quote.creditCost++;
      action.payload!.corpIceCounterRepairSecondQuoteJson =
        JSON.stringify(quote);
    }
    expect(() => chooseAiAction(f.input)).toThrow(
      "engine_quote_contract_failed",
    );
  },
);
