import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { addCardCounter, cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { selectedDefenseRezSubtype } from "../../../packages/ai/src/corp/defense/rez-subtype";
import { fixture, install, rez, select } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([false, true])(
  "chooses the mandatory public subtype through the native Defense plan (re-rez: %s)",
  (reRez) => {
    const f = fixture(),
      installed = install(f.s);
    let s = rez(installed.s, installed.source);
    if (reRez) {
      s = select(s, "code_gate");
      s.cardInstances[installed.source]!.rezzed = false;
      s.cardInstances[installed.source]!.faceup = false;
      s = rez(s, installed.source);
    }
    const before = structuredClone(s);
    const input = buildAiDecisionInput(before, "corp", {
      difficulty: "hard",
      decisionId: "calibration-choice-native",
      ownDeckSnapshot: {
        deckSnapshotId: f.corpDeck.id,
        side: "corp",
        cards: f.corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedStep).toBeDefined();
    expect(debug.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: before.stateVersion,
      planInstanceId: debug.selectedStep!.planInstanceId,
      stepId: debug.selectedStep!.stepId,
    });
    expect(debug.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(decision.selectedChoices).toMatchObject({
      choiceId: before.pendingChoice!.choiceId,
      selectedOptionIds: ["wall"],
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(() => selectedDefenseRezSubtype(input, action, undefined)).toThrow();
    const result = applyAction(before, {
      matchId: before.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: before.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.cardInstances[installed.source]!.selectedSubtype).toBe(
      "wall",
    );
    expect(result.state.pendingChoice).toBeUndefined();
    const replay = replayEvents(
      before,
      result.state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(hashState(replay.state)).toBe(hashState(result.state));
  },
);

it("chooses the free start repair with the native Defense plan", () => {
  const f = fixture();
  const installed = install(f.s);
  let s = select(rez(installed.s, installed.source), "wall");
  addCardCounter(s, f.low, "strain", 2);
  for (const side of ["corp", "runner"] as const) {
    s = apply(s, side, (a) => a.type === "end_turn");
    while (s.pendingChoice?.source === "discard_phase") {
      const { options, minSelections } = s.pendingChoice;
      s = applyChoices(s, s.pendingChoice.side, options.slice(0, minSelections).map((o) => String(o.id)));
    }
  }
  expect(s.pendingChoice?.source).toBe("corp_start.subtype_strain_repair");
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard", decisionId: "calibration-repair-native",
    ownDeckSnapshot: {
      deckSnapshotId: f.corpDeck.id,
      side: "corp",
      cards: f.corpDeck.cards.map((c) => ({cardId: c.id, quantity: c.quantity})),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(decision.selectedChoices).toMatchObject({
    choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [`repair:${f.low}`],
  });
  const result = applyAction(s, {
    matchId: s.matchId, side: "corp", actionId: decision.actionId!,
    clientKnownStateVersion: s.stateVersion, selectedChoices: decision.selectedChoices!,
  });
  expect(result.ok).toBe(true);
  if (result.ok) expect(cardCounter(result.state, f.low, "strain")).toBe(1);
});
