import { currentStoredAiInputs } from "./stored-ai-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

import { bindExplicitZeroPublicStealQuotes } from "./synthetic-public-steal-quotes.test-support";

function load(game: number, decision: number, credits?: number) {
  const { input, runtime } = currentStoredAiInputs(
    JSON.parse(
      readFileSync(
        new URL(
          `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r19-g${game}-d${decision}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  bindExplicitZeroPublicStealQuotes(input, game === 33 ? [575] : [564]);
  if (credits !== undefined) input.playerView.own.credits = credits;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

it.each([14, 16])(
  "preserves safe direct conversion without underquoted debt at %i credits",
  (credits) => {
    const input = load(33, 241, credits);
    const loan = input.legalActions.find(
      (a) =>
        a.type === "install_card" && referencesDefaultDeckCard(a.source, 380),
    )!;
    const result = chooseAiAction(input);
    expect(result.actionId).not.toBe(loan.actionId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: input.playerView.stateVersion,
    });
    const { root, executor, action } = expectCurrentPlanBinding(input, result, {
      root: "runner.contest_remote",
      target: { kind: "server", id: "r1" },
      executor: credits === 16 ? "runner.contest_remote" : "runner.economy",
    });
    if (credits === 16) {
      expect(executor.instanceId).toBe(root.instanceId);
      expect(action).toMatchObject({
        type: "start_run",
        source: "basic_action",
        costs: [{ clicks: 1 }],
        payload: { serverId: "r1" },
      });
    } else {
      expect(executor.parentInstanceId).toBe(root.instanceId);
      expect(action).toMatchObject({
        type: "gain_credit",
        source: "basic_action",
        costs: [{ clicks: 1 }],
        payload: { gainCreditsAmount: 1 },
      });
    }
  },
);

it("prices both same-encounter breaks once before the inner wall", () => {
  const input = load(33, 241);
  const server = input.playerView.servers.find((s) => s.id === "r1")!;
  const quote = assessKnownRezzedIcePath(
    server.ice,
    input.playerView.own.rig!,
    26,
    server.root,
    input.playerView.opponent.credits,
  );
  expect(quote).toMatchObject({
    canReachAccess: true,
    visibleBreakCost: 18,
    creditsAfterPath: 8,
  });
  expect(quote.paidSubroutineBreaks).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        subroutineId: "0",
      }),
      expect.objectContaining({
        subroutineId: "1",
      }),
    ]),
  );
  expect(
    new Set(
      quote.paidSubroutineBreaks!.map(
        (s) => `${s.iceInstanceId}:${s.subroutineId}`,
      ),
    ).size,
  ).toBe(quote.paidSubroutineBreaks!.length);
});

it("retains the funding blocker for the cheaper damage branch when mitigation cannot be funded", () => {
  const input = load(33, 241, 16);
  const server = input.playerView.servers.find((s) => s.id === "r1")!;
  const quote = assessKnownRezzedIcePath(
    server.ice,
    input.playerView.own.rig!,
    16,
    server.root,
    input.playerView.opponent.credits,
  );
  expect(quote).toMatchObject({
    knownPathBlockedOnlyByDamage: true,
    visibleBreakCost: 16,
    creditsAfterPath: 0,
  });
  input.playerView.own.gripOrHq = [];
  const target = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find((t) => t.targetServerId === "r1")!;
  expect(target.pathPassability).toBe("blocked_unpayable");
});

it("does not request a hand buffer for a fully paid damage break", () => {
  const input = load(22, 152);
  const target = evaluateRunnerRunTargets({
    input,
    deckCapabilities: input.ownDeckCapabilities!,
  }).find((t) => t.targetServerId === "r1")!;
  expect(target).toMatchObject({
    pathPassability: "reachable",
    pathCost: 14,
    creditsAfterRun: 0,
  });
  expect(target.recommendation).not.toBe("draw_for_damage_buffer");
});
