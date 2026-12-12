import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { describe, expect, it } from "vitest";
import beforeJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-425-coverage-search-d159.json";
import afterJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-pairing-425-ice-trash-support-d160.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildDeckCapabilityProfileFromInput } from "../../deck-capabilities";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { withNewUnknownRemoteRoot } from "./new-unknown-remote-root.test-support";
import { bindPublicBoardStealQuoteCompanion } from "../../public-board-steal-quotes.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Capture = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};

function captureFixture(json: unknown): Capture {
  // The persisted capability profile uses historical card-ID values. Treat it
  // as untrusted derived data and rebuild it from current facts and own deck.
  const stored = structuredClone(json) as {
    input: Omit<AiDecisionInputWithDeckCapabilities, "ownDeckCapabilities"> & {
      ownDeckCapabilities?: unknown;
    };
    runtime: AiRuntimeCheckpointV1;
  };
  const { ownDeckCapabilities: _capturedCapabilities, ...input } = stored.input;
  if (!input.ownDeckSnapshot)
    throw new Error("pairing_425_fixture_requires_own_deck_snapshot");
  return {
    input: {
      ...input,
      ownDeckCapabilities: buildDeckCapabilityProfileFromInput(
        input,
        input.ownDeckSnapshot,
      ),
    },
    runtime: stored.runtime,
  };
}

function replay(json: unknown) {
  const capture = captureFixture(json);
  if (json === beforeJson) {
    // Keep an actual unknown agenda candidate rather than the old slot's
    // now correctly remembered asset, and provide current public prices.
    withNewUnknownRemoteRoot(capture.input, "r1");
    bindPublicBoardStealQuoteCompanion(capture.input);
  }
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    capture.input,
    capture.input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const decision = chooseAiAction(capture.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(
    capture.input.legalActions.some(
      (action) => action.actionId === decision.actionId,
    ),
  ).toBe(true);
  expect(
    decision.decisionDebug?.planFirstDecision?.turnPlanning?.coverage,
  ).toMatchObject({
    status: "pass",
    coveragePercent: 100,
    missingActionCount: 0,
    conflictingActionCount: 0,
  });
  return { decision, portfolio: residentPlanPortfolioSnapshot(capture.input) };
}

describe("pairing 425 targeted ICE trash replaces a coverage support need", () => {
  it("rejects a central-server replacement without altering the captured public facts", () => {
    const capture = captureFixture(beforeJson);
    const original = structuredClone(capture.input);
    expect(() => withNewUnknownRemoteRoot(capture.input, "hq")).toThrowError(
      "new_root_companion_requires_remote_server",
    );
    expect(capture.input).toEqual(original);
  });
  it("keeps the real coverage child before the preparation card is drawn", () => {
    const { portfolio } = replay(beforeJson);
    expect(portfolio).toMatchObject({
      rootForegroundInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
      executorInstanceId: expectedPlanId("runner.rig_and_coverage", "coverage:breaker_sentry"),
    });
    const executor = portfolio!.instances.find(
      (instance) => instance.instanceId === portfolio!.executorInstanceId,
    );
    expect(executor).toMatchObject({
      parentInstanceId: portfolio!.rootForegroundInstanceId,
      parentNeedId: "coverage:breaker_sentry",
    });
  });

  it("executes the exact ICE-trash preparation without inheriting the superseded need", () => {
    const { decision, portfolio } = replay(afterJson);
    expect(portfolio).toMatchObject({
      rootForegroundInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
      executorInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
    });
    const executor = portfolio!.instances.find(
      (instance) => instance.instanceId === portfolio!.executorInstanceId,
    );
    expect(executor?.moduleState).toMatchObject({
      signal: {
        routePreparation: "targeted_ice_trash",
        preparationActionIds: [decision.actionId],
        targetedIceTrashCommitment: {
          sourceActionId: decision.actionId,
          serverId: "r1",
        },
      },
    });
    expect(
      (executor?.moduleState as { signal: { supportNeedId?: string } }).signal
        .supportNeedId,
    ).toBeUndefined();
  });
});
