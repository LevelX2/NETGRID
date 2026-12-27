import { describe, expect, it } from "vitest";

import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  installRunnerProgramForTest,
  mustAction,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const AI_BOON = 214;
const CREDIT_BLOCKS = 75;

function aiBoonStrengthGame(seed: string) {
  return toRunnerTurn(
    createGameAfterSetup({
      seed,
      runnerDeck: {
        ...ONR_V1_1_2K_RUNNER_DECK,
        id: `${seed}_runner`,
        name: "AI Boon Run Strength Runner",
        cards: [{ id: AI_BOON, quantity: 1 }, ...ONR_V1_1_2K_RUNNER_DECK.cards],
      },
      corpDeck: {
        ...ONR_V1_1_2K_CORP_DECK,
        id: `${seed}_corp`,
        name: "AI Boon Run Strength Corp",
        cards: [
          { id: CREDIT_BLOCKS, quantity: 1 },
          ...ONR_V1_1_2K_CORP_DECK.cards,
        ],
      },
      agendaPointsToWin: 7,
    }),
  );
}

function encounterCreditBlocksAtRunStrength(requestedStrength: number) {
  let state = aiBoonStrengthGame(`ai-boon-run-strength-${requestedStrength}`);
  state.runner.credits = 20;
  state.corp.credits = 20;
  const breakerId = installRunnerProgramForTest(state, AI_BOON);
  const iceId = putCorpIceOnServer(state, "rd", CREDIT_BLOCKS);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "rd",
  );
  if (!state.run) throw new Error("Run wurde nicht gestartet.");
  // Synthetic fixed strength isolates the native pump/break legality from RNG.
  state.run.runStartRandomStrengthByBreaker = {
    [breakerId]: requestedStrength,
  };
  state.run.runStartRandomStrength = requestedStrength;
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "rez_ice" &&
      action.source === iceId &&
      action.payload?.selectedSubtypesAfterRez === "sentry",
  );
  return { state, breakerId, iceId };
}

describe("AI Boon run strength", () => {
  it("uses the d6 result itself as run base strength", () => {
    let state = aiBoonStrengthGame("ai-boon-d6-is-run-strength");
    state.runner.credits = 20;
    state.corp.credits = 20;
    const breakerId = installRunnerProgramForTest(state, AI_BOON);
    putCorpIceOnServer(state, "rd", CREDIT_BLOCKS);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );

    const [result] = state.eventLog.at(-1)!.publicPayload.resolvedEffects!;
    expect(result).toMatchObject({ kind: "icebreaker_strength_change", sourceDefinitionId: AI_BOON });
    const dieRoll = result!.dieRoll!;
    expect(dieRoll).toBeGreaterThanOrEqual(1);
    expect(dieRoll).toBeLessThanOrEqual(6);
    expect(state.run?.runStartRandomStrengthByBreaker?.[breakerId]).toBe(
      dieRoll,
    );
    expect(result!.amount).toBe(dieRoll);
    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === breakerId,
      )?.randomRunStrengthState,
    ).toEqual({
      status: "resolved",
      actualStrength: dieRoll,
      currentStrengthAdjustment: 0,
    });
  });

  it("offers pump before break at strength 2 and accepts the break after pumping", () => {
    let { state, breakerId, iceId } = encounterCreditBlocksAtRunStrength(2);

    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === breakerId,
      )?.strength,
    ).toBe(2);
    expect(
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          action.payload?.breakerId === breakerId,
      ),
    ).toBe(false);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" &&
        action.payload?.breakerId === breakerId,
    );

    expect(
      getPlayerView(state, "runner").own.rig?.find(
        (card) => card.instanceId === breakerId,
      )?.strength,
    ).toBe(3);
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breakerId &&
        action.payload?.iceId === iceId,
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ai-boon-break-after-pump",
    });
    expect(result.ok).toBe(true);
    expect(result.state.run?.encounteredIceId).toBe(iceId);
    expect(breakAction.payload?.subroutineIndex).toBe(0);
    expect(result.state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(result.state.runner.credits).toBe(
      state.runner.credits - breakAction.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    );
  });

  it("accepts the Credit Blocks break from the stored run strength 5", () => {
    const { state, breakerId, iceId } = encounterCreditBlocksAtRunStrength(5);
    const breakAction = mustAction(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breakerId &&
        action.payload?.iceId === iceId,
    );

    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: breakAction.actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ai-boon-break-at-run-strength-five",
    });

    expect(result.ok).toBe(true);
    expect(result.state.run?.encounteredIceId).toBe(iceId);
    expect(breakAction.payload?.subroutineIndex).toBe(0);
    expect(result.state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(result.state.runner.credits).toBe(
      state.runner.credits - breakAction.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    );
  });
});
