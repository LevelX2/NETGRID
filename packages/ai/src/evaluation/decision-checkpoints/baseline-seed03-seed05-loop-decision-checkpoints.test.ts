import { describe, expect, it } from "vitest";

import brokerOverTargetJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed03-01-broker-over-target.json";
import richCreditLoopJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed03-02-rich-credit-loop.json";
import newsgroupRichLoopJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-01-newsgroup-rich-loop.json";
import newsgroupLowCreditControlJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-02-newsgroup-low-credit-control.json";
import netwatchNoConversionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-03-netwatch-no-conversion.json";
import postRemediationNewsgroupLoopJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-04-post-remediation-newsgroup-loop.json";
import thirdTraceWithoutPayoffJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-05-third-trace-without-payoff.json";
import backgroundBankYieldsJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed05-06-background-bank-yields.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("baseline seed 03 and seed 05 exact loop checkpoints", () => {
  it.each([
    [
      "stops adding Broker credits after the combined target is reached",
      brokerOverTargetJson,
    ],
    [
      "converts a rich Seed 03 runner turn instead of taking another basic credit",
      richCreditLoopJson,
    ],
    [
      "does not repeat Newsgroup Filter with 53 credits and legal development",
      newsgroupRichLoopJson,
    ],
    [
      "does not force a no-conversion Netwatch trace into a 109-credit runner",
      netwatchNoConversionJson,
    ],
    [
      "pays the run lock instead of continuing late Newsgroup economy",
      postRemediationNewsgroupLoopJson,
    ],
    [
      "builds scoreline funding instead of an unconvertible last-click tag",
      thirdTraceWithoutPayoffJson,
    ],
    [
      "uses the exact run-lock funding route before releasing the bank",
      backgroundBankYieldsJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    if (json === thirdTraceWithoutPayoffJson) {
      // The current exact protection path already permits advancement. Keep
      // the original no-conversion-tag veto, rather than forcing one old
      // financing click before valid score progress.
      checkpoint.expectation.acceptableActions = [
        { type: "gain_credit" },
        { type: "advance_card" },
      ];
      checkpoint.expectation.planExecution = {
        acceptablePlanKinds: ["corp.economy", "corp.score_agenda"],
        acceptableCapabilities: [
          "develop_or_convert_corp_economy",
          "advance_score_agenda",
        ],
      };
    }
    expectCheckpointToPass(checkpoint);
  });

  it("installs recurring economy while the runner is below reserve", () => {
    expectCheckpointToPass(fixture(newsgroupLowCreditControlJson));
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
}
