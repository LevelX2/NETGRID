import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { corpSameTurnScoreConversionPaths } from "../../../packages/ai/src/plans/tactical-plan-corp-score-conversion";
import {
  getLegalActions,
  hashGameState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { fixture, nativeInput, apply } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it("plays and resolves the exact two-target choice through the same native Score executor", () => {
  const f = fixture();
  f.state.cardInstances[f.first]!.advancementCounters = 1;
  f.state.corp.credits = 3;
  const before = structuredClone(f.state);
  const input = nativeInput(f.state, "corp");
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.type).toBe("play_operation");
  expect([f.source, f.copy]).toContain(action.source);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  )!;
  expect(executor.moduleId).toBe("corp.score_agenda");
  const continuation = (
    executor.moduleState as {
      choiceContinuation: {
        placements: { targetCardId: string; amount: number }[];
      };
    }
  ).choiceContinuation;
  const byTarget = (
    left: { targetCardId: string },
    right: { targetCardId: string },
  ) => left.targetCardId.localeCompare(right.targetCardId);
  expect({
    ...continuation,
    placements: [...continuation.placements].sort(byTarget),
  }).toMatchObject({
    selectedActionId: action.actionId,
    selectedAtStateVersion: f.state.stateVersion,
    targetCardId: f.first,
    placements: [
      { targetCardId: f.first, amount: 2 },
      { targetCardId: f.second, amount: 1 },
    ].sort(byTarget),
  });
  const opened = apply(f.state, action, decision.selectedChoices);
  const choiceInput = nativeInput(opened, "corp");
  const choiceDecision = chooseAiAction(choiceInput);
  expect(choiceDecision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const choiceAction = choiceInput.legalActions.find(
    (a) => a.actionId === choiceDecision.actionId,
  )!;
  expect(choiceAction.type).toBe("resolve_choice");
  expect(residentPlanPortfolioSnapshot(choiceInput)!.executorInstanceId).toBe(
    executor.instanceId,
  );
  const done = apply(opened, choiceAction, choiceDecision.selectedChoices);
  expect(done.cardInstances[f.first]!.advancementCounters).toBe(3);
  expect(done.cardInstances[f.second]!.advancementCounters).toBe(
    before.cardInstances[f.second]!.advancementCounters! + 1,
  );
  expect(
    getLegalActions(done, "corp").some(
      (a) => a.type === "score_agenda" && a.source === f.first,
    ),
  ).toBe(true);
  const replay = replayEvents(
    before,
    done.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(done));
});

it("does not claim three counters on one target or invent the missing second target", () => {
  const f = fixture();
  f.state.corp.credits = 3;
  expect(
    corpSameTurnScoreConversionPaths(nativeInput(f.state, "corp")),
  ).toEqual([]);
  f.state.corp.servers.find((s) => s.root.includes(f.second))!.root = [];
  f.state.cardInstances[f.second]!.zone = { side: "corp", zone: "hq" };
  f.state.corp.hq.push(f.second);
  f.state.cardInstances[f.first]!.advancementCounters = 1;
  expect(
    corpSameTurnScoreConversionPaths(nativeInput(f.state, "corp")),
  ).toEqual([]);
});
