import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import cp01Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-01.json";
import cp02Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-02.json";
import cp03Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-03.json";
import cp04Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-04.json";
import cp05Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-05.json";
import cp06Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-06.json";
import cp07Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-manhunt-execution-07.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
} from "./public-runner-rig-companion.test-support";
import {
  runAiDecisionCheckpoint,
  type AiDecisionCheckpointRunResult,
} from "./checkpoint-runner";

describe("Manhunt execution refinement exact decision checkpoints", () => {
  it.each([cp04Json, cp05Json])(
    "keeps concealed Runner background closed in capture $checkpointId",
    (json) => {
      const original = structuredClone(
        json,
      ) as unknown as AiDecisionCheckpointV1;
      expectConcealedRunnerFutureQuotesClosed(original);
      const result = runAiDecisionCheckpoint(original);
      expect(result.ok, diagnostic(result)).toBe(true);
    },
  );
  it("reacts to repeated R&D access before opening another remote", () => {
    const result = runAiDecisionCheckpoint(fixture(cp01Json));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("still protects HQ first when the opening agenda is exposed there", () => {
    const result = runAiDecisionCheckpoint(fixture(cp07Json));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("retains Scorched Earth while the deck still has reachable tag sources", () => {
    const result = runAiDecisionCheckpoint(fixture(cp02Json));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("does not buy a tag after every immediate damage payoff is exhausted", () => {
    const result = runAiDecisionCheckpoint(fixture(cp03Json));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("prepares persistent tag pressure when a guaranteed trace would strand Scorched Earth", () => {
    const livePunishWindow = mutateFixture(cp03Json, (current) => {
      moveFirstCorpCardToHq(current, SCORCHED_EARTH);
      current.engine.testOnlyGameState.corp.credits = 5;
      current.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 525,
          },
        ],
        planExecution: {
          acceptablePlanKinds: ["corp.punish_campaign"],
          acceptableCapabilities: ["punish_prepare"],
          requiredAssessmentEvidence: ["tag_punish_ontology_prepare:525"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(livePunishWindow);

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("hardens the live score remote while rich Runner credits suppress weak tag pressure", () => {
    const result = runAiDecisionCheckpoint(fixture(cp04Json));

    expect(result.ok, diagnostic(result)).toBe(true);
    expectFundedStaging(result);
  });

  it("draws toward missing R&D defense with a free HQ slot when City Surveillance has no legal punish route", () => {
    const unfundedEngine = mutateFixture(cp04Json, (current) => {
      current.engine.testOnlyGameState.corp.credits = 0;
      restoreCorpScoredAgendaToRd(current);
      // Keep this counterprobe about missing score material. The source
      // checkpoint starts over HQ capacity. Reserve a slot for the requested
      // draw too: at full HQ it would overflow while even a free-to-rez ICE
      // cannot pay the four-credit R&D placement in this turn.
      moveFirstCorpCardToArchives(current, URBAN_RENEWAL);
      moveFirstCorpCardToArchives(current, CLOSED_ACCOUNTS);
      expect(current.engine.testOnlyGameState.corp.hq).toHaveLength(
        current.engine.testOnlyGameState.corp.maxHandSize - 1,
      );
      current.expectation = {
        acceptableActions: [{ type: "draw_card" }],
        planExecution: {
          acceptablePlanKinds: ["corp.defend_servers"],
          acceptableCapabilities: ["allocate_server_defense"],
          requiredAssessmentEvidence: ["corp_missing_concrete_defense_draw:rd"],
        },
      };
    });

    const result = runAiDecisionCheckpoint(unfundedEngine);

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("hardens the strategic score remote when no agenda remains stealable in HQ", () => {
    const result = runAiDecisionCheckpoint(fixture(cp05Json));

    expect(result.ok, diagnostic(result)).toBe(true);
    expectFundedStaging(result);
    expect(result.decision?.decisionDebug?.planKind).toBe(
      "corp.defend_servers",
    );
  });

  it("does not invent an unmeasurable HQ layer for a restored matchpoint agenda", () => {
    const liveAgendaInventory = mutateFixture(cp05Json, (current) => {
      restoreCorpScoredAgendaToHq(current);
      // Start before installation, with one click to install and three to advance.
      current.engine.testOnlyGameState.corp.clicks = 4;
      current.expectation = {
        acceptableActions: [
          {
            type: "install_card",
            sourceDefinitionId: 408,
            targetServerId: "r1",
          },
        ],
        forbiddenActions: [{ type: "install_card", targetServerId: "hq" }],
        planExecution: {
          acceptablePlanKinds: ["corp.score_agenda"],
          acceptableCapabilities: ["install_score_agenda"],
          requiredAssessmentEvidence: [
            "corp_same_turn_score_conversion_prevents_terminal_steal:install_score_target",
          ],
        },
      };
    });

    const result = runAiDecisionCheckpoint(liveAgendaInventory);

    expect(result.ok, diagnostic(result)).toBe(true);
    expect(result.decision?.decisionDebug?.planKind).toBe("corp.score_agenda");
  });

  it("bids zero when the trace has no visible punish conversion", () => {
    const result = runAiDecisionCheckpoint(fixture(cp06Json));

    expect(result.ok, diagnostic(result)).toBe(true);
  });

  it("uses the guaranteed open-trace bid while preserving the visible payoff reserve", () => {
    const livePunishWindow = mutateFixture(cp06Json, (current) => {
      moveFirstCorpCardToHq(current, CLOSED_ACCOUNTS);
      current.expectation = { choice: { mustSelectValues: [1] } };
    });

    const result = runAiDecisionCheckpoint(livePunishWindow);

    expect(result.ok, diagnostic(result)).toBe(true);
    const optionIds = result.decision?.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(optionIds))
      throw new Error("Missing native trace bid selection");
    const selected = result.input.playerView.pendingChoice!.options.find(
      (option) => optionIds.includes(option.id),
    )!;
    expect(result.input.playerView.trace?.profile).toBe("modern_open");
    expect(result.input.playerView.own.credits - Number(selected.value)).toBe(
      4,
    );
  });

  it("still bids zero when a limit-sized bid would consume the payoff reserve", () => {
    const freeGuarantee = mutateFixture(cp06Json, (current) => {
      moveFirstCorpCardToHq(current, CLOSED_ACCOUNTS);
      current.engine.testOnlyGameState.runner.credits = 4;
      current.expectation = { choice: { mustSelectValues: [0] } };
    });

    const result = runAiDecisionCheckpoint(freeGuarantee);

    expect(result.ok, diagnostic(result)).toBe(true);
  });
});

const CHANCE_OBSERVATION = 496;
const CLOSED_ACCOUNTS = 497;
const SCORCHED_EARTH = 514;
const URBAN_RENEWAL = 519;

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
  if (value !== cp04Json && value !== cp05Json) return checkpoint;
  const companion = withPublicRunnerRigCompanion(checkpoint);
  companion.expectation = {
    acceptableActions: [
      {
        type: "install_card",
        sourceDefinitionId: 491,
        targetServerId: "new_remote",
      },
    ],
    planExecution: {
      acceptablePlanKinds: ["corp.defend_servers"],
      acceptableCapabilities: ["improve_remote_protection_path"],
    },
  };
  return companion;
}

function mutateFixture(
  value: unknown,
  mutation: (current: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const current = fixture(value);
  mutation(current);
  current.engine.stateHash = hashGameState(current.engine.testOnlyGameState);
  return current;
}

function moveFirstCorpCardToHq(
  current: AiDecisionCheckpointV1,
  definitionId: number,
): void {
  const state = current.engine.testOnlyGameState;
  const instanceId = Object.values(state.cardInstances).find(
    (card) =>
      card.owner === "corp" &&
      card.definitionId === definitionId &&
      !state.corp.hq.includes(card.instanceId),
  )?.instanceId;
  if (!instanceId) throw new Error(`Missing Corp card ${definitionId}`);

  state.corp.rd = state.corp.rd.filter((id) => id !== instanceId);
  state.corp.archives = state.corp.archives.filter((id) => id !== instanceId);
  state.corp.scoreArea = state.corp.scoreArea.filter((id) => id !== instanceId);
  state.runner.scoreArea = state.runner.scoreArea.filter(
    (id) => id !== instanceId,
  );
  for (const server of state.corp.servers) {
    server.ice = server.ice.filter((id) => id !== instanceId);
    server.root = server.root.filter((id) => id !== instanceId);
  }
  state.corp.hq.push(instanceId);
  state.cardInstances[instanceId] = {
    ...state.cardInstances[instanceId]!,
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  };
}

function moveFirstCorpCardToArchives(
  current: AiDecisionCheckpointV1,
  definitionId: number,
): void {
  const state = current.engine.testOnlyGameState;
  const instanceId = state.corp.hq.find(
    (id) => state.cardInstances[id]?.definitionId === definitionId,
  );
  if (!instanceId) throw new Error(`Missing Corp HQ card ${definitionId}`);

  state.corp.hq = state.corp.hq.filter((id) => id !== instanceId);
  state.corp.archives.push(instanceId);
  state.cardInstances[instanceId] = {
    ...state.cardInstances[instanceId]!,
    zone: { side: "corp", zone: "archives" },
    faceup: true,
    rezzed: false,
  };
}

function restoreCorpScoredAgendaToHq(current: AiDecisionCheckpointV1): void {
  const state = current.engine.testOnlyGameState;
  const agendaId = state.corp.scoreArea.pop();
  if (!agendaId) throw new Error("Missing scored Corp agenda counterprobe");
  state.corp.hq.push(agendaId);
  state.cardInstances[agendaId] = {
    ...state.cardInstances[agendaId]!,
    zone: { side: "corp", zone: "hq" },
    advancementCounters: 0,
    faceup: false,
    rezzed: false,
  };
}

function restoreCorpScoredAgendaToRd(current: AiDecisionCheckpointV1): void {
  const state = current.engine.testOnlyGameState;
  const agendaId = state.corp.scoreArea.pop();
  if (!agendaId) throw new Error("Missing scored Corp agenda counterprobe");
  state.corp.rd.push(agendaId);
  state.cardInstances[agendaId] = {
    ...state.cardInstances[agendaId]!,
    zone: { side: "corp", zone: "rd" },
    advancementCounters: 0,
    faceup: false,
    rezzed: false,
  };
}

function diagnostic(result: AiDecisionCheckpointRunResult): string {
  return JSON.stringify({
    message: result.message,
    selectedActionId: result.selectedAction?.actionId,
    selectedActionType: result.selectedAction?.type,
    selectedChoices: result.decision?.selectedChoices,
    ownHq: result.input.playerView.own.gripOrHq.map(
      (card) => card.definitionId,
    ),
    ownBoard: result.input.playerView.servers.flatMap((server) =>
      [...server.ice, ...server.root].map((card) => card.definitionId),
    ),
    ownArchives: result.input.playerView.own.heapOrArchives.map(
      (card) => card.definitionId,
    ),
    lastEvent: result.input.eventTail.at(-1)?.publicPayload,
    scoreBreakdown: result.decision?.decisionDebug?.scoreBreakdown,
  });
}

function expectFundedStaging(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
) {
  const action = result.selectedAction!;
  expect(action).toMatchObject({
    costs: [{ clicks: 1 }],
    payload: {
      placement: "ice",
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteFinalCredits: 3,
    },
  });
  expect(result.input.playerView.own.credits).toBeGreaterThanOrEqual(3);
  expect(result.decision?.evidence).toContain(
    `plan_assessment_evidence:corp_layered_remote_ice_staging:remote:strategic-score-remote:new_remote:${action.actionId}:layers_0:unrezzed_0:rez_gap_0`,
  );
}
