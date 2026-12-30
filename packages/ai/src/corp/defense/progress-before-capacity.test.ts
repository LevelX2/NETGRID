import { terminalLayerImpact } from "./corp-terminal-agenda-defense";
import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  scoreCheckpointDecision,
  applyScoreCheckpointDecision,
  expectScoreCheckpointReplay,
} from "../score/score-checkpoint.native.test-support";

function position() {
  const saved = JSON.parse(
    readFileSync(
      new URL("./test-fixtures/progress-before-capacity.json", import.meta.url),
      "utf8",
    ),
  ) as {
    state: GameState;
    checkpoint: {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
  };
  const input = buildAiDecisionInput(saved.state, "corp", {
    ownDeckSnapshot: saved.checkpoint.input.ownDeckSnapshot!,
    difficulty: "hard",
  });
  const gate = input.playerView.own.gripOrHq.find(
    (c) => c.type === "ice" && c.subtypes?.includes("code_gate"),
  )!;
  expect(gate).toBeDefined();
  const hq = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === gate.instanceId &&
      a.payload?.serverId === "hq",
  )!;
  expect(hq).toBeDefined();
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === gate.instanceId &&
      a.payload?.serverId === "new_remote",
  )!;
  expect(install).toBeDefined();
  expect(hq.costs).toEqual([
    {
      clicks: 1,
      credits: saved.state.corp.servers.find((s) => s.id === "hq")!.ice.length,
    },
  ]);
  expect(hq.payload).toMatchObject({
    postInstallRezQuoteComplete: true,
    postInstallRezQuoteFinalCredits: printedRez(473),
  });
  expect(input.playerView.own.credits).toBeGreaterThanOrEqual(
    1 + printedRez(473),
  );
  // The affordable HQ layer cannot reduce access. Quandary can instead
  // protect the agenda's new fort without a second-layer installation fee.
  expect(terminalLayerImpact(input, "hq", hq.actionId)).toBe("no_reduction");
  expect(install.costs).toEqual([{ clicks: 1 }]);
  expect(install.payload).toMatchObject({
    postInstallRezQuoteComplete: true,
    postInstallRezQuoteCardId: gate.instanceId,
    postInstallRezQuoteTargetServerId: "new_remote",
    postInstallRezQuoteExpiresAtStateVersion: saved.state.stateVersion,
  });
  expect(gate.definitionId).toBe(473);
  expect(install.payload!.postInstallRezQuoteFinalCredits).toBe(
    printedRez(473),
  );
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    saved.checkpoint.runtime,
  );
  return { state: saved.state, input, gate, install };
}
function choose(order: "original" | "reverse" | "gate_first" = "original") {
  const p = position();
  if (order === "reverse") p.input.legalActions.reverse();
  if (order === "gate_first")
    p.input.legalActions.sort(
      (a, b) =>
        Number(b.actionId === p.install.actionId) -
        Number(a.actionId === p.install.actionId),
    );
  const before = structuredClone(p.input);
  const result = scoreCheckpointDecision(p.input);
  expect(p.input).toEqual(before);
  expect(result.action.actionId).toBe(p.install.actionId);
  const agenda = p.input.playerView.own.gripOrHq.find(
    (c) => c.type === "agenda",
  )!;
  expect(result.root.moduleId).toBe("corp.score_agenda");
  expect(result.plan.priority?.effectiveClass).toBe("P3");
  expect(result.executor.parentInstanceId).toBe(result.root.instanceId);
  expect(result.executor.parentNeedId).toBe(
    `score-protection:agenda:${agenda.instanceId}:new_remote`,
  );
  expect(result.executor.moduleId).toBe("corp.defend_servers");
  expect(result.plan.selectedPlan).toMatchObject({
    moduleId: "corp.defend_servers",
    phase: "defense",
    executionState: "executor",
  });
  return { ...p, ...result };
}

afterEach(resetResidentPlanPortfolioMemory);
describe("Native defensive progress before zero-tax capacity release", () => {
  it.each(["original", "reverse", "gate_first"] as const)(
    "prefers the funded Code Gate under %s offer order",
    (order) => {
      choose(order);
    },
  );
  it("executes the current bound defense install and preserves deterministic replay", () => {
    const p = choose();
    const after = applyScoreCheckpointDecision(p.state, p.decision);
    const previousIds = new Set(p.state.corp.servers.map((s) => s.id));
    const created = after.corp.servers.filter((s) => !previousIds.has(s.id));
    expect(created).toHaveLength(1);
    expect(created[0]!.ice).toEqual([p.gate.instanceId]);
    expect(after.corp.hq).not.toContain(p.gate.instanceId);
    expect(after.corp.credits).toBe(
      p.state.corp.credits -
        p.install.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    );
    expect(after.corp.clicks).toBe(
      p.state.corp.clicks -
        p.install.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    );
    // Native progress must retain the pre-existing protection, rather than
    // consuming a click on unrelated capacity release.
    for (const server of p.state.corp.servers)
      for (const ice of server.ice)
        expect(
          after.corp.servers.find((s) => s.id === server.id)!.ice,
        ).toContain(ice);
    expectScoreCheckpointReplay(p.state, after);
  });
});
