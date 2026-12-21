import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import type { AiDecisionInput } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { describe, expect, it } from "vitest";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  chooseAiAction,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../index";
import { restoreStrategicIntentMemorySnapshot } from "../../strategic-intent-memory";
import { applyAction } from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { addCorpActionDebt } from "../../../../engine/src/game/turn/turn-basic-execution";

type CapturedCheckpoint = {
  input: AiDecisionInputWithDeckCapabilities;
  validation: Record<string, boolean>;
  runtime: {
    strategicIntent: Parameters<typeof restoreStrategicIntentMemorySnapshot>[1];
    residentPlanPortfolio: Parameters<
      typeof restoreResidentPlanPortfolioMemorySnapshot
    >[1];
  };
};

function checkpoint(index: number): CapturedCheckpoint {
  const captured = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-472-06-corp-terminal-hq-defense-d" +
          index +
          ".json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as CapturedCheckpoint;
  expect(Object.values(captured.validation)).toEqual(Array(9).fill(true));
  return captured;
}

function restore(captured: CapturedCheckpoint) {
  restoreStrategicIntentMemorySnapshot(
    captured.input,
    captured.runtime.strategicIntent,
    captured.input.ownDeckSnapshot!.deckSnapshotId,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    captured.input,
    captured.runtime.residentPlanPortfolio,
  );
}

function expectTerminalHqClosure(input: AiDecisionInput) {
  const decision = chooseAiAction(input, { persistTacticalPlanMemory: false });
  expect(decision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(action).toMatchObject({ type: "install_card", payload: { serverId: "hq" } });
  expect(visibleSourceDefinitionsByInstanceId(input.playerView)[action.source]).toBe(456);
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    rootPlanInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
    leafExecutorInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
    priority: { effectiveClass: "P2" },
    selectedStep: {
      stepId: `${expectedPlanId("corp.defend_servers", "server-defense-portfolio")}:allocate`,
    },
    route: {
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: expectedPlanId("corp.defend_servers", "server-defense-portfolio"),
    },
  });
  return action;
}

describe("pairing 472: exact terminal central-defense ownership", () => {
  it("executes funded terminal HQ closure ahead of distant nonterminal score funding", () => {
    const captured = checkpoint(110);
    restore(captured);
    expectTerminalHqClosure(captured.input);
  });

  it("revalidates HQ priority after a legal draw changes the central exposure", () => {
    const first = checkpoint(108);
    const position = corpVisibleBoardCompanion(first.input, {
      missingVisibility: "standard_installation",
      modify: state => {
        addCorpActionDebt(state, { amount: 1, reason: "controlled_forgo_before_hq_defense", source: "test" });
        const agenda = state.corp.rd.find(id => state.cardInstances[id]!.definitionId === 415)!;
        if (!agenda) throw Error("Missing controlled mandatory-draw target");
        state.corp.rd = [agenda, ...state.corp.rd.filter(id => id !== agenda)];
      },
    });
    first.input = position.input;
    restore(first);
    const forgo = chooseAiAction(first.input, {
      persistTacticalPlanMemory: false,
    });
    expect(forgo.actionId).toBe(currentOffer(first.input, "forgo_action").actionId);
    expect(forgo.fallbackUsed || forgo.timeoutUsed).toBe(false);

    const applied = applyAction(position.state, {
      matchId: position.state.matchId, side: "corp", actionId: forgo.actionId!,
      clientKnownStateVersion: position.state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    const drawInput = buildAiDecisionInput(applied.state, "corp", { ownDeckSnapshot: first.input.ownDeckSnapshot! });
    expect(allocateCorpCentralDefenseFromAiFacts({ input: drawInput })).toMatchObject({
      status: "known",
      selectedServerId: "rd",
    });
    const beforeDraw = chooseAiAction(drawInput, {
      persistTacticalPlanMemory: false,
    });
    expect(beforeDraw).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const draw = drawInput.legalActions.find(
      (action) => action.type === "draw_card" && action.source === "basic_action",
    );
    expect(draw).toBeDefined();
    expect(beforeDraw.actionId).not.toBe(draw!.actionId);

    const drawn = applyAction(applied.state, {
      matchId: applied.state.matchId, side: "corp", actionId: draw!.actionId,
      clientKnownStateVersion: applied.state.stateVersion,
    });
    if (!drawn.ok) throw Error(drawn.error.message);
    const exposed = buildAiDecisionInput(drawn.state, "corp", {
      ownDeckSnapshot: first.input.ownDeckSnapshot!,
    });
    expect(allocateCorpCentralDefenseFromAiFacts({ input: exposed })).toMatchObject({
      status: "known",
      evidence: { hq: { threat: "terminal" } },
    });
    const existing = exposed.playerView.servers.find(s => s.id === "hq")!.ice;
    expect(existing).toHaveLength(1);
    const quote = existing[0]!.effectiveRezCostQuote;
    if (quote?.complete !== true) throw Error("Missing current HQ rez quote");
    const income = currentOffer(exposed, "gain_credit");
    expect(exposed.playerView.own.clicks).toBe(1);
    expect(exposed.playerView.own.credits + Number(income.payload?.gainCreditsAmount))
      .toBeLessThan(quote.finalCredits);
    const install = expectTerminalHqClosure(exposed);
    const protectedHq = applyAction(drawn.state, {
      matchId: drawn.state.matchId,
      side: "corp",
      actionId: install.actionId,
      clientKnownStateVersion: drawn.state.stateVersion,
    });
    if (!protectedHq.ok) throw Error(protectedHq.error.message);
    const corp = protectedHq.state.corp;
    expect(corp.servers.find(s => s.id === "hq")!.ice).toContain(install.source);
    expect(corp.hq).not.toContain(install.source);
    expect(corp.credits).toBe(
      drawn.state.corp.credits - install.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    );
    expect(corp.credits).toBeGreaterThanOrEqual(
      Number(install.payload?.postInstallRezQuoteFinalCredits),
    );
  });
});
