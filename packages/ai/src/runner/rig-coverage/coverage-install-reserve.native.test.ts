import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  standardDeck,
  deckDefinition,
} from "../../simulation/last-call-at-rd.test-support";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "binds the affordable breaker after preserving credits (cheap first=%s)",
  (cheapFirst) => {
    const deck = standardDeck("standard_runner_umweg_uebers_archiv");
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "speculative-coverage",
        rulesFormatId: "revised_constructed",
        runnerDeck: deckDefinition(deck),
        corpDeck: deckDefinition(
          standardDeck("standard_corp_zoll_oder_zunder"),
        ),
      }),
    );
    RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerCardInGrip(cheapFirst ? 1220 : 711)
      .withRunnerCardInGrip(cheapFirst ? 711 : 1220)
      .withRunnerCardInGrip(1222)
      .withRunnerProgramInstalled(712)
      .withRunnerProgramInstalled(710)
      .withRunnerCredits(5)
      .withRunnerClicks(2)
      .withCorpIceOnServer("hq", 703)
      .withRezzedCorpIceOnServer("rd", 729)
      .withCorpIceOnServer("rd", 704)
      .withCorpRemoteRoot("r1", 724, 1)
      .withRezzedCorpIceOnServer("r1", 1218);
    state.turnSerial = 13;
    state.cardInstances[state.runner.rig.programs[1]!]!.maintenance = true;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: deck.standardDeckId,
        side: "runner",
        cards: deck.cards,
      },
    });
    for (const id of [711, 1220]) {
      expect(
        input.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            state.cardInstances[a.source]?.definitionId === id,
        ),
      ).toBe(true);
    }
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("install_card");
    expect(state.cardInstances[action.source]?.definitionId).toBe(1220);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.rig_and_coverage");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    // Dummy Plug now installs for free. Its two-credit break is paid later.
    expect(result.state.runner.credits).toBe(state.runner.credits);
    expect(result.state.runner.rig.programs).toContain(action.source);
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);
