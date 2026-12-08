import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  assertReplay,
  offer,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { chooseCorpAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import fixture from "../../runner/hand-development/fixtures/wartungsfenster-test-decks.json";
import { selectedCorpHqRetainPayment } from "./hq-retain-payment-choice";

const corpDeck = {
  ...fixture.decks.corp,
  cards: [...fixture.decks.corp.cards, { id: 7, quantity: 1 }],
} as DeckDefinition;
const matches = new Set<string>();

afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

function paymentWindow(
  runnerCredits: number,
  corpCredits: number,
  archiveLayers: number,
  runnerClicksAfterPayment: number,
) {
  const matchId = `hand-native-hq-retention-${runnerCredits}-${corpCredits}-${archiveLayers}-${runnerClicksAfterPayment}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: "HAND-REVIEW",
    corpDeck,
    runnerDeck: {
      ...(fixture.decks.runner as DeckDefinition),
      cards: [...fixture.decks.runner.cards, { id: 325, quantity: 1 }],
    },
    agendaPointsToWin: 7,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const setup = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(corpCredits)
    .withRunnerCredits(runnerCredits)
    .withRunnerCardInGrip(325)
    .withCorpCardInHq(628)
    .withCorpCardInHq(646);
  if (archiveLayers > 0) setup.withRezzedCorpIceOnServer("archives", 642);
  if (archiveLayers > 1) {
    const secondSibyl = state.corp.rd.find(
      (cardId) => state.cardInstances[cardId]?.definitionId === 642,
    )!;
    expect(secondSibyl).toBeDefined();
    removeFromAllZones(state, secondSibyl);
    state.corp.servers
      .find((server) => server.id === "archives")!
      .ice.push(secondSibyl);
    Object.assign(state.cardInstances[secondSibyl]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "archives" },
      rezzed: true,
      faceup: true,
    });
  }
  const agendapoints = Object.values(state.cardInstances).filter(
    (card) => card.definitionId === 656,
  );
  for (const { instanceId } of agendapoints) {
    removeFromAllZones(state, instanceId);
    state.runner.scoreArea.push(instanceId);
    Object.assign(state.cardInstances[instanceId]!, {
      zone: { side: "runner", zone: "scoreArea" },
      controller: "runner",
      faceup: true,
    });
  }
  setup.withCorpCardInHq(7);
  const archivesAgenda = state.corp.hq.pop()!;
  state.corp.archives.push(archivesAgenda);
  state.cardInstances[archivesAgenda]!.zone = {
    side: "corp",
    zone: "archives",
  };
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "end_turn"),
  );
  for (
    let remaining = state.runner.clicks;
    remaining > runnerClicksAfterPayment + 2;
    remaining--
  )
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "draw_card"),
    );
  const successfulHq = (start: GameState) => {
    const run = apply(
      start,
      offer(
        start,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    return apply(
      run,
      offer(run, "runner", (a) => a.type === "access_card"),
    );
  };
  let afterRun = successfulHq(state);
  if (
    getLegalActions(afterRun, "runner").some((a) => a.type === "steal_agenda")
  ) {
    // Controlled hidden order. Both complete paths use native run and access.
    state.corp.hq.reverse();
    afterRun = successfulHq(state);
  }
  expect(afterRun.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
  return apply(
    afterRun,
    offer(
      afterRun,
      "runner",
      (a) =>
        a.type === "play_event" &&
        afterRun.cardInstances[a.source]?.definitionId === 325,
    ),
  );
}

function visitArchives(state: GameState) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  for (let count = 0; state.run && !state.winner && count < 20; count++) {
    const runner = getLegalActions(state, "runner");
    const next: LegalAction | undefined =
      runner.find((a) =>
        ["steal_agenda", "access_card", "continue_run"].includes(a.type),
      ) ??
      getLegalActions(state, "corp").find((a) => a.type === "continue_run");
    expect(next, state.timingPoint).toBeDefined();
    state = apply(state, next!);
  }
  expect(state.run).toBeUndefined();
  return state;
}

it.each([
  {
    runnerCredits: 5,
    corpCredits: 4,
    archiveLayers: 1,
    runnerClicks: 1,
    pay: false,
    loss: false,
  },
  {
    runnerCredits: 5,
    corpCredits: 7,
    archiveLayers: 1,
    runnerClicks: 1,
    pay: true,
    loss: false,
  },
  {
    runnerCredits: 10,
    corpCredits: 4,
    archiveLayers: 1,
    runnerClicks: 1,
    pay: true,
    loss: true,
  },
  {
    runnerCredits: 10,
    corpCredits: 4,
    archiveLayers: 2,
    runnerClicks: 1,
    pay: true,
    loss: true,
  },
  {
    runnerCredits: 5,
    corpCredits: 4,
    archiveLayers: 0,
    runnerClicks: 1,
    pay: true,
    loss: true,
  },
  {
    runnerCredits: 5,
    corpCredits: 4,
    archiveLayers: 0,
    runnerClicks: 0,
    pay: false,
    loss: false,
  },
])(
  "grounds HQ retention in Archives reachability and the ordinary credit reserve (%j)",
  ({ runnerCredits, corpCredits, archiveLayers, runnerClicks, pay, loss }) => {
    const before = paymentWindow(
      runnerCredits,
      corpCredits,
      archiveLayers,
      runnerClicks,
    );
    const input = buildAiDecisionInput(before, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: corpDeck.id,
        cards: corpDeck.cards.map(({ id: cardId, quantity }) => ({
          cardId,
          quantity,
        })),
      },
    });
    const agenda = before.pendingChoice!.options.find(
      (option) =>
        before.cardInstances[String(option.value)]?.definitionId === 646,
    )!;
    expect(agenda).toBeDefined();
    expect(input.playerView.opponent.agendaPoints).toBe(4);
    expect(input.playerView.opponent.clicks).toBe(runnerClicks);
    expect(getPlayerView(before, "runner").pendingChoice).toBeUndefined();
    expect(before.pendingChoice!.maxSelections).toBe(2);
    const expectedOptions = pay ? [agenda.id] : [];
    const decision = chooseCorpAction(input);
    const action = offer(
      before,
      "corp",
      (a) => a.actionId === decision.actionId,
    );
    expect(decision.selectedChoices).toEqual({
      choiceId: before.pendingChoice!.choiceId,
      selectedOptionIds: expectedOptions,
    });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.hand_and_agenda_management" },
      route: { actionId: action.actionId, stateVersion: before.stateVersion },
    });
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const malformedExecutor = {
      ...portfolio,
      instances: portfolio.instances.map((plan) =>
        plan.instanceId === portfolio.executorInstanceId
          ? { ...plan, moduleState: { kind: "economy" } }
          : plan,
      ),
    };
    expect(() =>
      selectedCorpHqRetainPayment(input, action, malformedExecutor),
    ).toThrow(/window_origin_missing/);
    const paid = apply(before, action, decision.selectedChoices);
    expect(paid.corp.credits).toBe(corpCredits - 2 * expectedOptions.length);
    if (runnerClicks === 0)
      expect(
        getLegalActions(paid, "runner").some(
          (offer) => offer.type === "start_run",
        ),
      ).toBe(false);
    const after = runnerClicks > 0 ? visitArchives(paid) : paid;
    expect(after.winner).toBeNull();
    assertReplay(before, after);

    if (loss) {
      const decline = apply(before, action, {
        choiceId: before.pendingChoice!.choiceId,
        selectedOptionIds: [],
      });
      const loss = visitArchives(decline);
      expect(loss).toMatchObject({
        winner: "runner",
        gameEndReason: "agenda_points",
      });
      assertReplay(before, loss);
    }
  },
);
