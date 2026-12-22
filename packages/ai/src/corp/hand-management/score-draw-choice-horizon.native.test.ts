import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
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
function settleReplacement(
  state: GameState,
  source: string | undefined,
  grossCount: number,
) {
  if (!source) {
    expect(state.pendingCorpDraw).toBeUndefined();
    return state;
  }
  expect(state.winner).toBeNull();
  expect(state.pendingCorpDraw?.drawnCardIds).toHaveLength(grossCount);
  const input = nativeInput(state, "corp");
  const choice = input.playerView.pendingChoice!;
  expect(choice.sourceCardInstanceId).toBe(source);
  const decision = decide(input);
  const option = choice.options.find(
    (o) =>
      o.id === (decision.selectedChoices?.selectedOptionIds as string[])[0],
  )!;
  expect(decision.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  });
  const result = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.actionId === decision.actionId && a.type === "resolve_choice",
    ),
    decision.selectedChoices,
  );
  expect(result.pendingCorpDraw).toBeUndefined();
  expect(result.corp.rd.at(-1)).toBe(option.value);
  return result;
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
    const replacementSource = replacement
      ? addRezzedCorpRootForTest(state, 29, "r20", "draw-replacement")
      : undefined;
    // Printed reward: draw two. The two scored agendas each add one to
    // the base mandatory draw of one. Operational SPG draws one extra and
    // puts one back separately during each draw; it changes gross, not net.
    const reward = 2;
    const mandatory = 1 + 2;
    const extra = replacement ? 1 : 0;
    const rewardGross = reward + extra;
    const mandatoryGross = mandatory + extra;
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
    const choice = input.playerView.pendingChoice!;
    const drawOption = choice.options.find((o) => o.id === "draw")!;
    expect(drawOption.corpDrawChoiceQuote).toMatchObject({
      choiceId: choice.choiceId,
      optionId: drawOption.id,
      stateVersion: state.stateVersion,
      sourceCardInstanceId: f.agenda,
      sourceDefinitionId: 697,
      baseDrawCount: reward,
      grossDrawCount: rewardGross,
      rdCardsReturnedAfterDrawCount: extra,
      netRdConsumption: reward,
      nextMandatoryBaseDrawCount: mandatory,
      nextMandatoryGrossDrawCount: mandatoryGross,
      requiredRdCount: reward + mandatoryGross,
    });
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, "corp"))),
    ).not.toContain("corpDrawChoiceQuote");
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "corpDrawChoiceQuote",
    );
    const installCard = f.cards[0]!;
    const installOptions = choice.options.filter(
      (o) =>
        o.value === installCard &&
        typeof o.metadata?.targetServerId === "string",
    );
    expect(installOptions.length).toBeGreaterThan(0);
    const decision = decide(input);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const option = (draw ? [drawOption] : installOptions).find(
      (o) =>
        o.id === (decision.selectedChoices?.selectedOptionIds as string[])[0],
    )!;
    expect(option).toBeDefined();
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    });
    const hqBeforeReward = state.corp.hq.length;
    const previousForts = new Set(state.corp.servers.map((s) => s.id));
    const action = offered(
      state,
      "corp",
      (a) => a.actionId === decision.actionId && a.type === "resolve_choice",
    );
    state = apply(state, action, decision.selectedChoices);
    if (draw) {
      state = settleReplacement(state, replacementSource, rewardGross);
      expect(state.corp.hq).toHaveLength(hqBeforeReward + reward);
    } else {
      const installedFort = state.corp.servers.find((s) =>
        s.root.includes(installCard),
      );
      expect(installedFort).toBeDefined();
      const offeredFort = option.metadata?.targetServerId;
      if (offeredFort === "new_remote") {
        expect(installedFort?.kind).toBe("remote");
        expect(previousForts.has(installedFort!.id)).toBe(false);
      } else {
        expect(installedFort?.id).toBe(offeredFort);
      }
      expect(state.corp.hq).not.toContain(installCard);
    }
    expect(state.pendingChoice).toBeUndefined();
    const rdAfterReward = rd - (draw ? reward : 0);
    expect(state.corp.rd).toHaveLength(rdAfterReward);
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offered(state, "runner", (a) => a.type === "end_turn"),
    );
    const hqBeforeMandatory = state.corp.hq.length;
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = settleReplacement(state, replacementSource, mandatoryGross);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corp.rd).toHaveLength(rdAfterReward - mandatory);
    expect(state.corp.hq).toHaveLength(hqBeforeMandatory + mandatory);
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
