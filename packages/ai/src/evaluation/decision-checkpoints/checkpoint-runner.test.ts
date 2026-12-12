import {
  applyAction,
  createGameAfterSetup,
  DEMO_DECKS,
  getLegalActions,
  hashGameState,
} from "@netgrid/engine";
import { beforeEach, describe, expect, it } from "vitest";

import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  AI_DECISION_CHECKPOINT_SCHEMA_VERSION,
  type AiDecisionCheckpointV1,
} from "./checkpoint-types";
import {
  AiDecisionCheckpointValidationError,
  validateAiDecisionCheckpoint,
} from "./checkpoint-validation";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION } from "./runtime-checkpoint";

describe("AI decision checkpoints", () => {
  beforeEach(() => resetResidentPlanPortfolioMemory());

  it.each(["exactActionId", "requiredAction", "acceptablePlanKinds"])(
    "rejects the unsupported %s expectation instead of silently ignoring it",
    (key) => {
      const current = fixture();
      Object.assign(current.expectation, { [key]: "must-not-be-ignored" });
      expect(() => runAiDecisionCheckpoint(current)).toThrowError(
        `Unsupported checkpoint expectation fields: ${key}`,
      );
    },
  );

  it.each([
    [
      {
        acceptableActions: [{ type: "mandatory_draw", sourceDefinitonId: 17 }],
      },
      "acceptableActions[0].sourceDefinitonId",
    ],
    [{ choice: { mustSelectValue: [1] } }, "choice.mustSelectValue"],
    [{ choice: { mustNotSelectValues: [] } }, "choice.mustNotSelectValues"],
    [
      { discardChoice: { mustDiscardDefinitionIds: ["5"] } },
      "discardChoice.mustDiscardDefinitionIds",
    ],
    [
      { planExecution: { acceptablePlanKind: ["corp.score_agenda"] } },
      "planExecution.acceptablePlanKind",
    ],
    [
      { strategicIntent: { acceptableFamilies: [] } },
      "strategicIntent.acceptableFamilies",
    ],
    [{ selectedScoreBreakdown: {} }, "selectedScoreBreakdown"],
    [{ decisionChain: { selectionRoute: "" } }, "decisionChain.selectionRoute"],
    [
      { acceptableActions: [{ actionId: " " }] },
      "acceptableActions[0].actionId",
    ],
    [
      { forbiddenActions: [{ sourceDefinitionId: 0 }] },
      "forbiddenActions[0].sourceDefinitionId",
    ],
    [{ runTargets: [{ pathCost: null }] }, "runTargets[0].pathCost"],
    [{ forbiddenActions: [{}] }, "forbiddenActions[0]"],
    [
      {
        runTargets: [
          { targetServerId: "hq", action: { actionType: "start_run" } },
        ],
      },
      "runTargets[0].action.actionType",
    ],
    [{ runTargets: [{ serverId: "hq" }] }, "runTargets[0].serverId"],
    [
      { decisionChain: { planMappedAction: { hostedCreditsTakeAmount: 3 } } },
      "decisionChain.planMappedAction.hostedCreditsTakeAmount",
    ],
  ] as const)(
    "rejects an invalid nested condition at %s",
    (expectation, path) => {
      const current = fixture();
      Object.assign(current.expectation, expectation);
      expect(() => validateAiDecisionCheckpoint(current)).toThrowError(path);
    },
  );

  it("enforces an exact current action through the supported action matcher", () => {
    const current = fixture();
    const baseline = runAiDecisionCheckpoint(current);
    current.expectation.acceptableActions = [
      { actionId: baseline.selectedAction!.actionId },
    ];
    expect(runAiDecisionCheckpoint(current).ok).toBe(true);
    current.expectation.acceptableActions = [{ actionId: "wrong-action" }];
    expect(runAiDecisionCheckpoint(current)).toMatchObject({
      ok: false,
      code: "behavior_regression",
      message: expect.stringContaining("acceptable_action"),
    });
  });

  it("runs a versioned fixture through Engine input and the productive chooser", () => {
    const result = runAiDecisionCheckpoint(fixture());

    expect(result).toMatchObject({
      ok: true,
      selectedAction: { type: "mandatory_draw" },
    });
    expect(
      result.input.legalActions.some(
        (action) => action.actionId === result.decision?.actionId,
      ),
    ).toBe(true);
  });

  it("matches stable strategic-intent expectations after the productive chooser", () => {
    const baseline = runAiDecisionCheckpoint(fixture());
    const primaryStrategyId = baseline.strategicIntent?.primaryStrategyId;
    const family = baseline.strategicIntent?.state.primaryStrategy.family;
    if (!primaryStrategyId || !family) {
      throw new Error("Missing strategic intent in checkpoint smoke fixture");
    }

    const accepted = fixture();
    accepted.expectation.strategicIntent = {
      acceptablePrimaryStrategyIds: [primaryStrategyId],
      acceptableFamilies: [family],
      forbiddenTargetKinds: ["survival"],
    };
    expect(runAiDecisionCheckpoint(accepted)).toMatchObject({ ok: true });

    const rejected = fixture();
    rejected.expectation.strategicIntent = {
      forbiddenPrimaryStrategyIds: [primaryStrategyId],
    };
    expect(runAiDecisionCheckpoint(rejected)).toMatchObject({
      ok: false,
      code: "behavior_regression",
    });
  });

  it("matches plan-first executor and capability contracts without reviving action scores", () => {
    const current = corpMainFixture();
    const baseline = runAiDecisionCheckpoint(current);
    const planId = baseline.decision?.decisionDebug?.planId;
    const planKind = baseline.decision?.decisionDebug?.planKind;
    const capability = baseline.decision?.evidence
      ?.find((entry) => entry.startsWith("plan_step_capability:"))
      ?.slice("plan_step_capability:".length);
    if (!planId || !planKind || !capability) {
      throw new Error("Missing plan-first execution diagnostics");
    }

    const accepted = structuredClone(current);
    accepted.expectation = {
      planExecution: {
        acceptablePlanIds: [planId],
        acceptablePlanKinds: [planKind],
        acceptableCapabilities: [capability],
      },
    };
    expect(runAiDecisionCheckpoint(accepted)).toMatchObject({ ok: true });

    const rejected = structuredClone(current);
    rejected.expectation = {
      planExecution: {
        forbiddenPlanKinds: [planKind],
        forbiddenCapabilities: [capability],
      },
    };
    expect(runAiDecisionCheckpoint(rejected)).toMatchObject({
      ok: false,
      code: "behavior_regression",
    });
  });

  it("rejects forbidden transport fields before the chooser runs", () => {
    const current = fixture();
    current.engine.eventPrefix = [
      {
        eventId: 1,
        type: "unsafe",
        stateVersionBefore: 0,
        stateVersionAfter: 0,
        stateHashAfter: current.engine.stateHash,
        publicPayload: { sessionToken: "must-not-be-captured" },
      },
    ];

    expect(() => validateAiDecisionCheckpoint(current)).toThrowError(
      AiDecisionCheckpointValidationError,
    );
    try {
      validateAiDecisionCheckpoint(current);
    } catch (error) {
      expect(error).toMatchObject({ code: "fixture_redaction_violation" });
    }
  });
});

