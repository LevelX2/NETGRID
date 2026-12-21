import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  scoreFixture,
  apply,
  offered,
  assertReplay,
} from "../../../../../tests/maintenance-window/basic-native-batch/fixture";
import { trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";
import type { GameState } from "@netgrid/shared";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  boltHole,
  hollowVictory,
  prepareHiddenScore,
} from "../../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "corp")
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "optional-score-draw",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
function decide(state: GameState) {
  const input = inputFor(state),
    before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return {
    input,
    decision,
    action,
    plan,
    state: apply(state, action, decision.selectedChoices),
  };
}
it.each([
  { rd: 2, replacement: false, amount: 0 },
  { rd: 3, replacement: false, amount: 1 },
  { rd: 4, replacement: false, amount: 2 },
  { rd: 4, replacement: true, amount: 1 },
  { rd: 3, replacement: true, amount: 0 },
  { rd: 6, replacement: true, amount: 3 },
  { rd: 6, replacement: true, amount: 1, hand: 4 },
])(
  "preserves the full next mandatory draw after the freely chosen score head: %j",
  ({ rd, replacement, amount, hand = 0 }) => {
    let before = scoreFixture();
    for (let n = 0; n < 1; n++) {
      const agenda = addRezzedCorpRootForTest(
        before,
        7,
        `r${n + 10}`,
        `optional-score-mandatory-${n}`,
      );
      before.cardInstances[agenda]!.advancementCounters = 3;
      before = apply(
        before,
        offered(
          before,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        ),
      );
    }
    if (replacement)
      addRezzedCorpRootForTest(before, 29, "r20", "optional-score-replacement");
    for (const id of before.corp.rd.splice(
      before.corp.rd.length - hand,
      hand,
    )) {
      before.corp.hq.push(id);
      before.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    }
    trimRd(before, rd);
    before.corp.clicks = 0;
    const head = decide(before);
    expect(head.action.type).toBe("score_agenda");
    expect(head.action.corpScoreDrawQuote).toMatchObject({
      complete: true,
      maximum: 3,
      handCount: hand,
      rdCount: rd,
    });
    expect(JSON.stringify(getPlayerView(before, "runner"))).not.toContain(
      "corpScoreDrawQuote",
    );
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(before, "corp"))),
    ).not.toContain("corpScoreDrawQuote");
    expect(head.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(head.plan.route).toMatchObject({
      actionId: head.action.actionId,
      stateVersion: before.stateVersion,
      planInstanceId: head.plan.selectedStep!.planInstanceId,
      stepId: head.plan.selectedStep!.stepId,
    });
    const choice = decide(head.state);
    expect(choice.input.playerView.pendingChoice!.options).toHaveLength(4);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(head.state, "corp"))),
    ).not.toContain("corpDrawChoiceQuote");
    expect(choice.decision.selectedChoices?.selectedOptionIds).toEqual([
      `draw_${amount}`,
    ]);
    let state = choice.state;
    for (let n = 0; state.pendingChoice && n < 4; n++)
      state = decide(state).state;
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    expect(state.winner).toBeNull();
    assertReplay(before, state);
  },
);

it.each(["missing", "version", "source", "maximum", "horizon", "options"])(
  "rejects damaged score preparation: %s",
  (mode) => {
    const input = inputFor(scoreFixture(6)),
      action = input.legalActions.find((a) => a.type === "score_agenda")!,
      q = action.corpScoreDrawQuote!;
    if (!q.complete) throw Error(q.reason);
    if (mode === "missing") delete action.corpScoreDrawQuote;
    if (mode === "version") q.stateVersion++;
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    if (mode === "maximum") q.maximum++;
    if (mode === "horizon") q.options[1]!.requiredRdCount++;
    if (mode === "options") q.options.pop();
    expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
  },
);

it.each(["missing", "version", "source", "amount", "horizon"])(
  "rejects damaged current score-draw facts: %s",
  (mode) => {
    const head = decide(scoreFixture(6)),
      input = inputFor(head.state),
      option = input.playerView.pendingChoice!.options.find(
        (o) => o.id === "draw_3",
      )!,
      q = option.corpDrawChoiceQuote!;
    if (mode === "missing") delete option.corpDrawChoiceQuote;
    if (mode === "version") q.stateVersion++;
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    if (mode === "amount") q.baseDrawCount++;
    if (mode === "horizon") q.requiredRdCount++;
    expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
  },
);

it.each([boltHole, hollowVictory])(
  "binds the private score-draw quote only to the same legal pass continuation: %i",
  (hiddenDefinition) => {
    const {
      state: before,
      agenda,
      source,
    } = prepareHiddenScore(hiddenDefinition, 648);
    before.corp.clicks = 0;
    const head = decide(before);
    expect(head.action).toMatchObject({
      type: "score_agenda",
      source: agenda,
      corpScoreDrawQuote: {
        complete: true,
        assumption: "after_runner_score_bonus_pass_before_draw",
      },
    });
    expect(head.state.pendingChoice?.source).toBe(
      "scored_agenda.runner_bonus_response",
    );
    expect(getPlayerView(head.state, "corp").pendingChoice).toBeUndefined();
    const response = offered(
      head.state,
      "runner",
      (a) => a.type === "resolve_choice",
    );
    const selection = (id: string) => ({
      choiceId: head.state.pendingChoice!.choiceId,
      selectedOptionIds: [id],
    });
    if (hiddenDefinition === hollowVictory) {
      const prevention = apply(
        head.state,
        response,
        selection(`interrupt:${source}`),
      );
      expect(prevention.corp.scoreArea).toContain(agenda);
      expect(prevention.pendingChoice).toBeUndefined();
      assertReplay(before, prevention);
    }
    const passed = apply(head.state, response, selection("pass"));
    expect(passed.stateVersion).toBe(before.stateVersion + 2);
    const origin = residentPlanPortfolioSnapshot(inputFor(passed))!;
    expect(
      origin.instances.find(
        (instance) => instance.instanceId === origin.executorInstanceId,
      ),
    ).toMatchObject({
      moduleId: "corp.score_agenda",
      instanceId: head.plan.selectedPlan?.instanceId,
    });
    const continued = decide(passed);
    const selected = continued.decision.selectedChoices?.selectedOptionIds;
    expect(selected).toHaveLength(1);
    const amountId = Array.isArray(selected) ? selected[0] : undefined;
    if (typeof amountId !== "string")
      throw Error("missing native draw amount option");
    expect(amountId).toMatch(/^draw_[0-3]$/);
    expect(continued.state.corp.hq).toHaveLength(
      passed.corp.hq.length + Number(amountId.slice(5)),
    );
    assertReplay(before, continued.state);
  },
);
