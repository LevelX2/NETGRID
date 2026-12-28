import { expect, it } from "vitest";
import {
  applyAction,
  hashState,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";

import { paidEmptyFortIceStrengthDisposition } from "../corp/defense/paid-fort-ice-strength";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

const METAFRAME = 1001;
const ICE = 1025;
const CRYSTAL_WALL = 444;
const DWARF = 233;
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...(!DEMO_DECKS.demo_runner_001.cards.some((c) => c.id === DWARF)
      ? [{ id: DWARF, quantity: 1 }]
      : []),
  ],
};
const deck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: METAFRAME, quantity: 1 },
    { id: ICE, quantity: 1 },
    ...(!DEMO_DECKS.demo_corp_001.cards.some((c) => c.id === CRYSTAL_WALL)
      ? [{ id: CRYSTAL_WALL, quantity: 1 }]
      : []),
  ],
};

function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.code);
  return result.state;
}

function prepareState(
  withIce: boolean | "hq-rezzed" | "hq-unrezzed",
  runnerCredits = 1,
) {
  resetResidentPlanPortfolioMemory();
  let state = createGameAfterSetup({
    seed: `metaframe-native-${withIce}`,
    corpDeck: deck,
    runnerDeck,
  });
  const fixtures = RealEngineFixtureBuilder.forState(state);
  fixtures.withCorpRemoteRoot("r1", METAFRAME, 3);
  fixtures.withCorpHqSize(3);
  if (withIce === true) fixtures.withCorpIceOnServer("archives", ICE);
  if (withIce === "hq-rezzed" || withIce === "hq-unrezzed") {
    if (withIce === "hq-rezzed")
      fixtures.withRezzedCorpIceOnServer("hq", CRYSTAL_WALL);
    else fixtures.withCorpIceOnServer("hq", CRYSTAL_WALL);
    fixtures.withRunnerProgramInstalled(DWARF).withRunnerCredits(runnerCredits);
  }
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (a) =>
        a.type === "score_agenda" &&
        a.payload?.selectedServerId ===
          (typeof withIce === "string" ? "hq" : "archives"),
    )!,
  );
  while (state.corp.clicks > 0)
    state = apply(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "gain_credit")!,
    );
  return state;
}

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "metaframe-native",
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

it("completes natively without buying a strength bonus for an empty scored fort", () => {
  const state = prepareState(false);
  const input = inputFor(state);
  const decision = chooseCorpAction(input);
  const paid = input.legalActions.find(
    (a) => a.type === "end_turn" && a.source !== "game_rule",
  )!;
  expect(paid.payload).toMatchObject({
    paidFortIceStrengthSourceDefinitionId: METAFRAME,
    paidFortIceStrengthServerId: "archives",
    paidFortIceStrengthCost: 0,
    paidFortIceStrengthAmount: 1,
  });
  const end = input.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(end.type).toBe("end_turn");
  expect(end.source).toBe("game_rule");
  expect(decision.reasonCode).toBe("plan_first.corp.complete_turn");

  const after = apply(state, end);
  expect(after.activeSide).toBe("runner");
  expect(after.corp.credits).toBe(state.corp.credits);
  expect(after.paidScoredFortIceStrength ?? []).toEqual([]);
  expect(hashState(apply(state, end))).toBe(hashState(after));
});

it("does not suppress a priced fort bonus with a real ICE target or stale binding", () => {
  const state = prepareState(true);
  const input = inputFor(state);
  const paid = input.legalActions.find(
    (a) => a.type === "end_turn" && a.source !== "game_rule",
  )!;
  expect(paid.payload).toMatchObject({
    paidFortIceStrengthSourceDefinitionId: METAFRAME,
    paidFortIceStrengthServerId: "archives",
    paidFortIceStrengthCost: 1,
  });
  expect(paidEmptyFortIceStrengthDisposition(input, paid)).toBeUndefined();
  const after = apply(state, paid);
  expect(after.corp.credits).toBe(state.corp.credits - 1);
  expect(after.paidScoredFortIceStrength).toMatchObject([
    { serverId: "archives", amount: 1 },
  ]);

  const empty = inputFor(prepareState(false));
  const emptyPaid = empty.legalActions.find(
    (a) => a.type === "end_turn" && a.source !== "game_rule",
  )!;
  expect(
    paidEmptyFortIceStrengthDisposition(empty, {
      ...emptyPaid,
      expiresAtStateVersion: emptyPaid.expiresAtStateVersion! - 1,
    }),
  ).toBeUndefined();
});

it.each(["hq-rezzed", "hq-unrezzed"] as const)(
  "buys a funded strength increase for %s when native views prove a material path change",
  (scenario) => {
    const state = prepareState(scenario);
    const input = inputFor(state);
    const decision = chooseCorpAction(input);
    const paid = input.legalActions.find(
      (a) => a.type === "end_turn" && a.source !== "game_rule",
    )!;
    expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
    expect(decision.actionId).toBe(paid.actionId);
    const ordinary = input.legalActions.find(
      (a) => a.type === "end_turn" && a.source === "game_rule",
    )!;
    expect(apply(state, ordinary).paidScoredFortIceStrength ?? []).toEqual([]);
    const after = apply(state, paid);
    expect(after.activeSide).toBe("runner");
    expect(after.corp.credits).toBe(state.corp.credits - 1);
    expect(after.paidScoredFortIceStrength).toMatchObject([
      { serverId: "hq", amount: 1 },
    ]);
    expect(hashState(apply(state, paid))).toBe(hashState(after));
  },
);

it.each([1, 2])(
  "projects the native paid fort exit after settling %i due credits",
  (due) => {
    const state = prepareState("hq-rezzed");
    state.corp.credits = 4;
    state.activeObligationDebtCount = due;
    const input = inputFor(state);
    const decision = chooseCorpAction(input);
    const action = input.legalActions.find((a) => a.actionId === decision.actionId)!;
    expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
    expect(action.type).toBe("end_turn");
    expect(action.source).not.toBe("game_rule");
    const after = apply(state, action);
    expect(after.corp.credits).toBe(3 - due);
    const debug = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
    const line = debug.consideredLines!.find((l) => l.lineId === debug.selectedLine.lineId);
    expect(line?.projectedEndState).toMatchObject({
      creditMinimum: after.corp.credits,
      creditMaximum: after.corp.credits,
    });
    expect(line?.stopReason).toBe("projected_turn_end");
    expect(debug.selectedLine.stopReason).toBe(line?.stopReason);
  },
);

it("does not end early with credits and an unrezzed layer in the targeted fort", () => {
  const state = prepareState(true);
  state.corp.clicks = 2;
  const input = inputFor(state);
  const decision = chooseCorpAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).not.toBe("end_turn");
});

it("declines the paid closure when it would leave the exact fortified ICE unfunded", () => {
  const state = prepareState("hq-unrezzed");
  RealEngineFixtureBuilder.forState(state).withCorpCredits(4);
  const input = inputFor(state);
  const decision = chooseCorpAction(input);
  const actual = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(actual.type).toBe("end_turn");
  expect(actual.source).toBe("game_rule");
  const after = apply(state, actual);
  expect(after.corp.credits).toBe(4);
  expect(after.paidScoredFortIceStrength ?? []).toEqual([]);
});
