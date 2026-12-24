import { readFileSync } from "node:fs";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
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
  events: AiDecisionCheckpointV1["engine"]["eventPrefix"];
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
  const historical = input.legalActions.find(
    (offer) => offer.actionId === point.originalActionId,
  );
  if (decisionIndex === 142) {
    expect(historical).toMatchObject({
      type: "decline_trash",
      source: "game_rule",
      costs: [],
      expiresAtStateVersion: point.stateVersion,
    });
  } else {
    expect(historical).toBe(basicRun(input, "hq"));
  }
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

function basicRun(input: AiDecisionInputWithDeckCapabilities, serverId: "hq" | "rd") {
  const offers = input.legalActions.filter(
    (action) =>
      action.type === "start_run" &&
      action.source === "basic_action" &&
      action.payload?.serverId === serverId,
  );
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return offers[0]!;
}

function decide(input: AiDecisionInputWithDeckCapabilities) {
  const decision = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  return { action, decision };
}

afterEach(resetResidentPlanPortfolioMemory);

it("uses the same Dreff economics at D131 run entry and at D142 offered trash", () => {
  const entry = inputAt(131);
  const inventory =
    reconstructBeliefState(entry).runnerOpponentModel!.hqHandMemory;
  expect(inventory).toMatchObject({ allCardsKnown: true, knownCount: 5 });
  const hqRun = basicRun(entry, "hq");
  const hq = evaluateRunnerRunTargets({ input: entry }).find(
    ({ actionId }) => actionId === hqRun.actionId,
  );
  expect(hq).toMatchObject({ pathCost: 0, accessPayoff: "known_low_value" });
  expect(hq?.evidence).toEqual(
    expect.arrayContaining([
      "runner_access_trash_target:570",
      "runner_access_trash_credits_after:9",
      "runner_access_trash_required_reserve:10",
    ]),
  );
  const { action, decision: alternative } = decide(entry);
  expect(action).toBe(basicRun(entry, "rd"));
  expect(
    alternative.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");

  const window = inputAt(142);
  const accessed = window.playerView.run!.accessedCard!;
  expect(window.playerView.run!.attackedServerId).toBe("hq");
  expect(accessed.definitionId).toBe(570);
  expect(window.playerView.own.credits).toBe(12);
  expect(window.legalActions).toContainEqual(
    expect.objectContaining({
      type: "trash_accessed_card",
      source: accessed.instanceId,
      costs: [{ credits: 3 }],
    }),
  );
  const { decision: outcome, action: decline } = decide(window);
  expect(decline).toMatchObject({ type: "decline_trash", costs: [] });
  expect(outcome.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.convert_run_window",
  );
});

it("consumes the HQ cadence after a repeated observation at D146", () => {
  const input = inputAt(146);
  const offer = basicRun(input, "hq");
  const route = evaluateRunnerRunTargets({ input }).find(
    ({ actionId }) => actionId === offer.actionId,
  );
  expect(route?.hqAccess?.informationChance).toBeGreaterThan(0);
  const { decision, action } = decide(input);
  const hq = decision.decisionDebug?.actionAlternatives?.find(
    ({ actionId }) => actionId === offer.actionId,
  );
  expect(action).not.toBe(offer);
  expect(
    hq?.whyNot?.some((reason) => reason.includes("cadence_consumed:hq")),
  ).toBe(true);
});

it("keeps the two-credit route legal at D306 and uses its actual cost against limited information", () => {
  const input = inputAt(306);
  const offer = basicRun(input, "hq");
  const route = evaluateRunnerRunTargets({ input }).find(
    ({ actionId }) => actionId === offer.actionId,
  );
  expect(route).toMatchObject({
    pathCost: 2,
    hqAccess: { informationChance: 0.2 },
  });
  expect(decide(input).action).not.toBe(offer);
});
