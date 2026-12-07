import { describe, expect, it } from "vitest";
import { hashGameState } from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

import priorityWreckD49Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-01-priority-wreck-spend-d49.json";
import priorityWreckD76Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-02-priority-wreck-spend-d76.json";
import jettisonWindowD26Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-03-jettison-window-d26.json";
import retainJettisonD34Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-04-retain-jettison-d34.json";
import rnzTargetD66Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-05-rnz-target-d66.json";
import noLateRnzD159Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-06-no-late-rnz-d159.json";
import probeNotFundingD88Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-07-probe-not-funding-d88.json";
import rdAfterKnownTopInvalidatedD95Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-08-rd-after-known-top-invalidated-d95.json";
import hqProbeD109Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-09-hq-probe-classification-d109.json";
import noRepeatRdD115Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-10-no-repeat-rd-d115.json";
import noDeadFundingD127Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-11-no-dead-funding-d127.json";
import remote2ProbeD143Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-12-remote2-probe-d143.json";
import noBreakWithoutPayoffD144Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-13-no-break-without-payoff-d144.json";
import jackOutFireWallD92Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-9fef-14-jack-out-fire-wall-control-d92.json";
import earlyCheckRunJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e8886-05-early-remote-check-run.json";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 9FEF runner decision checkpoints", () => {
  it.each([
    [
      "F01 chooses a positive Priority Wreck spend at D49",
      priorityWreckD49Json,
    ],
    [
      "F01 chooses a positive Priority Wreck spend at D76",
      priorityWreckD76Json,
    ],
    ["F02 prepares the current Jettison window at D26", jettisonWindowD26Json],
    ["F02 retains Jettison during the D34 discard", retainJettisonD34Json],
    ["F03 targets useful Corp servers with RNZ at D66", rnzTargetD66Json],
    [
      "F03 avoids the unproductive late RNZ investment at D159",
      noLateRnzD159Json,
    ],
    ["F04 funds the current remote access at D88", probeNotFundingD88Json],
    [
      "F05 reassesses R&D after its known top was invalidated at D95",
      rdAfterKnownTopInvalidatedD95Json,
    ],
    ["F06 certifies the zero-cost HQ probe at D109", hqProbeD109Json],
    ["F05 avoids the repeated costly R&D run at D115", noRepeatRdD115Json],
    ["F07 builds the liquid reserve at D127", noDeadFundingD127Json],
    ["F08 classifies the D143 remote run as a probe", remote2ProbeD143Json],
    [
      "F08 continues the hidden-root contest through Reinforced Wall at D144",
      noBreakWithoutPayoffD144Json,
    ],
  ])("satisfies %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it.each([
    ["the historical Fire Wall checkout at D92", jackOutFireWallD92Json],
    ["the exact early unknown-ICE pressure line", earlyCheckRunJson],
  ])("keeps the positive information-run control: %s", (_label, json) => {
    expectCheckpointToPass(fixture(json));
  });

  it("retains the same exact Broker payout when current liquidity needs it", () => {
    const cp = fixture(jettisonWindowD26Json);
    cp.engine.testOnlyGameState.runner.credits = 1;
    cp.engine.stateHash = hashGameState(cp.engine.testOnlyGameState);
    cp.source.kind = "synthetic_companion";
    cp.expectation = structuredClone(jettisonWindowD26Json.expectation);
    cp.expectation.planExecution!.requiredAssessmentEvidence = [
      "runner_credit_bank_cashout_for_development_funding",
    ];
    expectCheckpointToPass(cp);
  });

  it("retains the first Broker load while the exact one-credit remote need takes priority", () => {
    const result = runAiDecisionCheckpoint(fixture(probeNotFundingD88Json));
    expect(result.ok, result.message).toBe(true);
    const portfolio = residentPlanPortfolioSnapshot(result.input)!;
    expect(
      portfolio.instances.find(
        (instance) => instance.instanceId === "pdeckcw9fkuryyxs8xionefklm",
      )?.moduleState,
    ).toMatchObject({
      phase: "build",
      signal: {
        priorityClass: "P4",
        actionIds: expect.arrayContaining(["r1.c29e.c29e.activated.440"]),
      },
    });
    expect(
      portfolio.instances.find(
        (instance) => instance.instanceId === portfolio.executorInstanceId,
      )?.moduleState,
    ).toMatchObject({
      need: {
        priorityClass: "P2",
        targetCredits: 10,
        currentCreditsAtRevalidation: 9,
        gap: 1,
      },
    });
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
    [
      "9FEF-F02-JETTISON-WINDOW-D26",
      "9FEF-F03-RNZ-TARGET-D66",
      "9FEF-F03-NO-LATE-RNZ-D159",
      "9FEF-F05-RD-AFTER-KNOWN-TOP-INVALIDATED-D95",
      "9FEF-F06-HQ-PROBE-CLASSIFICATION-D109",
    ],
  );
  if (checkpoint.checkpointId === "9FEF-F02-JETTISON-WINDOW-D26") {
    // Controlled HQ-window comparison: remove the unrelated unprotected
    // second Remote that now has an executable higher-priority contest.
    const state = checkpoint.engine.testOnlyGameState;
    const remote = state.corp.servers.find((server) => server.id === "r2")!;
    for (const id of remote.root.slice()) {
      removeFromAllZones(state, id);
      state.corp.hq.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      });
    }
    remote.root = [];
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.engine.stateHash = hashGameState(state);
    // The six liquid credits already fund the successful-HQ-run/Jettison
    // setup. Cashing three stored credits out first would add an unnecessary prefix.
    checkpoint.expectation = {
      acceptableActions: [{ actionId: "rs.hq" }],
      planExecution: {
        acceptablePlanKinds: ["runner.pressure_central"],
        acceptableCapabilities: ["pressure_hq_information"],
      },
    };
  }
  if (checkpoint.checkpointId === "9FEF-F06-HQ-PROBE-CLASSIFICATION-D109") {
    checkpoint.expectation = {
      acceptableActions: [{ actionId: "rs.hq" }],
      planExecution: {
        acceptablePlanKinds: ["runner.pressure_central"],
        acceptableCapabilities: ["pressure_hq_information"],
      },
      runTargets: [
        {
          actionId: "rs.hq",
          targetServerId: "hq",
          pathPassability: "reachable",
          pathCost: 0,
          recommendation: "run_if_free",
        },
      ],
    };
  }
  if (checkpoint.checkpointId === "9FEF-F04-PROBE-NOT-FUNDING-D88") {
    checkpoint.expectation = {
      acceptableActions: [{ actionId: "rb" }],
      planExecution: {
        acceptablePlanKinds: ["runner.economy"],
        acceptableCapabilities: ["gain_general_liquid_credits"],
        requiredAssessmentEvidence: [
          "runner_run_support_fund_concrete_gap:r1:concrete_funding_gap_admitted",
        ],
      },
    };
  }
  return checkpoint;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
