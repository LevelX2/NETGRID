import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../input-dto";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { runnerHqSuccessWindowSetupAssessment } from "./runner-start-run-score";

function fixture(name = "cp-meta-434-r8-hq-window-g27") {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        `../../../../data/scenarios/ai-decision-checkpoints/${name}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  return {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInput;
}

function assessment(input: AiDecisionInput) {
  const targets = evaluateRunnerRunTargets({ input });
  const hq = targets.find((r) => r.actionId === currentOffer(input, "start_run", "hq").actionId)!;
  const action = input.legalActions.find((a) => a.actionId === hq.actionId)!;
  return runnerHqSuccessWindowSetupAssessment(input, action, hq, targets);
}

describe("HQ prerequisite preparation shares the removal consumer's path facts", () => {
  it("retains the real useful, affordable first HQ preparation", () => {
    expect(assessment(fixture())).toMatchObject({ sourceDefinitionId: 292 });
  });

  it.each(["cp-5c95-hq-first-preparation", "cp-5c95-hq-repeated-preparation"])(
    "does not reward a setup the removal owner cannot convert (%s)",
    (name) => {
      expect(assessment(fixture(name))).toBeUndefined();
    },
  );

  it("does not reward a prerequisite already fulfilled this turn", () => {
    const input = fixture();
    const repeated = fixture("cp-5c95-hq-repeated-preparation");
    const successful = repeated.eventTail.find(
      (e) =>
        e.type === "access_card" &&
        e.publicPayload.serverId === "hq" &&
        e.turnSerial === repeated.playerView.turnSerial,
    )!;
    expect(successful).toBeDefined();
    const turnSerial = input.playerView.turnSerial;
    if (turnSerial === undefined) throw new Error("Fixture lacks current turn");
    input.eventTail = [
      {
        ...successful,
        eventId: 99999,
        turnSerial,
      },
    ];
    expect(assessment(input)).toBeUndefined();
  });

  it("does not spend the last click opening a window with no follow-up action", () => {
    const input = fixture();
    input.playerView.own.clicks = 1;
    expect(assessment(input)).toBeUndefined();
  });
});
