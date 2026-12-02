import { describe, expect, it } from "vitest";

import projectConsultantsTychoJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-01-project-consultants-tycho.json";
import protectRdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-02-protect-rd.json";
import nightShiftJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-03-night-shift-over-basic-credit.json";
import discardLicheJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-04-retain-night-shift-discard-liche.json";
import corporateWarThresholdJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-05-corporate-war-threshold-consumer.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import {
  expectConcealedRunnerFutureQuotesClosed,
  withPublicRunnerRigCompanion,
} from "./public-runner-rig-companion.test-support";

describe("match 74e2369 exact Corp decision checkpoints", () => {
  it("keeps the original concealed R&D background unquoted", () => {
    expectConcealedRunnerFutureQuotesClosed(
      structuredClone(protectRdJson) as unknown as AiDecisionCheckpointV1,
    );
  });
  it.each([
    [
      "protects repeatedly accessed open R&D before exposing Tycho",
      projectConsultantsTychoJson,
    ],
    ["protects repeatedly accessed R&D", protectRdJson],
    [
      "converts Night Shift before funding the protected Tycho score project",
      nightShiftJson,
    ],
    [
      "retains both agendas and Night Shift while discarding Liche",
      discardLicheJson,
    ],
    [
      "explains the Corporate War threshold tradeoff while preserving the urgent score",
      corporateWarThresholdJson,
    ],
  ])("%s", (_label, json) => {
    const result = runAiDecisionCheckpoint(fixture(json));

    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  const checkpoint = structuredClone(value) as AiDecisionCheckpointV1;
  return value === protectRdJson
    ? withPublicRunnerRigCompanion(checkpoint)
    : checkpoint;
}
