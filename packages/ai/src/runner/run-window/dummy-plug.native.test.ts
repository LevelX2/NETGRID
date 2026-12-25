import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  trioFixture,
  useTrioAction,
} from "../../../../../tests/cards/breaker-trio/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { validateRunnerRunActionQuote } from "../../actions/runner-run-action-quote";
import {
  pureEndRunEncounterPayment,
  pureEndRunEncounterEconomics,
} from "./run-window-pure-etr-economics";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";
afterEach(resetResidentPlanPortfolioMemory);

function inputFor(f: ReturnType<typeof trioFixture>) {
  return buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    profileId: "runner-ai-v1.4.2-normal",
    decisionId: `dummy-${f.state.stateVersion}`,
    actionNumber: f.state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: "dummy-native",
      side: "runner",
      cards: f.runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

it("preserves the finite source when an already strong reusable breaker is cheaper", () => {
  const f = trioFixture([1220, 141]);
  for (let i = 0; i < 3; i++)
    f.state = useTrioAction(
      f.state,
      (a) => a.type === "pump_breaker" && a.source === f.ids[1],
    );
  const input = inputFor(f);
  const finite = input.legalActions.find(
    (a) => a.type === "break_subroutine" && a.source === f.ids[0],
  )!;
  expect(input.playerView.own.credits).toBeGreaterThan(2);
  expect(finite).toBeDefined();
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("runner.convert_run_window");
  expect(selected).toMatchObject({
    type: "break_subroutine",
    source: f.ids[1],
  });
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: selected.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.rig.programs).toContain(f.ids[0]);
  expect(result.state.runner.credits).toBe(f.state.runner.credits);
  expect(result.state.run!.brokenSubroutineIndexes).toEqual([0]);
});

it("does not spend the finite source on a known two-ICE route that needs the same copy again", () => {
  const f = trioFixture([1220], "Wall of Static", 2);
  for (const id of f.iceIds) {
    f.state.cardInstances[id]!.rezzed = true;
    f.state.cardInstances[id]!.faceup = true;
  }
  const input = inputFor(f);
  const finite = input.legalActions.find((a) => a.type === "break_subroutine")!;
  expect(input.playerView.own.credits).toBeGreaterThan(4);
  const payment = pureEndRunEncounterPayment(input, finite)!;
  expect(payment.rig).not.toContainEqual(
    expect.objectContaining({ instanceId: f.ids[0] }),
  );
  expect(pureEndRunEncounterEconomics(input, payment)).toBeUndefined();
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(selected.type).toBe("continue_run");
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: selected.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.rig.programs).toContain(f.ids[0]);
  expect(result.state.runner.credits).toBe(f.state.runner.credits);
  expect(result.state.run).toBeUndefined();
});

it.each(["action", "source", "version", "packet", "rig"] as const)(
  "rejects an invalid current source-cost quote: %s",
  (kind) => {
    const f = trioFixture([1220]);
    const input = inputFor(f);
    const action = structuredClone(
      input.legalActions.find((a) => a.type === "break_subroutine")!,
    );
    const q = action.runnerRunActionQuote!;
    if (!q.complete) throw Error(q.reason);
    if (kind === "action") q.actionId += "other";
    if (kind === "source") q.sourceCardInstanceId += "other";
    if (kind === "version") q.stateVersion++;
    if (kind === "packet") q.encounterAfter!.iceInstanceId += "other";
    if (kind === "rig")
      q.after.own.rig!.push(
        input.playerView.own.rig!.find((c) => c.instanceId === f.ids[0])!,
      );
    expect(() => validateRunnerRunActionQuote(action)).toThrow(
      "runner_run_action_quote_invalid",
    );
  },
);

it("recomputes a dependent inner ICE after consuming the source before choosing the native head", () => {
  const f = trioFixture([1220, 141], "Wall of Static", 2);
  const definition = CARD_DEFINITIONS.find(
    (c) => c.title === "Juniper Samurai",
  )!;
  // Controlled current board: the existing inner instance is the dependent ICE.
  const inner = f.iceIds[0]!;
  Object.assign(f.state.cardInstances[inner]!, {
    definitionId: definition.id,
    rezzed: true,
    faceup: true,
  });
  const initial = structuredClone(f.state);
  const input = inputFor(f);
  const before = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!
    .effectiveRunQuote!;
  expect(before.subroutines).toHaveLength(1);
  const finite = input.legalActions.find((a) => a.type === "break_subroutine")!;
  const q = finite.runnerRunActionQuote!;
  if (!q.complete) throw Error(q.reason);
  const next = q.after.servers.find((s) => s.id === "hq")!.ice[0]!
    .effectiveRunQuote!;
  expect(next.subroutines).toHaveLength(0);
  expect(next.effectiveStrength).toBe(0);
  const payment = pureEndRunEncounterPayment(input, finite)!;
  expect(pureEndRunEncounterEconomics(input, payment)?.totalCost).toBe(2);
  const decision = chooseAiAction(input);
  expect(decision.actionId).toBe(finite.actionId);
  expect(
    decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
  ).toBe("runner.convert_run_window");
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: finite.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(
    getPlayerView(result.state, "runner").servers.find((s) => s.id === "hq")!
      .ice[0]!.effectiveRunQuote,
  ).toMatchObject({
    iceInstanceId: next.iceInstanceId,
    iceDefinitionId: next.iceDefinitionId,
    effectiveStrength: next.effectiveStrength,
    subroutines: next.subroutines,
    installedCardEncounter: {
      ...next.installedCardEncounter!,
      stateVersion: result.state.stateVersion,
    },
  });
  const replay = replayEvents(
    initial,
    result.state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

it("uses the native payment split without charging bad-publicity credits to the turn budget", () => {
  const f = trioFixture([1220]);
  // Controlled current funding, followed by a freely selected native plan head.
  f.state.runner.credits = 1;
  f.state.run!.badPublicityCredits = 1;
  const input = inputFor(f);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("break_subroutine");
  expect(action.runnerRunActionQuote).toMatchObject({
    complete: true,
    price: 2,
    payment: {
      normalCreditsSpent: 1,
      badPublicityCreditsSpent: 1,
      hostedCreditsSpent: 0,
      temporaryRunCreditsSpent: 0,
    },
  });
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.credits).toBe(0);
  expect(result.state.run!.badPublicityCredits).toBe(0);
  expect(result.state.runner.heap).toContain(f.ids[0]);
});

it("uses the current finite break through the native run owner, paying and consuming its actual source", () => {
  const f = trioFixture([1220]);
  const input = inputFor(f);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(action.type).toBe("break_subroutine");
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.runner.heap).toContain(f.ids[0]);
  expect(result.state.runner.credits).toBe(f.state.runner.credits - 2);
  expect(result.state.run!.brokenSubroutineIndexes).toEqual([0]);
  const replay = replayEvents(
    f.initial,
    result.state.eventLog.slice(f.initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});
