import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpScoredAgendaSubtypeRevealOptionIds } from "./score-choice-binding";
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

it("binds Superior Net Barriers to the exact scored agenda and complete native reveal offer after the Runner response", () => {
  const { state: before, agenda } = prepareHiddenScore(boltHole, 431);
  const target = addRezzedCorpIceForTest(before, 491, "hq", "hidden-wall");
  before.cardInstances[target]!.rezzed = false;
  before.cardInstances[target]!.faceup = false;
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
  expect(input.playerView.pendingChoice).toMatchObject({
    sourceCardInstanceId: agenda,
    sourceCardDefinitionId: 431,
    visibility: "hidden_info_barrier",
  });
  expect(input.playerView.publicEvents.at(-1)?.publicPayload).toMatchObject({
    actor: "runner",
    abilityId: "scored_subtype_reveal",
  });
  // The Runner event must prove that the exact subtype effect resumed.
  const unproven = structuredClone(input);
  for (const events of [unproven.eventTail, unproven.playerView.publicEvents])
    for (const event of events)
      if (event.stateVersionAfter === passed.stateVersion)
        delete event.publicPayload.abilityId;
  expect(() =>
    selectedCorpScoredAgendaSubtypeRevealOptionIds(
      unproven,
      unproven.legalActions[0]!,
      unproven.playerView.pendingChoice!,
      unproven.playerView.pendingChoice!.options,
      portfolio,
    ),
  ).toThrow(PlanResolutionFailure);
  const wrongAgenda = structuredClone(input);
  const wrongChoice = wrongAgenda.playerView.pendingChoice!;
  wrongChoice.sourceCardDefinitionId = 416;
  expect(() =>
    selectedCorpScoredAgendaSubtypeRevealOptionIds(
      wrongAgenda,
      wrongAgenda.legalActions[0]!,
      wrongChoice,
      wrongChoice.options,
      portfolio,
    ),
  ).toThrow(PlanResolutionFailure);
  const resolve = chooseAiAction(input);
  expect(resolve).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: { selectedOptionIds: [`card_${target}`] },
  });
  expect(residentPlanPortfolioSnapshot(input)?.executorInstanceId).toBe(
    portfolio.executorInstanceId,
  );
  const after = apply(
    passed,
    input.legalActions.find((a) => a.actionId === resolve.actionId)!,
    resolve.selectedChoices,
  );
  expect(after.cardInstances[target]!.faceup).toBe(true);
  expect(after.cardInstances[target]!.rezzed).toBe(false);
  expect(after.corp.credits).toBe(passed.corp.credits + 1);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});
