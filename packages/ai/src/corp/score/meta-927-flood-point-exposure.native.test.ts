import type { LegalAction } from "@netgrid/shared";
import { readCorpAgendaInstallRiskProjection } from "../defense/agenda-install-risk-projection";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps the larger agenda out of an equally exposed emergency install", () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta927-g2-flood-exposure.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  const { input, state } = corpVisibleBoardCompanion(fixture.input);
  const { runtime } = fixture;
  expect(input.playerView.own.gripOrHq).toHaveLength(
    input.playerView.own.maxHandSize + 1,
  );
  expect(input.playerView.own.gripOrHq.every((c) => c.type === "agenda")).toBe(
    true,
  );
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
    { preserveLiveCommitment: true },
  );
  const decision = chooseAiAction(input);
  const selected = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(selected).toMatchObject({
    type: "install_card",
    payload: { serverId: "new_remote" },
  });
  const agenda = input.playerView.own.gripOrHq.find(
    (card) => card.instanceId === selected.source,
  )!;
  // Equal installation cost is not equal protection. Read the current
  // native projection and bind its newly created fort / concrete agenda
  // through to the first actual Runner window, independent of the stored capture.
  const knownForts = new Set(state.corp.servers.map((s) => s.id));
  const exposure = (action: LegalAction) => {
    const quote = readCorpAgendaInstallRiskProjection(input, action);
    expect(quote.actionId).toBe(action.actionId);
    expect(quote.stateVersion).toBe(state.stateVersion);
    expect(quote.agendaCardId).toBe(action.source);
    expect(quote.targetServerId).toBe(action.payload?.serverId);
    if (!quote.complete || !quote.runnerWindow.complete) throw Error("Incomplete current risk projection");
    if ("installation" in quote) throw Error("Live installation must include the complete board");
    const created = quote.projectedView.servers.filter((s) => !knownForts.has(s.id));
    expect(created).toHaveLength(1);
    const fort = created[0]!;
    expect(fort.id).toBe(quote.projectedServerId);
    expect(fort.root.map((c) => c.instanceId)).toEqual([action.source]);
    expect(fort.ice).toHaveLength(0);
    const firstRunner = quote.runnerWindow.projectedView;
    expect(firstRunner.activeSide).toBe("runner");
    expect(firstRunner.timingPoint).toBe("runner_action.main");
    expect(firstRunner.opponent.clicks).toBeGreaterThan(0);
    const exposed = firstRunner.servers.find((s) => s.id === fort.id)!;
    expect(exposed.root.map((c) => c.instanceId)).toEqual([action.source]);
    expect(exposed.ice).toHaveLength(0);
    return { fortId: fort.id, runnerClicks: firstRunner.opponent.clicks,
      runnerCredits: firstRunner.opponent.credits };
  };
  const selectedExposure = exposure(selected);
  const alternatives = input.playerView.own.gripOrHq.filter(
    (card) =>
      card.advancementRequirement === agenda.advancementRequirement &&
      card.agendaPoints! > agenda.agendaPoints!,
  );
  expect(alternatives.length).toBeGreaterThan(0);
  for (const larger of alternatives) {
    const install = input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.source === larger.instanceId &&
        action.payload?.serverId === selected.payload?.serverId,
    )!;
    expect(install).toBeDefined();
    expect(actionClickCost(install)).toBe(actionClickCost(selected));
    expect(actionCreditCost(install)).toBe(actionCreditCost(selected));
    expect(exposure(install)).toEqual(selectedExposure);
  }
  const leastPoints = Math.min(
    ...input.playerView.own.gripOrHq
      .filter(
        (card) => card.advancementRequirement === agenda.advancementRequirement,
      )
      .map((card) => card.agendaPoints!),
  );
  expect(agenda.agendaPoints).toBe(leastPoints);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  expect(applied.state.corp.hq).not.toContain(agenda.instanceId);
  const actuallyCreated = applied.state.corp.servers.filter((s) => !knownForts.has(s.id));
  expect(actuallyCreated).toHaveLength(1);
  expect(actuallyCreated[0]!.id).toBe(selectedExposure.fortId);
  expect(actuallyCreated[0]!.root).toEqual([agenda.instanceId]);
  expect(actuallyCreated[0]!.ice).toHaveLength(0);
  expect(applied.state.corp.credits).toBe(state.corp.credits - actionCreditCost(selected));
  expect(applied.state.corp.clicks).toBe(state.corp.clicks - actionClickCost(selected));
  expect(applied.state.corp.scoreArea).not.toContain(agenda.instanceId);
  const replay = replayEvents(
    state,
    applied.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok)
    throw Error("Native lower-exposure installation replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(applied.state));
});
