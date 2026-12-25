import { afterEach, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  apply,
  assertReplay,
  finishRun,
  lockedEmptyFort,
  runnerDeck,
} from "../../../../../tests/chrysalid-matrix/a-fist-in-the-jar/fixture";

afterEach(resetResidentPlanPortfolioMemory);

function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  if (!action) throw Error(JSON.stringify(decision));
  return { input, decision, action };
}

it("plans the actual empty-fort run to unlock accessible centrals, then applies it", () => {
  const f = lockedEmptyFort();
  const { action, decision } = decide(f.state);
  expect(action).toMatchObject({
    type: "start_run",
    payload: { serverId: "r1" },
  });
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.contest_remote",
  );
  const started = apply(f.state, action, decision.selectedChoices);
  expect(started.eventLog.at(-1)?.publicPayload).toMatchObject({
    runBecameSuccessful: true,
    counterMutations: [
      expect.objectContaining({
        operation: "remove",
        counterType: "jar",
        scope: { kind: "server", serverId: "r1" },
      }),
    ],
  });
  const unlocked = finishRun(started);
  expect(unlocked.runnerRunDestinationLock).toBeUndefined();
  assertReplay(f.initial, unlocked);
});

it("does not waste the final action on an empty fort when no useful same-turn follow-up exists", () => {
  const { state } = lockedEmptyFort();
  state.runner.clicks = 1;
  const { input, decision, action } = decide(state);
  expect(
    input.legalActions.some(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  ).toBe(true);
  expect(action.type).not.toBe("start_run");
  expect(decision.decisionDebug!.planFirstDecision!.assessmentEvidenceCodes).not.toContain(
    "runner_open_empty_fort_releases_persistent_destination_lock",
  );
  const next = apply(state, action, decision.selectedChoices);
  expect(next.runnerRunDestinationLock?.serverId).toBe("r1");
  assertReplay(state, next);
});
