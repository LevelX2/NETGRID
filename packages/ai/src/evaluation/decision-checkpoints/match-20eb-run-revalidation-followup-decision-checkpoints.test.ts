import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { hashGameState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import upgradeOnlyRemoteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-07-no-upgrade-only-matchpoint-run-d92.json";
import upgradeOnlyContinuationJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-20eb-08-revalidate-upgrade-only-run-d113.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { reconstructBeliefState } from "../../belief-state";

describe("match 20EB run revalidation follow-up checkpoints", () => {
  it("keeps the original uncertified replacement under mandatory remote contest", () => {
    const cp = bindHistoricalRunEventCadence(
      structuredClone(
        upgradeOnlyRemoteJson,
      ) as unknown as AiDecisionCheckpointV1,
    );
    expectRemoteContest(cp, true);
  });

  it("does not force a matchpoint run on a root known by deduction to contain only an upgrade", () => {
    const checkpoint = fixture(upgradeOnlyRemoteJson);
    const result = expectRemoteContest(checkpoint, false);
    expect(
      reconstructBeliefState(result.input).runnerOpponentModel
        ?.remoteRootTypeDeductions,
    ).toContainEqual(
      expect.objectContaining({ serverId: "r1", candidateTypes: ["upgrade"] }),
    );
    expect(
      evaluateRunnerRunTargets({ input: result.input }).find(
        (target) => target.targetServerId === "r1",
      )?.accessPayoffContestable,
    ).toBe(false);
  });

  it("jacks out after the only root payoff is publicly revealed as an upgrade and liquidity is exhausted", () => {
    expectCheckpointToPass(fixture(upgradeOnlyContinuationJson));
  });

  it("treats a newly installed unknown root as a mandatory terminal contest", () => {
    const newlyInstalledUnknown = mutateFixture(
      upgradeOnlyRemoteJson,
      (checkpoint) => {
        const replacedEvent = checkpoint.engine.eventPrefix
          .filter(
            (event) =>
              event.type === "score_agenda" &&
              event.publicPayload.targets?.scoredFromServerId === "r1",
          )
          .at(-1);
        if (!replacedEvent)
          throw new Error("Expected a scored Remote 1 agenda");
        replacedEvent.type = "install_card";
        replacedEvent.visibilityClass = "private_to_side";
        replacedEvent.publicPayload = {
          actor: "corp",
          actionType: "install_card",
          label: "Korp installiert eine Karte.",
          actionCostClicks: 1,
          serverLabel: "Remote 1",
          installPlacement: "root",
          zoneLabel: "Remote",
          redactedKind: "installed_card",
          effectKind: "install_card",
          targets: {
            serverLabel: "Remote 1",
            redactedKind: "installed_card",
          },
          visibility: {
            class: "private_to_side",
            redactedKind: "installed_card",
          },
        };
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId =
          "20EB-C06-POST-SCORE-UNKNOWN-REMOTE-CONTEST";
        checkpoint.expectation = {
          acceptableActions: [{ type: "start_run", targetServerId: "r1" }],
          planExecution: {
            acceptablePlanKinds: ["runner.contest_remote"],
            acceptableCapabilities: ["contest_remote"],
          },
        };
      },
    );

    const result = expectRemoteContest(newlyInstalledUnknown, true);
    expect(
      evaluateRunnerRunTargets({ input: result.input }).find(
        (target) => target.targetServerId === "r1",
      ),
    ).toMatchObject({
      knownAccessState: "unknown",
      recommendation: "run_if_free",
      pathPassability: "reachable",
    });
  });

  it("continues toward a visible upgrade trash payoff when sufficient liquidity remains", () => {
    const fundedContinuation = mutateFixture(
      upgradeOnlyContinuationJson,
      (checkpoint) => {
        checkpoint.engine.testOnlyGameState.runner.credits = 12;
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.source.findingId = "20EB-C07-FUNDED-UPGRADE-TRASH-PAYOFF";
        checkpoint.expectation = {
          acceptableActions: [{ type: "continue_run" }],
        };
      },
    );

    expectCheckpointToPass(fundedContinuation);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    ["cp-20eb-07-no-upgrade-only-matchpoint-run-d92"],
  );
  if (
    checkpoint.checkpointId === "cp-20eb-07-no-upgrade-only-matchpoint-run-d92"
  ) {
    // Explicit modern positive companion: exactly one main root slot was
    // replaced before scoring. The old string alone lacks that certificate.
    const replacement = checkpoint.engine.eventPrefix
      .filter(
        (event) =>
          event.publicPayload.rootReplacement === "asset_to_agenda" &&
          event.publicPayload.serverLabel === "Remote 1",
      )
      .at(-1);
    if (!replacement) throw new Error("Missing controlled root replacement");
    replacement.publicPayload.rootReplacementSingleMainSlot = true;
    checkpoint.source.kind = "synthetic_companion";
  }
  return checkpoint;
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}

function expectRemoteContest(cp: AiDecisionCheckpointV1, mandatory: boolean) {
  const result = runAiDecisionCheckpoint(cp);
  expect(result.ok, result.message).toBe(true);
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    { root: "runner.contest_remote", target: { kind: "server", id: "r1" } },
  );
  expect(root.instanceId).toBe(executor.instanceId);
  expect(action).toMatchObject({
    type: "start_run",
    source: "basic_action",
    costs: [{ clicks: 1 }],
    payload: { serverId: "r1" },
  });
  const reason =
    "runner_terminal_remote_contest_mandatory:r1:" + action.actionId;
  if (mandatory) expect(plan.assessmentEvidenceCodes).toContain(reason);
  else {
    expect(plan.assessmentEvidenceCodes).not.toContain(reason);
    expect(plan.assessmentEvidenceCodes).toContain(
      "runner_productive_remote_probe_converts_now:r1",
    );
  }
  return result;
}
