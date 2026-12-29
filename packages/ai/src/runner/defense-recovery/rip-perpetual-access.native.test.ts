import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { perpetualAccess } from "../../../../../tests/cards/perpetual-access/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: perpetualAccess, quantity: 1 },
    { id: 226, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1125, quantity: 1 }],
};
function fixture(shown: boolean) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `rip-perpetual-access-native-${shown}`,
      runnerDeck,
      corpDeck,
    }),
  );
  const probe = installRunnerProgramForTest(state, 226);
  const source = moveRunnerCardCopyToGrip(state, perpetualAccess);
  state.runner.credits = 0;
  state.runner.clicks = 2;
  const hazard = putCorpIceOnServer(state, "rd", 1125);
  state.cardInstances[hazard]!.rezzed = shown;
  state.cardInstances[hazard]!.faceup = shown;
  return { state, source, probe };
}
function execute(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "rip-sink-native-" + actionId,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result.state));
  return result.state;
}
function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "rip-perpetual-access-native",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  const decision = result.decisionDebug?.planFirstDecision;
  expect(result).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
  expect(decision?.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: state.stateVersion,
  });
  return { decision, result, input };
}

it("prepays the visible RIP defense from a legal zero-credit install instead of gaining one credit", () => {
  const { state, source, probe } = fixture(true);
  const { decision, result, input } = choose(state);
  expect(decision?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId),
  ).toMatchObject({ type: "install_card", source });
  const selected = execute(state, result.actionId!);
  expect(selected.runner.rig.programs).toEqual(
    expect.arrayContaining([source, probe]),
  );
  expect(selected.runner.credits).toBe(0);
  expect(selected.runner.clicks).toBe(1);
  const alternative = getLegalActions(state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const declined = execute(state, alternative.actionId);
  expect(declined.runner.rig.programs).not.toContain(source);
  expect(declined.runner.credits).toBe(1);
});
it("does not claim a specialized defense decision from a hidden ICE identity", () => {
  const { state } = fixture(false);
  const { result, decision, input } = choose(state);
  expect(input.playerView.servers.find((s) => s.id === "rd")?.ice[0]?.definitionId).toBeUndefined();
  expect(decision?.selectedPlan?.moduleId).not.toBe("runner.defense_and_recovery");
  expect(execute(state, result.actionId!).runner.clicks).toBeLessThan(state.runner.clicks);
});

it.each([true, false])(
  "keeps a native paid RIP removal owned when the visible shield is preferred (%s)",
  (shown) => {
    const { state, source, probe } = fixture(shown);
    // Controlled, valid starting marker; the actual current removal, install and
    // resulting credits/marker/usage are produced by native Engine actions.
    state.cardInstances[probe]!.counters = { rip: 1 };
    state.runner.credits = 1;
    const firstRemoval = getLegalActions(state, "runner").find(
      (a) =>
        a.source === probe &&
        a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
    )!;
    expect(firstRemoval).toMatchObject({
      type: "trigger_ability",
      costs: [{ clicks: 1, credits: 1 }],
      payload: { counterType: "rip", removeCounterAmount: 1 },
    });
    const first = choose(state);
    expect(first.decision?.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    expect(first.decision?.turnPlanning?.coverage).toMatchObject({
      status: "pass",
      missingActionCount: 0,
      conflictingActionCount: 0,
    });
    const disposition = first.decision?.dispositions.find(
      (d) => d.actionId === firstRemoval.actionId,
    );
    if (shown) {
      expect(disposition).toMatchObject({
        ownerModuleId: "runner.defense_and_recovery",
        disposition: "explicitly_nonproductive",
        evidenceCode:
          "runner_persistent_hazard_counter_deferred_for_current_rip_shield",
      });
    } else {
      expect(disposition).toBeUndefined();
    }
    let after = state;
    if (shown) {
      const shield = first.input.legalActions.find(
        (a) => a.actionId === first.result.actionId,
      )!;
      expect(shield).toMatchObject({ type: "install_card", source });
      after = execute(state, shield.actionId);
      expect(after.runner.rig.programs).toContain(source);
      expect(after.runner.credits).toBe(1);
      expect(after.runner.clicks).toBe(1);
      expect(after.cardInstances[probe]!.counters?.rip).toBe(1);
    }
    const current = shown ? choose(after) : first;
    const removal = current.input.legalActions.find(
      (a) => a.actionId === current.result.actionId,
    )!;
    expect(removal).toMatchObject({
      type: "trigger_ability",
      source: probe,
      payload: { counterType: "rip", removeCounterAmount: 1 },
    });
    expect(current.decision?.selectedPlan?.moduleId).toBe(
      "runner.defense_and_recovery",
    );
    const resolved = execute(after, removal.actionId);
    expect(resolved.runner.credits).toBe(0);
    expect(resolved.runner.clicks).toBe(after.runner.clicks - 1);
    expect(resolved.cardInstances[probe]!.counters?.rip ?? 0).toBe(0);
    expect(
      getLegalActions(resolved, "runner").some(
        (a) =>
          a.source === probe &&
          a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
      ),
    ).toBe(false);
  },
);
