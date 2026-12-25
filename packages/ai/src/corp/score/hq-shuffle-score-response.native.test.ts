import { afterEach, expect, it } from "vitest";
import { hashState, replayEvents, validateGameState } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { residentCorpScoredAgendaHqShuffleBinding } from "./score-choice-binding";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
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

it("uses the bound Corporate Downsizing shuffle only after the actual Runner pass opens it", () => {
  const { state: before, agenda } = prepareHiddenScore(boltHole, 406);
  const knownAgenda = moveCorpCardToHq(before, 588);
  before.corp.clicks = 0;
  const scoreInput = nativeInput(before, "corp");
  const score = chooseAiAction(scoreInput);
  const scoreAction = scoreInput.legalActions.find(
    (action) => action.actionId === score.actionId,
  )!;
  expect(scoreAction).toMatchObject({ type: "score_agenda", source: agenda });
  const scored = apply(before, scoreAction);
  expect(scored.pendingChoice).toMatchObject({
    source: "scored_agenda.runner_bonus_response",
    side: "runner",
  });
  const passed = apply(
    scored,
    offered(scored, "runner", (action) => action.type === "resolve_choice"),
    { choiceId: scored.pendingChoice!.choiceId, selectedOptionIds: ["pass"] },
  );
  expect(passed.stateVersion).toBe(before.stateVersion + 2);
  const input = nativeInput(passed, "corp");
  const pending = input.playerView.pendingChoice!;
  expect(pending.continuation).toMatchObject({
    family: "corp_scored_agenda_hq_shuffle",
    agendaInstanceId: agenda,
    originActionId: scoreAction.actionId,
  });
  expect(pending.options.some(({ value }) => value === knownAgenda)).toBe(true);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(portfolio.stateVersion).toBe(before.stateVersion);

  const unproven = structuredClone(input);
  for (const events of [unproven.eventTail, unproven.playerView.publicEvents])
    for (const event of events)
      if (event.stateVersionAfter === passed.stateVersion)
        delete event.publicPayload.hiddenZoneAction;
  expect(() =>
    residentCorpScoredAgendaHqShuffleBinding(
      unproven,
      unproven.legalActions[0]!,
      unproven.playerView.pendingChoice!,
      unproven.playerView.pendingChoice!.options,
      portfolio,
    ),
  ).toThrow(PlanResolutionFailure);

  const binding = residentCorpScoredAgendaHqShuffleBinding(
    input,
    input.legalActions[0]!,
    pending,
    pending.options,
    portfolio,
  );
  expect(binding.planInstanceId).toBe(portfolio.executorInstanceId);
  const resolve = chooseAiAction(input);
  expect(resolve).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: {
      choiceId: pending.choiceId,
      selectedOptionIds: binding.selectedOptionIds,
    },
  });
  const after = apply(
    passed,
    input.legalActions.find((action) => action.actionId === resolve.actionId)!,
    resolve.selectedChoices,
  );
  const selectedIds = pending.options.filter((option) =>
    binding.selectedOptionIds.includes(option.id)).map((option) => String(option.value));
  expect(selectedIds).toHaveLength(binding.selectedOptionIds.length);
  const selectedPoints = selectedIds.reduce((sum, id) => {
    const card = input.playerView.own.gripOrHq.find((known) => known.instanceId === id)!;
    expect(card.type).toBe("agenda");
    expect(typeof card.agendaPoints).toBe("number");
    return sum + card.agendaPoints!;
  }, 0);
  expect([...after.corp.hq].sort()).toEqual(
    passed.corp.hq.filter((id) => !selectedIds.includes(id)).sort(),
  );
  expect([...after.corp.rd].sort()).toEqual([...passed.corp.rd, ...selectedIds].sort());
  expect(after.corp.credits).toBe(passed.corp.credits + 2 * selectedPoints);
  expect(after.corp.scoreArea).toContain(agenda);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});
