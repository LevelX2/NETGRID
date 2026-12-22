import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

import { bindExplicitZeroPublicStealQuotes } from "./synthetic-public-steal-quotes.test-support";

function checkpoint() {
  const capture = currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r15-debt-funding.json",
        import.meta.url,
      ),
      "utf8",
    ),
  )) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  bindExplicitZeroPublicStealQuotes(capture.input, []);
  return capture;
}

it("funds the exact last-chance contest while preserving all ten exit credits", () => {
  const { input, runtime } = checkpoint();
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) =>
      t.targetServerId === "r1" &&
      t.runActionProjection.sourceKind === "basic_action",
  );
  expect(target).toMatchObject({
    pathPassability: "blocked_unpayable",
    pathCost: 18,
    creditsAfterRun: -2,
    scoreThreat: true,
  });
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  const result = chooseAiAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === result.actionId,
  );
  expect(selected?.type).toBe("install_card");
  expect(selected?.source).toSatisfy((reference: string | undefined) =>
    referencesDefaultDeckCard(reference, 380),
  );
  const { root, executor, action } = expectCurrentPlanBinding(input, result, {
    root: "runner.contest_remote",
    target: { kind: "server", id: "r1" },
    executor: "runner.economy",
  });
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "capability", id: "run-support:remote:r1" },
  });
  expect(action).toMatchObject({
    costs: [{ clicks: 1, credits: 0 }],
    payload: { cardId: action.source },
  });
});

it.each([
  { credits: 15, clicks: 2, terminalThreat: false },
  { credits: 16, clicks: 1, terminalThreat: true },
])(
  "keeps debt excluded without a terminal threat or conversion action: %j",
  ({ credits, clicks, terminalThreat }) => {
    const { input, runtime } = checkpoint();
    input.playerView.own.credits = credits;
    input.playerView.own.clicks = clicks;
    if (!terminalThreat) input.playerView.opponent.agendaPoints = 0;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const result = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === result.actionId)?.source,
    ).not.toSatisfy((reference: string | undefined) =>
      referencesDefaultDeckCard(reference, 380),
    );
  },
);
