import { expect, it } from "vitest";
import { buildAiDecisionInput } from "./ai-decision-input";
import { runnerCanEarnCentralSuccessBank } from "../runner/central-pressure/central-pressure-signals";
import {
  putCorpIceCopyOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import {
  installThreeBridges,
  fillThreeBridges,
  finishThreeBridgesRun,
  threeBridgesRunnerDeck,
} from "../../../../tests/maintenance-window/three-bridges/fixture";

it("counts the real filled central bank before the run, not an exhausted bank or additional access", () => {
  const { installed } = installThreeBridges("three-bridges-ai");
  const ready = fillThreeBridges(installed);
  const spent = finishThreeBridgesRun(ready);
  const quote = (state: typeof spent, server: string) =>
    evaluateRunnerRunTargets({ input: threeBridgesInput(state) }).find(
      (target) => target.targetServerId === server,
    )!;
  const full = quote(ready, "archives").installedRunPayoff;
  expect(full.centralRunCreditBankCredits).toBe(2);
  expect(full.economyValue).toBeGreaterThan(0);
  expect(full.immediateAccessValue).toBe(0);
  for (const state of [installed, spent]) {
    const empty = quote(state, "archives").installedRunPayoff;
    expect(empty.centralRunCreditBankCredits ?? 0).toBe(0);
    expect(empty.economyValue).toBe(0);
  }
  const hq = quote(spent, "hq").installedRunPayoff;
  expect(hq.centralRunCreditBankCredits).toBe(2);
  expect(hq.economyValue).toBeGreaterThan(0);
});

function threeBridgesInput(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "three-bridges-evaluation",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: threeBridgesRunnerDeck.id,
      cards: threeBridgesRunnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}

it("central pressure values a safe paying empty Archives route, but not the same exhausted route", () => {
  const { installed } = installThreeBridges(
    "three-bridges-empty-cashable-archives",
  );
  const ready = fillThreeBridges(installed);
  for (const id of ready.corp.archives.splice(0)) {
    ready.corp.rd.push(id);
    Object.assign(ready.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  for (const [server, definitionId] of [
    ["hq", 589],
    ["rd", 590],
  ] as const) {
    const id = putCorpIceCopyOnServer(ready, server, definitionId);
    Object.assign(ready.cardInstances[id]!, { faceup: true, rezzed: true });
  }
  ready.runner.credits = 0;
  const input = threeBridgesInput(ready);
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.targetServerId === "archives",
  )!;
  expect(target.installedRunPayoff.centralRunCreditBankCredits).toBe(2);
  expect(runnerCanEarnCentralSuccessBank(input, target)).toBe(true);
  const executed = finishThreeBridgesRun(ready);
  expect(executed.runner.credits).toBe(2);
  const spentInput = threeBridgesInput(executed);
  const spent = evaluateRunnerRunTargets({ input: spentInput }).find(
    (t) => t.targetServerId === "archives",
  )!;
  expect(runnerCanEarnCentralSuccessBank(spentInput, spent)).toBe(false);
  expect(spent.installedRunPayoff.centralRunCreditBankCredits).toBeUndefined();
});
