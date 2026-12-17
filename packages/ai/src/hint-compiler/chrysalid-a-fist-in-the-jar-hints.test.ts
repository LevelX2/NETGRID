import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { deriveCardSpecAiHint } from "../card-spec-ai-hint-compiler";

it("describes the installed ambush and the one global access marker with exact expiry", () => {
  const entry = listPlanningCardsWithFacts().find(
    (row) => row.facts.id === 1011,
  )!;
  const hint = deriveCardSpecAiHint(entry);
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining(["access.punish", "remote.ambush"]),
  );
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "remote_protection",
        scope: "fort",
        timing: "on_access",
        runDestinationLock: {
          counterType: "jar",
          activation: "installed_access_only",
          limit: "one_global_counter",
          expiresOn: "successful_run_on_marked_fort",
        },
      }),
    ]),
  );
});
