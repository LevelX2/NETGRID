import { afterEach, expect, it } from "vitest";
import { chooseCorpAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentCorpHandArchiveChoiceFacts } from "../../../packages/ai/src/corp/hand-management/hand-archive-choice-facts";
import {
  corpHandArchiveFunctionSignals,
  selectedCorpHandArchiveOptions,
} from "../../../packages/ai/src/corp/hand-management/hand-archive-owner";
import type { GameState } from "../../../packages/shared/src/index";
import {
  candidates,
  exactHq,
  input,
} from "../repair-reactive-group/ai-fixture";
import {
  activation,
  apply,
  assertReplay,
  fixture,
  offer,
  trimRd,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

function step(state: GameState) {
  const decision = chooseCorpAction(input(state, "corp"));
  const debug = decision.decisionDebug!.planFirstDecision!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId).toBe("corp.hand_and_agenda_management");
  expect(debug.route).toMatchObject({
    actionId: decision.actionId,
    stepId: debug.selectedStep.stepId,
    planInstanceId: debug.selectedStep.planInstanceId,
  });
  const action = offer(state, "corp", (a) => a.actionId === decision.actionId);
  return {
    decision,
    action,
    after: apply(state, action, decision.selectedChoices),
  };
}

it("the real Hand owner activates the installed planner and directly binds the private permutation to the current Engine action", () => {
  const f = fixture();
  exactHq(f.state, []);
  const before = structuredClone(f.state);
  let s = step(before);
  expect(s.action.type).toBe("activated_card_ability");
  expect(s.action.source).toBe(f.source);
  const choice = s.after.pendingChoice!;
  expect(choice).toMatchObject({
    kind: "select_cards",
    selectionOrdering: "ordered",
    minSelections: 3,
    maxSelections: 3,
  });
  s = step(s.after);
  expect(s.decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  const selected = s.decision.selectedChoices!.selectedOptionIds;
  if (!Array.isArray(selected)) throw Error("Expected an ordered option array");
  expect([...selected].sort()).toEqual(choice.options.map((o) => o.id).sort());
  expect(s.after.corp.hq).toEqual([selected[0]]);
  expect(s.after.corp.clicks).toBe(before.corp.clicks - 1);
  assertReplay(before, s.after);
});

it.each([2, 3])(
  "the Hand owner directly orders every card when only %s remain in R&D",
  (size) => {
    const f = fixture();
    trimRd(f.state, size);
    const before = structuredClone(f.state);
    const state = apply(before, activation(before, f.source));
    const choice = state.pendingChoice!;
    expect(choice.options).toHaveLength(size);
    const s = step(state);
    expect(s.decision.selectedChoices?.choiceId).toBe(choice.choiceId);
    const selected = s.decision.selectedChoices!.selectedOptionIds;
    if (!Array.isArray(selected))
      throw Error("Expected an ordered option array");
    expect([...selected].sort()).toEqual([...before.corp.rd].sort());
    expect(s.after.corp.hq.at(-1)).toBe(selected[0]);
    expect(s.after.corp.rd).toEqual(selected.slice(1));
    expect(s.after.pendingChoice).toBeUndefined();
    assertReplay(before, s.after);
  },
);

it("private prefix facts fail closed for absent cards or stale Actions; the payload resolver requires the selected Hand executor", () => {
  const f = fixture();
  const state = apply(f.state, activation(f.state, f.source));
  const original = input(state, "corp");
  const action = original.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  expect(
    currentCorpHandArchiveChoiceFacts(original, action).cards.map(
      ({ option, card }) => [option.id, card.instanceId, card.definitionId],
    ),
  ).toEqual(
    state.corp.rd
      .slice(0, 3)
      .map((id) => [id, id, state.cardInstances[id]!.definitionId]),
  );
  expect(() =>
    selectedCorpHandArchiveOptions(original, action, undefined),
  ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
  for (const mode of [
    "missing_card",
    "stale_action",
    "incomplete_prefix",
  ] as const) {
    const changed = structuredClone(original);
    const changedAction = changed.legalActions.find(
      (a) => a.actionId === action.actionId,
    )!;
    if (mode === "missing_card")
      delete changed.playerView.pendingChoice!.options[0]!.card;
    else if (mode === "stale_action") changedAction.expiresAtStateVersion++;
    else changed.playerView.own.stackOrRdCount = 2;
    expect(() =>
      currentCorpHandArchiveChoiceFacts(changed, changedAction),
    ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
  }
});

it("an empty R&D provides no voluntary refill route to the Hand owner", () => {
  const f = fixture();
  exactHq(f.state, []);
  trimRd(f.state, 0);
  const i = input(f.state, "corp");
  expect(corpHandArchiveFunctionSignals(i, candidates(i))).toEqual([]);
});
