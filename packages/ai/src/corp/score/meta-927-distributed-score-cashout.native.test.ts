import { printedPlay } from "../../test-fixtures/printed-card.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView, hashGameState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { actionCreditCost } from "../../runtime/action-cost";

function loadOriginalPosition() {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta927-g24-distributed-score-cashout.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  return { ...fixture, ...corpVisibleBoardCompanion(fixture.input) };
}

function decideAtOriginalPosition(
  fixture: ReturnType<typeof loadOriginalPosition>,
) {
  const { input, runtime } = fixture;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
    { preserveLiveCommitment: true },
  );
  return chooseAiAction(input);
}

afterEach(resetResidentPlanPortfolioMemory);

it("binds spare distributed advancement to a same-turn liquid counter bank", () => {
  const fixture = loadOriginalPosition();
  const { input } = fixture;
  expect(input.playerView.own.gripOrHq).toHaveLength(
    input.playerView.own.maxHandSize + 1,
  );
  const decision = decideAtOriginalPosition(fixture);
  const operation = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(operation.type).toBe("play_operation");
  expect(fixture.state.cardInstances[operation.source]!.definitionId).toBe(517);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  const score = residentPlanPortfolioSnapshot(input)!.instances.find(
    (instance) => instance.instanceId === plan.rootPlanInstanceId,
  )!;
  const signal = (score.moduleState as { signal: CorpScoreProjectSignal })
    .signal;
  const agenda = input.playerView.servers
    .flatMap((s) => s.root)
    .find((card) => card.instanceId === signal.agendaInstanceId)!;
  const bank = input.playerView.servers
    .flatMap((s) => s.root)
    .find(
      (card) =>
        card.counterBankPreparationQuote?.sourceCardId === card.instanceId,
    )!;
  expect(agenda.type).toBe("agenda");
  expect(bank).toBeDefined();
  expect(signal.advancementCounterChoiceBinding).toMatchObject({
    kind: "place_advancement",
    placements: expect.arrayContaining([
      { targetCardId: agenda.instanceId, amount: 1 },
      { targetCardId: bank.instanceId, amount: 1 },
    ]),
  });
  const normalAdvance = input.legalActions.find(
    (action) =>
      action.type === "advance_card" && action.source === agenda.instanceId,
  )!;
  expect(normalAdvance).toBeDefined();
  expect(actionCreditCost(operation)).toBe(printedPlay(517));
  expect(actionCreditCost(normalAdvance)).toBe(1);
  expect(input.playerView.own.credits).toBe(printedPlay(517) + 1);
  const horizon = signal.sameTurnConversionCreditHorizon!;
  expect(horizon.stateVersion).toBe(input.playerView.stateVersion);
  expect(horizon.creditsBeforeScorePayout).toBe(1);

  let state = fixture.state;
  const initial = structuredClone(state);
  let placedOnBank = false,
    convertedBankCounters = 0,
    creditsBeforeScore: number | undefined;
  const steps: unknown[] = [];
  for (
    let n = 0;
    n < 10 && !state.corp.scoreArea.includes(agenda.instanceId);
    n++
  ) {
    const currentInput =
      n === 0
        ? input
        : buildAiDecisionInput(state, "corp", {
            ownDeckSnapshot: input.ownDeckSnapshot!,
            difficulty: input.difficulty,
            profileId: input.profileId,
          });
    const selected = n === 0 ? decision : chooseAiAction(currentInput);
    expect(selected.fallbackUsed || selected.timeoutUsed).toBe(false);
    const action = currentInput.legalActions.find(
      (a) => a.actionId === selected.actionId,
    )!;
    expect(action).toBeDefined();
    expect(action.type).not.toBe("end_turn");
    if (action.type === "score_agenda") creditsBeforeScore = state.corp.credits;
    const beforeBank =
      state.cardInstances[bank.instanceId]!.advancementCounters ?? 0;
    const beforeAdvancement =
      state.cardInstances[agenda.instanceId]!.advancementCounters ?? 0;
    const beforeCredits = state.corp.credits;
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(selected.selectedChoices
        ? { selectedChoices: selected.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
    const afterBank =
      state.cardInstances[bank.instanceId]!.advancementCounters ?? 0;
    steps.push({
      type: action.type,
      source: action.source,
      beforeCredits,
      afterCredits: state.corp.credits,
      beforeBank,
      afterBank,
      agendaCounters:
        state.cardInstances[agenda.instanceId]!.advancementCounters,
      scored: state.corp.scoreArea.includes(agenda.instanceId),
    });
    if (afterBank > beforeBank) {
      expect(afterBank - beforeBank).toBe(1);
      expect(state.cardInstances[agenda.instanceId]!.advancementCounters).toBe(beforeAdvancement + 1);
      placedOnBank = true;
    }
    if (afterBank < beforeBank) {
      const consumed = beforeBank - afterBank;
      const agendaGain =
        (state.cardInstances[agenda.instanceId]!.advancementCounters ?? 0) -
        beforeAdvancement;
      // The bank can fund the finish by paying out credits or by moving the
      // saved counter directly. Both preserve the same actual score liquidity.
      expect(
        state.corp.credits - beforeCredits + agendaGain,
        JSON.stringify(steps),
      ).toBe(consumed);
      convertedBankCounters += consumed;
    }
  }
  expect(placedOnBank).toBe(true);
  expect(convertedBankCounters, JSON.stringify(steps)).toBe(1);
  expect(state.corp.scoreArea).toContain(agenda.instanceId);
  expect(creditsBeforeScore).toBe(1);
  expect(state.corp.credits).toBe(1);
  expect(state.turnSerial).toBe(initial.turnSerial);
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(
    getPlayerView(initial, "corp").own.agendaPoints + 2,
  );
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Native distributed score funding replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
});

it("keeps the exact normal scoring head when the second target lacks a live bank quote", () => {
  const positive = loadOriginalPosition();
  const first = decideAtOriginalPosition(positive);
  expect(
    positive.input.legalActions.find((a) => a.actionId === first.actionId)
      ?.type,
  ).toBe("play_operation");
  const fixture = loadOriginalPosition();
  const bank = fixture.input.playerView.servers
    .flatMap((server) => server.root)
    .find(
      (card) =>
        card.counterBankPreparationQuote?.sourceCardId === card.instanceId,
    )!;
  const agenda = fixture.input.playerView.servers
    .flatMap((server) => server.root)
    .find((card) => card.type === "agenda")!;
  expect(bank.counterBankPreparationQuote).toBeDefined();
  // Deliberately incomplete producer fact; all physical facts stay unchanged.
  delete bank.counterBankPreparationQuote;
  const decision = decideAtOriginalPosition(fixture);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(
    fixture.input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({
    type: "advance_card",
    source: agenda.instanceId,
  });
});
