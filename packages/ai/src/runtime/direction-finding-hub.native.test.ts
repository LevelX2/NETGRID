import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../engine/src/index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { GameState, Side } from "@netgrid/shared";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  corpDeck,
  runnerDeck,
  main,
  startAgenda,
  replayMatches,
} from "../../../../tests/maintenance-window/direction-finding-hub/fixture";
afterEach(() => resetResidentPlanPortfolioMemory());

function nativeInput(
  state: GameState,
  side: Side = state.pendingChoice?.side ?? state.activeSide,
) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
function decide(state: GameState) {
  const input = nativeInput(state),
    before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
  const plan = decision.decisionDebug!.planFirstDecision!;
  if (state.trace?.status === "corp_start_reaction") {
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
  }
  const result = applyAction(state, {
    matchId: state.matchId,
    side: input.side,
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return { input, decision, state: result.state };
}

it("combines captured boosts in a controlled native trace before a zero-credit win", () => {
  const f = main(2, "modern_open");
  f.state.corp.credits = 0;
  f.state.runner.credits = 5;
  const started = startAgenda(f);
  let state = started.state;
  for (let n = 0; n < 2; n++) {
    const result = decide(state);
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      "boost",
    ]);
    state = result.state;
  }
  expect(state.trace?.baseStrengthBonus).toBe(6);
  for (let n = 0; state.trace && n < 8; n++) state = decide(state).state;
  expect(state.trace).toBeUndefined();
  expect(state.runner.tags).toBe(1);
  expect(state.corp.credits).toBe(0);
  replayMatches(started.initial, state);
});

it.each([
  { copies: 3, credits: 5, choices: ["pass", "boost", "boost"], tags: 1 },
  { copies: 2, credits: 10, choices: ["pass", "pass"], tags: 0 },
  { copies: 1, credits: 5, choices: ["pass"], tags: 0 },
  { copies: 2, credits: 0, choices: ["pass", "pass"], tags: 1 },
])(
  "preserves unnecessary or insufficient captured sources: %j",
  ({ copies, credits, choices, tags }) => {
    const f = main(copies, "modern_open");
    f.state.corp.credits = 0;
    f.state.runner.credits = credits;
    const started = startAgenda(f);
    let state = started.state;
    for (const choice of choices) {
      const next = decide(state);
      expect(next.decision.selectedChoices?.selectedOptionIds).toEqual([
        choice,
      ]);
      state = next.state;
    }
    expect(
      f.sources.filter((id) => state.cardInstances[id]!.maintenance),
    ).toHaveLength(choices.filter((c) => c === "boost").length);
    for (let n = 0; state.trace && n < 8; n++) state = decide(state).state;
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(tags);
    replayMatches(started.initial, state);
  },
);

it.each([
  "missing",
  "version",
  "total",
  "amount",
  "source",
  "duplicate",
  "unknown",
])("rejects damaged captured boost facts: %s", (mode) => {
  const input = nativeInput(startAgenda(main(2)).state),
    q = input.playerView.trace!.startBoostQuote!,
    s = q.sequence;
  if (!s.complete) throw Error(s.reason);
  if (mode === "missing") Reflect.deleteProperty(q, "sequence");
  if (mode === "version") q.stateVersion++;
  if (mode === "total") s.baseAfterAllBoosts++;
  if (mode === "amount") s.remainingSources[0]!.amount++;
  if (mode === "source")
    s.remainingSources[0]!.sourceCardInstanceId = "foreign";
  if (mode === "duplicate")
    s.remainingSources.push({ ...s.remainingSources[0]! });
  if (mode === "unknown") {
    Reflect.set(s, "complete", false);
    Reflect.set(s, "reason", "source_cost_response_required");
  }
  expect(() => buildAiDecisionInputDto(input)).toThrow(PlanResolutionFailure);
  expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
});

it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "applies native Defense choices and the subsequent paid trace in %s",
  (profile) => {
    const f = main(2, profile);
    f.state.runner.credits = profile === "classic_blind" ? 2 : 3;
    const started = startAgenda(f);
    let state = started.state;
    for (const expected of profile === "classic_blind_corp_ties"
      ? ["pass", "pass"]
      : ["boost", "pass"]) {
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        decisionId: "trace-boost-" + profile + expected,
        ownDeckSnapshot: {
          deckSnapshotId: corpDeck.id,
          side: "corp",
          cards: corpDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      expect(buildAiDecisionInputDto(input).playerView.trace).toEqual(
        input.playerView.trace,
      );
      const decision = chooseAiAction(input);
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.timeoutUsed).toBe(false);
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(plan.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.selectedStep!.planInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
      expect(decision.selectedChoices?.selectedOptionIds).toEqual([expected]);
      if (!decision.actionId) throw Error("missing native trace action");
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
    }
    expect(state.cardInstances[f.sources[0]!]!.maintenance === true).toBe(
      profile !== "classic_blind_corp_ties",
    );
    expect(state.cardInstances[f.sources[1]!]!.maintenance).not.toBe(true);
    expect(state.trace?.baseStrengthBonus ?? 0).toBe(
      profile === "classic_blind_corp_ties" ? 0 : 3,
    );
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    if (!decision.actionId) throw Error("missing native bid");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    for (let n = 0; n < 8 && state.trace; n++) {
      const side = state.pendingChoice?.side ?? state.activeSide;
      const deck = side === "runner" ? runnerDeck : corpDeck;
      const nextInput = buildAiDecisionInput(state, side, {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: deck.id,
          side,
          cards: deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const next = chooseAiAction(nextInput);
      expect(next.fallbackUsed).toBe(false);
      expect(next.timeoutUsed).toBe(false);
      if (!next.actionId) throw Error("missing native trace continuation");
      const applied = applyAction(state, {
        matchId: state.matchId,
        side,
        actionId: next.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: next.selectedChoices!,
      });
      if (!applied.ok) throw Error(JSON.stringify(applied.error));
      state = applied.state;
    }
    expect(state.trace).toBeUndefined();
    expect(state.runner.tags).toBe(1);
    replayMatches(started.initial, state);
  },
);
