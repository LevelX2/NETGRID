import { readFileSync } from "node:fs";
import type { PublicGameEvent } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { reconstructBeliefState } from "../../belief-state";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Captured = Omit<
  AiDecisionInputWithDeckCapabilities,
  "eventTail" | "playerView"
> & {
  playerView: Omit<
    AiDecisionInputWithDeckCapabilities["playerView"],
    "publicEvents" | "legalActions"
  >;
};

const file = JSON.parse(
  readFileSync(
    new URL("./fixtures/match-8f30c573-hq-followup.json", import.meta.url),
    "utf8",
  ),
) as {
  matchId: string;
  checkpoints: {
    decisionIndex: number;
    stateHash: string;
    stateVersion: number;
    originalActionId: string;
    publicEventCount: number;
    eventTailIds: number[];
    input: Captured;
    runtime: AiRuntimeCheckpointV1;
  }[];
  events: PublicGameEvent[];
};

function inputAt(decisionIndex: number): AiDecisionInputWithDeckCapabilities {
  const point = file.checkpoints.find(
    (candidate) => candidate.decisionIndex === decisionIndex,
  );
  if (!point) throw new Error("Missing historical decision " + decisionIndex);
  const original = structuredClone(point.input);
  const publicEvents = file.events.slice(0, point.publicEventCount);
  const byId = new Map(publicEvents.map((event) => [event.eventId, event]));
  expect(publicEvents.at(-1)?.stateHashAfter).toBe(point.stateHash);
  expect(original.matchId).toBe(file.matchId);
  expect(original.playerView.stateVersion).toBe(point.stateVersion);
  expect(point.originalActionId).toBe(decisionIndex === 142 ? "r7" : "rs.hq");
  const input: AiDecisionInputWithDeckCapabilities = {
    ...original,
    playerView: {
      ...original.playerView,
      legalActions: original.legalActions,
      publicEvents,
    },
    eventTail: point.eventTailIds.map((id) => {
      const event = byId.get(id);
      if (!event) throw new Error("Missing event tail entry " + id);
      return event;
    }),
  };
  const deckSnapshotId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckSnapshotId) throw new Error("Missing historical deck snapshot");
  restoreAiRuntimeCheckpoint(
    input,
    deckSnapshotId,
    structuredClone(point.runtime),
    { preserveLiveCommitment: true },
  );
  return input;
}

afterEach(resetResidentPlanPortfolioMemory);

it("uses the same Dreff economics at D131 run entry and at D142 offered trash", () => {
  const entry = inputAt(131);
  const inventory =
    reconstructBeliefState(entry).runnerOpponentModel!.hqHandMemory;
  expect(inventory).toMatchObject({ allCardsKnown: true, knownCount: 5 });
  const hq = evaluateRunnerRunTargets({ input: entry }).find(
    ({ actionId }) => actionId === "rs.hq",
  );
  expect(hq).toMatchObject({ pathCost: 0, accessPayoff: "known_low_value" });
  expect(hq?.evidence).toEqual(
    expect.arrayContaining([
      "runner_access_trash_target:570",
      "runner_access_trash_credits_after:9",
      "runner_access_trash_required_reserve:10",
    ]),
  );
  const alternative = chooseAiAction(entry);
  expect(alternative.actionId).toBe("rs.rd");
  expect(
    alternative.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");

  const window = inputAt(142);
  expect(window.legalActions).toContainEqual(
    expect.objectContaining({
      type: "trash_accessed_card",
      costs: [{ credits: 3 }],
    }),
  );
  const outcome = chooseAiAction(window);
  expect(outcome.actionId).toBe("r7");
  expect(outcome.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
});

it("consumes the HQ cadence after a repeated observation at D146", () => {
  const input = inputAt(146);
  const route = evaluateRunnerRunTargets({ input }).find(
    ({ actionId }) => actionId === "rs.hq",
  );
  expect(route?.hqAccess?.informationChance).toBeGreaterThan(0);
  expect(input.legalActions.some(({ actionId }) => actionId === "rs.hq")).toBe(
    true,
  );
  const decision = chooseAiAction(input);
  const hq = decision.decisionDebug?.actionAlternatives?.find(
    ({ actionId }) => actionId === "rs.hq",
  );
  expect(decision.actionId).not.toBe("rs.hq");
  expect(
    hq?.whyNot?.some((reason) => reason.includes("cadence_consumed:hq")),
  ).toBe(true);
});

it("keeps the two-credit route legal at D306 and uses its actual cost against limited information", () => {
  const input = inputAt(306);
  const route = evaluateRunnerRunTargets({ input }).find(
    ({ actionId }) => actionId === "rs.hq",
  );
  expect(route).toMatchObject({
    pathCost: 2,
    hqAccess: { informationChance: 0.2 },
  });
  expect(chooseAiAction(input).actionId).not.toBe("rs.hq");
});
