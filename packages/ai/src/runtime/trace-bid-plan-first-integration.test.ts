import {
  applyAction,
  applyRandomizedTraceBidSelection,
  createGame,
  getLegalActions,
  quoteRandomizedTraceBidSelection,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type CardDefinitionId,
  type GameState,
} from "@netgrid/shared";
import { beforeEach, describe, expect, it } from "vitest";

import {
  applyChoice,
  installRunnerProgramForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

describe("Plan-first Blind Trace bid integration", () => {
  beforeEach(() => resetResidentPlanPortfolioMemory());

  it("executes Hunter's guaranteed bid directly on the bound step without a draw", () => {
    const state = blindCorpTraceState();
    const input = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: deckSnapshot(state),
    });
    const decision = chooseAiAction(input, {
      quoteRandomizedTraceBidSelection: () => {
        throw Error("unopposed bid must not draw");
      },
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedStep?.stepId).toBeTruthy();
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    expect(decision.selectionKind).toBe("direct");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.actionId).toBe(
      input.legalActions.find((a) => a.type === "resolve_choice")!.actionId,
    );
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [
        state.pendingChoice!.options.find((o) => o.value === 1)!.id,
      ],
    });
    if (!decision.actionId || !decision.selectedChoices)
      throw Error("Missing bound Hunter bid");
    const applied = applyAction(state, {
      side: "corp",
      matchId: state.matchId,
      clientKnownStateVersion: state.stateVersion,
      actionId: decision.actionId,
      selectedChoices: decision.selectedChoices,
      idempotencyKey: "unopposed-hunter",
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.trace).toMatchObject({
      corpBid: 1,
      status: "runner_bid",
    });
    const zero = applied.state.pendingChoice!.options.find(
      (o) => o.value === 0,
    )!;
    const resolved = applyChoice(applied.state, "runner", zero.id);
    expect(resolved.corp.credits).toBe(state.corp.credits - 1);
    expect(resolved.runner.tags).toBe(state.runner.tags + 1);
  });

  it("completes only the already-bound resolve_choice through one Engine-randomized command", () => {
    const state = blindCorpTraceState();
    installRunnerProgramForTest(state, 216);
    const resolveChoice = getLegalActions(state, "corp").find(
      (action) => action.type === "resolve_choice",
    );
    if (!resolveChoice || !state.pendingChoice) {
      throw new Error("Expected bound Trace resolve_choice.");
    }
    const input = buildAiDecisionInput(state, "corp", {
      ownDeckSnapshot: deckSnapshot(state),
      decisionId: "plan-first-blind-trace",
      profileId: "plan-first-blind-trace",
    });
    const decision = chooseAiAction(input, {
      persistTacticalPlanMemory: false,
      quoteRandomizedTraceBidSelection: (request) =>
        quoteRandomizedTraceBidSelection(state, request),
    });

    expect(decision.selectionKind).toBe(
      "engine_randomized_trace_bid_selection",
    );
    if (decision.selectionKind !== "engine_randomized_trace_bid_selection")
      return;
    expect(decision.engineCommand.quote).toMatchObject({
      actionId: resolveChoice.actionId,
      choiceId: state.pendingChoice.choiceId,
      side: "corp",
      assessment: {
        traceId: state.trace?.traceId,
        traceRulesProfile: "classic_blind",
      },
    });
    expect(decision.engineCommand.quote.planStepId.length).toBeGreaterThan(0);
    expect(
      decision.engineCommand.quote.candidates.every((candidate) =>
        state.pendingChoice?.options.some(
          (option) =>
            option.id === candidate.optionId && option.value === candidate.bid,
        ),
      ),
    ).toBe(true);
    expect(decision.engineCommand.quote.candidates.length).toBeGreaterThan(1);

    const applied = applyRandomizedTraceBidSelection(state, {
      ...decision.engineCommand,
      idempotencyKey: "plan-first-blind-trace:apply",
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.receipt.selectedLegalAction.actionId).toBe(
      resolveChoice.actionId,
    );
    expect(applied.receipt.planStepId).toBe(
      decision.engineCommand.quote.planStepId,
    );
    expect(applied.state.trace?.status).toBe("base_link");
  });
});

function blindCorpTraceState(): GameState {
  const state = createGame({
    seed: "plan-first-blind-trace",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 216),
        { id: 216, quantity: 1 },
      ],
    },
    setupMode: "completed",
    traceRulesProfile: "classic_blind",
  });
  const sourceCardInstanceId = "native_trace_hunter";
  state.cardInstances[sourceCardInstanceId] = {
    instanceId: sourceCardInstanceId,
    definitionId: 461,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverIce", serverId: "rd" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.corp.servers
    .find((server) => server.id === "rd")!
    .ice.push(sourceCardInstanceId);
  const sourceDefinitionId = state.cardInstances[sourceCardInstanceId]
    ?.definitionId as CardDefinitionId | undefined;
  if (!sourceDefinitionId) throw new Error("Corp identity source missing.");
  state.activeSide = "corp";
  state.corp.credits = 5;
  state.trace = {
    traceId: 1,
    sourceCardInstanceId,
    sourceDefinitionId,
    traceRulesProfile: "classic_blind",
    traceLimit: 5,
    effectiveTraceLimit: 5,
    corpBidMax: 5,
    status: "corp_bid",
    bidsRevealed: false,
    successEffect: { type: "add_tag", amount: 1 },
  };
  state.pendingChoice = {
    choiceId: `1.corp.bid.${state.stateVersion}`,
    side: "corp",
    source: "trace:1",
    prompt: "Verdecktes Korp-Gebot wählen",
    kind: "bid_amount",
    options: Array.from({ length: 6 }, (_, bid) => ({
      id: `bid_${bid}`,
      label: `${bid} Credits`,
      publicLabel: "Gebot festlegen",
      value: bid,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility: "hidden_info_barrier",
  };
  return state;
}

function deckSnapshot(state: GameState): AiDeckStrategyDeckSnapshot {
  const counts = new Map<number, number>();
  for (const instanceId of [
    ...state.corp.hq,
    ...state.corp.rd,
    ...state.corp.archives,
  ]) {
    const definitionId = state.cardInstances[instanceId]?.definitionId;
    if (!definitionId) continue;
    counts.set(definitionId, (counts.get(definitionId) ?? 0) + 1);
  }
  return {
    deckSnapshotId: "plan-first-blind-trace-deck",
    side: "corp",
    cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
  };
}
