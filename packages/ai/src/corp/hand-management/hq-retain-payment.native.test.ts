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
const corpDeckWithWall = {
  ...fixture.decks.corp,
  cards: [
    ...fixture.decks.corp.cards,
    { id: 7, quantity: 2 },
    { id: 490, quantity: 1 },
  ],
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
  wallFixture?: { archivesAlreadyAtMatchpoint: boolean },
) {
  const matchId = `hand-native-hq-retention-${runnerCredits}-${corpCredits}-${archiveLayers}-${runnerClicksAfterPayment}${wallFixture ? "-wall" : ""}`;
  matches.add(matchId);
  let state = createGameAfterSetup({
    matchId,
    seed: "HAND-REVIEW",
    corpDeck: wallFixture ? corpDeckWithWall : corpDeck,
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
  if (wallFixture) setup.withCorpIceOnServer("archives", 490);
  else if (archiveLayers > 0) setup.withRezzedCorpIceOnServer("archives", 642);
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
  const archivesAgendas = Object.values(state.cardInstances)
    .filter((card) => card.definitionId === 7)
    .slice(0, wallFixture?.archivesAlreadyAtMatchpoint ? 2 : 1);
  for (const card of archivesAgendas) {
    removeFromAllZones(state, card.instanceId);
    state.corp.archives.push(card.instanceId);
    card.zone = { side: "corp", zone: "archives" };
    card.faceup = false;
  }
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
    const corp = getLegalActions(state, "corp");
    const next: LegalAction | undefined =
      corp.find((a) => a.type === "rez_ice") ??
      runner.find((a) =>
        ["steal_agenda", "access_card", "continue_run"].includes(a.type),
      ) ??
      corp.find((a) => ["decline_rez", "continue_run"].includes(a.type));
    expect(next, state.timingPoint).toBeDefined();
    state = apply(state, next!);
  }
  if (!state.winner) expect(state.run).toBeUndefined();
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
    expect(decision.selectedChoices).toMatchObject({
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
    expect([...paid.corp.hq].sort()).toEqual(pay ? [String(agenda.value)] : []);
    for (const id of before.corp.hq.filter((id) => !paid.corp.hq.includes(id))) {
      expect(paid.corp.archives).toContain(id);
    }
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

it.each([
  { corpCredits: 4, archivesAlreadyAtMatchpoint: false },
  { corpCredits: 13, archivesAlreadyAtMatchpoint: true },
])(
  "avoids a terminal Archives steal at the exact ICE rez budget (%j)",
  ({ corpCredits, archivesAlreadyAtMatchpoint }) => {
    const before = paymentWindow(10, corpCredits, 0, 1, {
      archivesAlreadyAtMatchpoint,
    });
    const input = buildAiDecisionInput(before, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: corpDeckWithWall.id,
        cards: corpDeckWithWall.cards.map(({ id: cardId, quantity }) => ({
          cardId,
          quantity,
        })),
      },
    });
    const choice = before.pendingChoice!;
    const expected = archivesAlreadyAtMatchpoint
      ? []
      : choice.options
          .filter(
            (option) =>
              before.cardInstances[String(option.value)]?.definitionId === 646,
          )
          .map((option) => option.id);
    expect(expected).toHaveLength(archivesAlreadyAtMatchpoint ? 0 : 1);

    const decision = chooseCorpAction(input);
    const resolve = offer(
      before,
      "corp",
      (action) => action.actionId === decision.actionId,
    );
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
      selectedOptionIds: expected,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const paid = apply(before, resolve, decision.selectedChoices);
    expect([...paid.corp.hq].sort()).toEqual(
      choice.options.filter((option) => expected.includes(option.id)).map((option) => String(option.value)).sort(),
    );
    expect(paid.corp.credits).toBe(corpCredits - 2 * expected.length);
    const after = visitArchives(paid);
    expect(after.winner).toBeNull();
    const wall = after.corp.servers.find((server) => server.id === "archives")!
      .ice[0]!;
    expect(after.cardInstances[wall]?.rezzed).toBe(archivesAlreadyAtMatchpoint);
    assertReplay(before, after);

    const counterfactual = visitArchives(
      apply(before, resolve, {
        choiceId: choice.choiceId,
        selectedOptionIds: archivesAlreadyAtMatchpoint
          ? choice.options.map((option) => option.id)
          : [],
      }),
    );
    expect(counterfactual).toMatchObject({
      winner: "runner",
      gameEndReason: "agenda_points",
    });
    assertReplay(before, counterfactual);
  },
);
