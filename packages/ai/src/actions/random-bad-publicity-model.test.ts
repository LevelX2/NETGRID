import { describe, expect, it } from "vitest";
import type { LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";
import { projectRandomBadPublicityModel } from "./random-bad-publicity-model";

describe("projectRandomBadPublicityModel", () => {
  it("represents a future random result as undrawn without predicting it", () => {
    const model = projectRandomBadPublicityModel(
      candidate(),
      action({
        randomDrawRecordPurpose: 23,
        randomCounterAfter: 12,
      }),
    );

    expect(model?.randomOutcome).toMatchObject({
      schemaVersion: "random-outcome-model-v1",
      outcomeStatus: "not_drawn",
      purpose: 23,
      randomCounterAfter: 12,
      source: "engine_random_draw_records_only",
      futureOutcomeAccess: "forbidden",
      deterministicProjection: true,
    });
    // Synthetic invalid extra payload: an unpublished future result is not input authority.
    const hypothetical = projectRandomBadPublicityModel(
      candidate(),
      action({ randomDrawRecordPurpose: 23, randomCounterAfter: 12,
        randomOutcomeValue: "unpublished-random-sentinel" }),
    );
    expect(hypothetical).toEqual(model);
    expect(JSON.stringify(model)).not.toMatch(/"[^"]*(?:result|rolled|outcomeValue)[^"]*"\s*:/i);
    expect(JSON.stringify(hypothetical)).not.toContain("unpublished-random-sentinel");
  });

  it("is deterministic for the same side-safe action projection", () => {
    const input = action({ randomPurpose: 23, rollDice: true });
    expect(projectRandomBadPublicityModel(candidate(), input)).toEqual(
      projectRandomBadPublicityModel(candidate(), input),
    );
  });

  it("derives a visible bad-publicity threshold from explicit payload values", () => {
    const model = projectRandomBadPublicityModel(
      candidate(),
      action({ badPublicityAdded: 2, badPublicityBefore: 5 }),
    );

    expect(model?.badPublicity).toMatchObject({
      delta: 2,
      current: 5,
      after: 7,
      lossThreshold: 7,
      thresholdStatus: "reached",
      actorRelevance: "payoff",
      source: "legal_action_payload",
    });
  });

  it("keeps the threshold unknown when side-safe semantics provide no count", () => {
    const model = projectRandomBadPublicityModel(
      candidate({ actionTacticSignals: ["economy.bad_publicity"] }),
      action({}),
    );

    expect(model?.badPublicity).toMatchObject({
      thresholdStatus: "unknown",
      actorRelevance: "support",
      source: "side_safe_semantics",
    });
    expect(model?.badPublicity).not.toHaveProperty("current");
    expect(model?.badPublicity).not.toHaveProperty("after");
  });

  it("does not match near-miss semantic tokens", () => {
    const model = projectRandomBadPublicityModel(
      candidate({ actionTacticSignals: ["badger.publicist"] }),
      action({}),
    );
    expect(model).toBeUndefined();
  });

  it("treats removing bad publicity as a benefit for the Corp", () => {
    const model = projectRandomBadPublicityModel(
      candidate({ actorSide: "corp" }),
      action({ badPublicityDelta: -1, badPublicityBefore: 3 }, "corp"),
    );
    expect(model?.badPublicity).toMatchObject({
      after: 2,
      actorRelevance: "payoff",
    });
  });

  it("does not combine isolated words into a bad-publicity effect", () => {
    const model = projectRandomBadPublicityModel(
      candidate({ actionTacticSignals: ["bad_route", "publicity_campaign"] }),
      action({}),
    );
    expect(model).toBeUndefined();
  });

  it("classifies bad-publicity gain as a Corp risk", () => {
    const model = projectRandomBadPublicityModel(
      candidate({ actorSide: "corp" }),
      action({ badPublicityDelta: 1 }, "corp"),
    );
    expect(model?.badPublicity?.actorRelevance).toBe("risk");
  });
});

function action(
  payload: Record<string, unknown>,
  side: "runner" | "corp" = "runner",
): LegalAction {
  return {
    actionId: "action-1",
    type: "trigger_ability",
    side,
    payload,
  } as LegalAction;
}

function candidate(
  overrides: Partial<ActionSemanticCandidate> = {},
): ActionSemanticCandidate {
  return {
    actorSide: "runner",
    cardContextSignals: [],
    actionTacticSignals: [],
    conditions: [],
    risks: [],
    constraints: [],
    hardGates: [],
    ...overrides,
  } as ActionSemanticCandidate;
}