const PROFILE = "checkpoint-test-corp";
const DECK: AiDeckStrategyDeckSnapshot = {
  deckSnapshotId: "checkpoint-test-corp-deck",
  sourceDeckId: DEMO_DECKS.demo_corp_001.id,
  side: "corp",
  cards: DEMO_DECKS.demo_corp_001.cards.map((card) => ({
    cardId: card.id,
    quantity: card.quantity,
  })),
};

function fixture(): AiDecisionCheckpointV1 {
  const state = createGameAfterSetup({
    seed: "decision-checkpoint-runner",
    agendaPointsToWin: 7,
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  return {
    schemaVersion: AI_DECISION_CHECKPOINT_SCHEMA_VERSION,
    checkpointId: "checkpoint-runner-smoke",
    source: {
      kind: "synthetic_companion",
      findingId: "checkpoint-runner-smoke",
      capturedAt: "2026-07-12T00:00:00.000Z",
      matchId: state.matchId,
      stateVersion: state.stateVersion,
    },
    compatibility: {
      engineSchemaVersion: state.baseline.engineSchemaVersion,
      aiRuntimeCheckpointVersion: AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION,
    },
    actor: "corp",
    difficulty: "hard",
    profileId: PROFILE,
    deckSnapshot: DECK,
    engine: {
      stateVersion: state.stateVersion,
      stateHash: hashGameState(state),
      testOnlyGameState: state,
      eventPrefix: [],
    },
    runtime: { schemaVersion: AI_RUNTIME_CHECKPOINT_SCHEMA_VERSION },
    expectation: { acceptableActions: [{ type: "mandatory_draw" }] },
  };
}

function corpMainFixture(): AiDecisionCheckpointV1 {
  const current = fixture();
  const state = current.engine.testOnlyGameState;
  const draw = getLegalActions(state, "corp").find(
    (action) => action.type === "mandatory_draw",
  );
  if (!draw) throw new Error("Missing mandatory draw in checkpoint fixture");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  current.source.stateVersion = applied.state.stateVersion;
  current.engine = {
    stateVersion: applied.state.stateVersion,
    stateHash: hashGameState(applied.state),
    testOnlyGameState: applied.state,
    eventPrefix: [],
  };
  current.expectation = { forbiddenActions: [{ type: "mandatory_draw" }] };
  return current;
}
