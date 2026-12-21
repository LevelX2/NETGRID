import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpScoredAgendaFreeRezOptionId } from "./score-choice-binding";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  boltHole,
  prepareHiddenScore,
} from "../../../../../tests/cards/negotiated-exchange/score-interrupt-fixture";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";

afterEach(resetResidentPlanPortfolioMemory);

it("uses the bound Requisition target after the single native Runner pass, not after an unrelated version gap", () => {
  const { state: before, agenda } = prepareHiddenScore(boltHole, 424);
  const target = addRezzedCorpIceForTest(before, 449, "hq", "priority-target");
  Object.assign(before.cardInstances[target]!, {
    rezzed: false,
    faceup: false,
  });
  before.corp.clicks = 0;
  const scoreInput = nativeInput(before, "corp");
  const score = chooseAiAction(scoreInput);
  const scoreAction = scoreInput.legalActions.find(
    (a) => a.actionId === score.actionId,
  )!;
  expect(scoreAction).toMatchObject({ type: "score_agenda", source: agenda });
  const scored = apply(before, scoreAction);
  expect(scored.pendingChoice).toMatchObject({
    source: "scored_agenda.runner_bonus_response",
    side: "runner",
  });
  const passed = apply(
    scored,
    offered(scored, "runner", (a) => a.type === "resolve_choice"),
    { choiceId: scored.pendingChoice!.choiceId, selectedOptionIds: ["pass"] },
  );
  expect(passed.stateVersion).toBe(before.stateVersion + 2);
  const input = nativeInput(passed, "corp");
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.stateVersion).toBe(before.stateVersion);
  // A resolution event with the same version but no native free-Rez opening
  // is not proof of this Score effect.
  const unproven = structuredClone(input);
  for (const events of [unproven.eventTail, unproven.playerView.publicEvents])
    for (const event of events)
      if (event.stateVersionAfter === passed.stateVersion)
        delete event.publicPayload.scoredAgendaFreeRezChoiceOpened;
  expect(() =>
    selectedCorpScoredAgendaFreeRezOptionId(
      unproven,
      unproven.legalActions[0]!,
      unproven.playerView.pendingChoice!,
      unproven.playerView.pendingChoice!.options,
      portfolio,
    ),
  ).toThrow(PlanResolutionFailure);
  const resolve = chooseAiAction(input);
  expect(resolve).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: { selectedOptionIds: [`rez_${target}_fixed`] },
  });
  expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
    portfolio.executorInstanceId,
  );
  const after = apply(
    passed,
    input.legalActions.find((a) => a.actionId === resolve.actionId)!,
    resolve.selectedChoices,
  );
  expect(after.cardInstances[target]!.rezzed).toBe(true);
  expect(after.corp.credits).toBe(passed.corp.credits);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});
