import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  apply,
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";

const EVENT = 682;
const ICE = 729;
let matchId: string;
afterEach(() => releaseAiMatchRuntime(matchId));

it.each([1, 2])(
  "spends the event only for a real extra HQ access with %i cards in HQ",
  (count) => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: `native-hq-access-cap-${count}`,
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            { id: 306, quantity: 10 },
            { id: EVENT, quantity: 1 },
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_001,
          cards: [...DEMO_DECKS.demo_corp_001.cards, { id: ICE, quantity: 1 }],
        },
      }),
    );
    matchId = state.matchId;
    RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer("rd", ICE)
      .withCorpHqSize(count)
      .withRunnerCardInGrip(EVENT)
      .withRunnerCredits(3)
      .withRunnerClicks(3);
    const input = nativeInput(state, "runner");
    expect(input.playerView.opponent.handCount).toBe(count);
    const source = state.runner.grip.find(
      (id) => state.cardInstances[id]?.definitionId === EVENT,
    )!;
    const event = input.legalActions.find(
      (a) =>
        a.type === "play_event" &&
        a.source === source &&
        a.payload?.serverId === "hq",
    )!;
    expect(input.legalActions).toContainEqual(
      expect.objectContaining({
        type: "start_run",
        payload: expect.objectContaining({ serverId: "hq" }),
      }),
    );
    expect(event.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(1);
    expect(event.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(1);
    const decision = chooseAiAction(input);
    const run = offered(
      state,
      "runner",
      (a) => a.actionId === decision.actionId,
    );
    expect(run.type).toBe(count === 1 ? "start_run" : "play_event");
    expect(run.payload?.serverId).toBe("hq");
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.pressure_central" },
      route: { actionId: run.actionId, stateVersion: state.stateVersion },
    });
    state = apply(state, run, decision.selectedChoices);
    while (state.run && !state.run.breach) {
      const step = getLegalActions(state, state.activeSide).find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
      if (!step) throw Error("Missing native HQ continuation");
      state = apply(state, step);
    }
    expect(state.run?.breach?.queue).toHaveLength(count);
    expect(state.runner.credits).toBe(count === 1 ? 3 : 2);
    expect(state.runner.grip.includes(event.source)).toBe(count === 1);
  },
);
