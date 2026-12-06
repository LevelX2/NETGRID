import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { DeckDefinition, Side } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { quoteRunnerRunTarget } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(scored: boolean, credits = 3) {
  const runnerDeck: DeckDefinition = {
    id: "scoring-remote-reserve-runner",
    side: "runner",
    name: "Wall coverage and R&D",
    identity: 587,
    cards: [
      [233, 1],
      [283, 1],
      [351, 1],
      [240, 20],
      [309, 20],
    ].map(([id, quantity]) => ({ id: id!, quantity: quantity! })),
  };
  const corpDeck: DeckDefinition = {
    id: "scoring-remote-reserve-corp",
    side: "corp",
    name: "Scoring fort",
    identity: 3,
    cards: [
      [635, 1],
      [444, 1],
      [99, 1],
      [75, 1],
      [473, 1],
      [588, 2],
      [502, 39],
    ].map(([id, quantity]) => ({ id: id!, quantity: quantity! })),
  };
  let state = createGameAfterSetup({
    seed: "scoring-remote-reserve",
    runnerDeck,
    corpDeck,
  });
  const step = (side: Side, type: string) => {
    const action = getLegalActions(state, side).find(
      (candidate) => candidate.type === type,
    );
    if (!action) throw new Error(`Missing native ${side} ${type}`);
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    return result.event;
  };
  step("corp", "mandatory_draw");
  for (let count = 0; count < 3; count++) step("corp", "gain_credit");
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(5);
  step("corp", "end_turn");
  for (let count = 0; count < 4; count++) step("runner", "gain_credit");
  step("runner", "end_turn");
  step("corp", "mandatory_draw");
  if (scored) {
    RealEngineFixtureBuilder.forState(state).withCorpRemoteAgenda("r1", 3);
    const event = step("corp", "score_agenda");
    expect(event.publicPayload).toMatchObject({
      actor: "corp",
      actionType: "score_agenda",
      serverId: "r1",
    });
  }
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(233)
    .withRunnerProgramInstalled(283)
    .withRunnerCardInGrip(351)
    .withRunnerCredits(credits)
    .withCorpCredits(20)
    .withRezzedCorpIceOnServer("hq", 444)
    .withRezzedCorpIceOnServer("rd", 99)
    .withRezzedCorpIceOnServer("r1", 635)
    .withCorpIceOnServer("r1", 75)
    .withCorpIceOnServer("r1", 473)
    .withCorpHqSize(5);
  state.runner.memoryUsed = 2;
  const hardwareId = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === 351,
  )!;
  state.runner.grip = state.runner.grip.filter((id) => id !== hardwareId);
  state.runner.rig.hardware.push(hardwareId);
  Object.assign(state.cardInstances[hardwareId]!, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  for (const id of state.runner.stack
    .filter((id) => state.cardInstances[id]!.definitionId === 240)
    .slice(0, 5)) {
    state.runner.stack = state.runner.stack.filter((cardId) => cardId !== id);
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  step("corp", "end_turn");
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
  const action = input.legalActions.find(
    (candidate) =>
      candidate.type === "start_run" && candidate.payload?.serverId === "rd",
  )!;
  const quote = quoteRunnerRunTarget({
    input,
    runActionId: action.actionId,
    targetServerId: "rd",
  })!;
  return { input, ...quote };
}

describe("preparing for a publicly established scoring Remote", () => {
  it("keeps building liquid credits instead of using a free Central information run", () => {
    const { input, economy } = fixture(true);
    expect(
      input.playerView.servers.find((server) => server.id === "r1")!.root,
    ).toEqual([]);
    expect(economy.creditReservePolicy.remotePressureReserveActive).toBe(true);
    expect(economy.creditReservePolicy.evidence).toContain(
      "remote_pressure_server:r1",
    );
    expect(economy.creditReservePolicy.remotePressureReserve).toBeGreaterThan(
      input.playerView.own.credits,
    );
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === decision.actionId)
        ?.type,
    ).toBe("gain_credit");
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.economy");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it("does not infer an established scoring fort from an empty fortified Remote alone", () => {
    const { economy } = fixture(false);
    expect(economy.creditReservePolicy.remotePressureReserveActive).toBe(false);
  });

  it("uses the installed R&D multiaccess once the reserve is funded", () => {
    const { input, economy, target } = fixture(true, 30);
    expect(input.playerView.own.credits).toBeGreaterThan(
      economy.desiredCreditReserve,
    );
    expect(target.multiaccessAvailable).toBe(true);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      ),
    ).toMatchObject({ type: "start_run", payload: { serverId: "rd" } });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
});
