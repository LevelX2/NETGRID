import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  hashState,
  replayEvents,
  validateGameState,
  getPlayerView,
  buildMatchPlayerOffer,
} from "@netgrid/engine";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/made-to-measure-blueprint/fixture";
import { trimRd } from "../../../../../tests/maintenance-window/shift-planner/fixture";

afterEach(resetResidentPlanPortfolioMemory);
function decide(input: Parameters<typeof chooseAiAction>[0]) {
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).not.toBe(true);
  expect(JSON.stringify(input)).toBe(before);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.stateVersion).toBe(input.playerView.stateVersion);
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  return decision;
}
it.each([
  { rd: 4, replacement: false, draw: false },
  { rd: 5, replacement: false, draw: true },
  { rd: 5, replacement: true, draw: false },
  { rd: 6, replacement: true, draw: true },
])(
  "preserves the full next mandatory horizon in the actual score reward: %j",
  ({ rd, replacement, draw }) => {
    const f = fixture([671]);
    let state = f.before;
    for (let n = 0; n < 2; n++) {
      const agenda = addRezzedCorpRootForTest(
        state,
        7,
        `r${n + 10}`,
        `extra-mandatory-${n}`,
      );
      state.cardInstances[agenda]!.advancementCounters = 3;
      state = apply(
        state,
        offered(
          state,
          "corp",
          (a) => a.type === "score_agenda" && a.source === agenda,
        ),
      );
    }
    if (replacement)
      addRezzedCorpRootForTest(state, 29, "r20", "draw-replacement");
    trimRd(state, rd);
    expect(validateGameState(state).ok).toBe(true);
    const before = structuredClone(state),
      initial = nativeInput(state, "corp"),
      scoring = decide(initial);
    expect(
      initial.legalActions.find((a) => a.actionId === scoring.actionId),
    ).toMatchObject({ type: "score_agenda", source: f.agenda });
    state = apply(
      state,
      initial.legalActions.find((a) => a.actionId === scoring.actionId)!,
      scoring.selectedChoices,
    );
    const input = nativeInput(state, "corp");
    Object.assign(input, buildAiDecisionInputDto(input));
    const drawOption = input.playerView.pendingChoice!.options.find(
      (o) => o.id === "draw",
    )!;
    expect(drawOption.corpDrawChoiceQuote).toMatchObject({
      baseDrawCount: 2,
      nextMandatoryBaseDrawCount: 3,
      nextMandatoryGrossDrawCount: replacement ? 4 : 3,
      requiredRdCount: replacement ? 6 : 5,
    });
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
    ).not.toContain("corpDrawChoiceQuote");
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "corpDrawChoiceQuote",
    );
    const decision = decide(input),
      ids = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(ids)) throw Error("Missing bound option ids");
    const optionId = ids[0];
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    expect(optionId === "draw").toBe(draw);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    state = apply(state, action, decision.selectedChoices);
    for (let n = 0; state.pendingChoice && n < 4; n++) {
      const i = nativeInput(state, "corp"),
        d = decide(i);
      state = apply(
        state,
        i.legalActions.find((a) => a.actionId === d.actionId)!,
        d.selectedChoices,
      );
    }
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
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each(["missing", "choice", "source", "definition", "horizon", "mandatory"])(
  "rejects a damaged current draw option: %s",
  (mode) => {
    const f = fixture([671]),
      input = nativeInput(f.state, "corp"),
      option = input.playerView.pendingChoice!.options.find(
        (o) => o.id === "draw",
      )!,
      q = option.corpDrawChoiceQuote!;
    if (mode === "missing") delete option.corpDrawChoiceQuote;
    if (mode === "choice") q.choiceId = "foreign";
    if (mode === "source") q.sourceCardInstanceId = "foreign";
    if (mode === "definition") q.sourceDefinitionId = 646;
    if (mode === "horizon") q.requiredRdCount++;
    if (mode === "mandatory") {
      q.nextMandatoryBaseDrawCount++;
      q.nextMandatoryGrossDrawCount++;
      q.requiredRdCount++;
    }
    expect(() => chooseAiAction(input)).toThrow(PlanResolutionFailure);
  },
);
