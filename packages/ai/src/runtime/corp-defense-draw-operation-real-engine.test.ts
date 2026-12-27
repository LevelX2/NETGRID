import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { beforeEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { exactCurrentCorpDrawAdmissionProjection } from "./corp-draw-action-facts";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import {
  corpMissingConcreteDefenseDrawNeed,
  corpOptionalDrawCapacity,
} from "./corp-economy/corp-defensive-draw";
import {
  knownCorpRdDefinitionCounts,
} from "../corp/defense/corp-central-defense-facts-adapter";
import type { CorpCentralDefenseAllocation } from "../corp/defense/corp-central-defense-allocation";

const DAY = 500;
const ANNUAL = 494;
const decks = Object.fromEntries(
  (["corp", "runner"] as const).map((side) => {
    const id =
      side === "corp"
        ? "standard_corp_universal_fast_advance"
        : "standard_runner_krashkurs_clown_kreditmaschine_2026_07_11";
    const entry = catalog.decks.find((d) => d.standardDeckId === id)!;
    return [
      side,
      {
        id,
        name: entry.name,
        side,
        identity: entry.identityCardId,
        cards: entry.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
      },
    ];
  }),
);
beforeEach(() => resetResidentPlanPortfolioMemory());
function fixture(drawCard = DAY, extraCard = false, corpDeck = decks.corp!) {
  let state = createGameAfterSetup({
    seed: "defense-draw-operation",
    corpDeck,
    runnerDeck: decks.runner!,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!
      .actionId,
  );
  const f = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(15)
    .withCorpCardInHq(drawCard)
    .withCorpCardInHq(559)
    .withCorpCardInHq(524)
    .withRezzedCorpIceOnServer("hq", 96)
    .withRezzedCorpIceOnServer("rd", 449)
    .withRunnerCredits(3)
    .withRunnerProgramInstalled(251);
  if (extraCard) f.withCorpCardInHq(509);
  state.turnSerial = 6;
  beginCorpDevelopmentTurn(state);
  return state;
}
function input(state: GameState, corpDeck = decks.corp!) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function operationFor(state: GameState, actions: ReturnType<typeof getLegalActions>, definitionId: number) {
  return actions.find((action) => action.type === "play_operation" && state.cardInstances[action.source]?.definitionId === definitionId)!;
}
function apply(
  state: GameState,
  actionId: string,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function installedScoreWindow(counters: number) {
  const deck = {
    ...decks.corp!,
    cards: [...decks.corp!.cards, { id: 1241, quantity: 1 }],
  };
  const state = fixture(DAY, false, deck);
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r1", 1241, counters);
  for (const definitionId of [408, 406]) {
    const index = state.corp.rd.findIndex(
      (id) => state.cardInstances[id]?.definitionId === definitionId,
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const [id] = state.corp.rd.splice(index, 1);
    state.runner.scoreArea.push(id!);
    Object.assign(state.cardInstances[id!]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  return { state, deck };
}

it("preserves the last clicks of an installed score window through scoring", () => {
  const position = installedScoreWindow(0);
  let state = position.state;
  const initial = input(state, position.deck);
  expect(initial.playerView.opponent.agendaPoints).toBe(5);
  const draw = operationFor(state, initial.legalActions, DAY);
  expect(apply(state, draw.actionId).corp.clicks).toBe(2);
  const agenda = initial.legalActions.find(
    (a) => a.type === "advance_card",
  )!.source;
  for (const type of [
    "advance_card",
    "advance_card",
    "advance_card",
    "score_agenda",
  ]) {
    const current = input(state, position.deck);
    const decision = chooseCorpAction(current);
    expect(decision.fallbackUsed).toBe(false);
    expect(current.legalActions.find((a) => a.actionId === decision.actionId))
      .toMatchObject({ type, source: agenda });
    expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId)
      .toBe("corp.score_agenda");
    state = apply(state, decision.actionId!, decision.selectedChoices);
  }
  expect(state.corp.scoreArea).toContain(agenda);
  expect(state.corp.clicks).toBe(0);
});

it("allows a defense search with one spare click in an installed score window", () => {
  const { state, deck } = installedScoreWindow(1);
  const current = input(state, deck);
  const decision = chooseCorpAction(current);
  expect(decision.actionId).toBe(
    operationFor(state, current.legalActions, DAY).actionId,
  );
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId)
    .toBe("corp.defend_servers");
  let after = apply(state, decision.actionId!, decision.selectedChoices);
  expect(after.corp.clicks).toBe(2);
  for (const type of ["advance_card", "advance_card", "score_agenda"]) {
    const action = getLegalActions(after, "corp").find((a) => a.type === type)!;
    after = apply(after, action.actionId);
  }
  expect(after.corp.scoreArea).toHaveLength(1);
});

it.each([false, true])(
  "uses draw-and-credit under the exact defense owner with extra HQ card %s",
  (extra) => {
    const state = fixture(DAY, extra),
      i = input(state),
      decision = chooseCorpAction(i);
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("play_operation");
    expect(state.cardInstances[action.source]?.definitionId).toBe(DAY);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
    });
    expect(decision.fallbackUsed).toBe(false);
    const after = apply(state, action.actionId, decision.selectedChoices);
    expect(after.corp.hq).toHaveLength(state.corp.hq.length + 1);
    expect(after.corp.credits).toBe(state.corp.credits + 1);
    expect(after.corp.clicks).toBe(state.corp.clicks - 1);
  },
);
it("prefers an admitted three-card operation for the same defense search", () => {
  const state = fixture(ANNUAL),
    i = input(state),
    decision = chooseCorpAction(i);
  expect(decision.actionId).toBe(operationFor(state, i.legalActions, ANNUAL).actionId);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(
    apply(state, decision.actionId!, decision.selectedChoices).corp.hq,
  ).toHaveLength(5);
});
it.each([DAY, ANNUAL])(
  "uses the net HQ change for a bounded full-hand defense search: %s",
  (drawCard) => {
    const state = fixture(drawCard, true);
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(
      504,
    );
    const i = input(state),
      decision = chooseCorpAction(i);
    expect(i.playerView.own.gripOrHq).toHaveLength(5);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    if (drawCard === DAY) {
      expect(decision.actionId).toBe(operationFor(state, i.legalActions, DAY).actionId);
      expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
      });
      const after = apply(state, decision.actionId!, decision.selectedChoices);
      expect(after.corp.hq).toHaveLength(6);
      expect(after.corp.credits).toBe(state.corp.credits + 1);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
    } else {
      expect(decision.actionId).toBe(currentOffer(i, "draw_card").actionId);
      const after = apply(state, decision.actionId!, decision.selectedChoices);
      expect(after.corp.hq).toHaveLength(state.corp.hq.length + 1);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.corp.credits).toBe(state.corp.credits);
    }
  },
);
it("admits a net-one draw operation for the full-hand score-protection parent", () => {
  const makeDeck = (side: "corp" | "runner", id: string) => {
    const entry = catalog.decks.find((d) => d.standardDeckId === id)!;
    return {
      id,
      name: entry.name,
      side,
      identity: entry.identityCardId,
      cards: entry.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
    };
  };
  const corpDeck = makeDeck("corp", "standard_corp_mph465dv");
  const runnerDeck = makeDeck("runner", "standard_runner_purge_window");
  let state = createGameAfterSetup({
    seed: "full-hand-score-defense-draw",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!
      .actionId,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(3)
    .withCorpCardInHq(412)
    .withCorpCardInHq(DAY)
    .withCorpCardInHq(538)
    .withCorpCardInHq(405)
    .withCorpCardInHq(565)
    .withCorpIceOnServer("hq", 441)
    .withRezzedCorpIceOnServer("rd", 450)
    .withRunnerCredits(3)
    .withRunnerProgramInstalled(141);
  state.turnSerial = 4;
  beginCorpDevelopmentTurn(state);
  const i = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const decision = chooseCorpAction(i);
  expect(decision.actionId).toBe(operationFor(state, i.legalActions, DAY).actionId);
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(
    plan?.portfolio.find(
      (instance) => instance.instanceId === plan?.selectedStep?.parentInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  expect(plan?.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
  });
  const after = apply(state, decision.actionId!, decision.selectedChoices);
  expect(after.corp.hq).toHaveLength(6);
  expect(after.corp.credits).toBe(4);
});
it("preserves the signed HQ change of an Engine-quoted redraw", () => {
  const corpDeck = {
    ...decks.corp!,
    cards: [...decks.corp!.cards, { id: 400, quantity: 1 }],
  };
  let state = fixture(516, true, corpDeck);
  RealEngineFixtureBuilder.forState(state)
    .withCorpCardInHq(408)
    .withCorpCardInHq(406)
    .withCorpRemoteRoot("r1", 400, 5);
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "score_agenda")!
      .actionId,
  );
  const i = input(state, corpDeck);
  const redraw = i.legalActions.find(
    (action) => action.payload?.agendaAbility === "hq_archives_shuffle_draw",
  )!;
  expect(i.playerView.own.gripOrHq).toHaveLength(6);
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [redraw],
    observerSide: "corp",
    stateVersion: state.stateVersion,
  });
  expect(exactCurrentCorpDrawAdmissionProjection(i, candidate!)).toMatchObject({
    cardsDrawn: 5,
    netHandDelta: -1,
    netDeckConsumption: -1,
    hqCardsRecycledBeforeDrawCount: 6,
    clickCost: 1,
  });
  // A sound zone projection still needs the exact current legal action
  // and a matching price. Neither a stale nor a differently quoted draw fits.
  expect(
    exactCurrentCorpDrawAdmissionProjection(i, {
      ...candidate!,
      costProfile: { ...candidate!.costProfile, clickCost: 2 },
    }),
  ).toBeUndefined();
  expect(
    exactCurrentCorpDrawAdmissionProjection(
      {
        ...i,
        playerView: { ...i.playerView, stateVersion: state.stateVersion + 1 },
      },
      candidate!,
    ),
  ).toBeUndefined();
  const after = apply(state, redraw.actionId);
  expect(after.corp.hq).toHaveLength(5);
  expect(after.corp.rd).toHaveLength(state.corp.rd.length + 1);
  expect(after.corp.clicks).toBe(state.corp.clicks - 1);
});

it("retains the basic draw when a three-card operation would overflow HQ", () => {
  const state = fixture(ANNUAL, true),
    i = input(state);
  const operation = operationFor(state, i.legalActions, ANNUAL);
  expect(corpOptionalDrawCapacity(i, operation).eligible).toBe(false);
  expect(chooseCorpAction(i).actionId).toBe(currentOffer(i, "draw_card").actionId);
});
it("keeps a terminal score ahead of the admitted defense draw", () => {
  const state = fixture();
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r1",
    6,
    3,
  );
  for (const definitionId of [
    408,
    406,
  ]) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definitionId,
    )!;
    state.corp.rd = state.corp.rd.filter((cardId) => cardId !== id);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  const i = input(state),
    decision = chooseCorpAction(i);
  expect(i.playerView.own.agendaPoints).toBe(5);
  expect(
    i.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("score_agenda");
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.score_agenda");
  expect(
    apply(state, decision.actionId!, decision.selectedChoices).stateVersion,
  ).toBe(state.stateVersion + 1);
});
it("does not consume the mandatory-draw reserve through the multi-draw operation", () => {
  const state = fixture();
  const removed = state.corp.rd.splice(2);
  for (const id of removed) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  const i = input(state),
    decision = chooseCorpAction(i);
  expect(decision.actionId).not.toBe(operationFor(state, i.legalActions, DAY).actionId);
  expect(decision.decisionDebug?.planFirstDecision?.dispositions).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: operationFor(state, i.legalActions, DAY).actionId,
        disposition: "explicitly_nonproductive",
      }),
    ]),
  );
  const after = apply(state, decision.actionId!, decision.selectedChoices);
  expect(after.corp.rd.length).toBeGreaterThanOrEqual(
    i.playerView.corpMandatoryGrossDrawCount!,
  );
});

it.each([true, false])(
  "preserves the mandatory draw when the remaining ICE cannot protect HQ (covered: %s)",
  (covered) => {
    const deck = (id: string, side: "corp" | "runner") => {
      const row = catalog.decks.find(
        (entry) => entry.standardDeckId === id && entry.side === side,
      )!;
      return {
        id,
        name: row.name,
        side,
        identity: row.identityCardId,
        cards: row.cards.map(({ cardId, quantity }) => ({ id: cardId, quantity })),
      };
    };
    const corp = deck("standard_corp_lucidrine_lockdown", "corp");
    const runner = deck("standard_runner_rent_i_con_shellspiel_2026_07_17", "runner");
    let state = createGameAfterSetup({
      seed: "late-hq-defense-search",
      corpDeck: corp,
      runnerDeck: runner,
    });
    state = apply(
      state,
      getLegalActions(state, "corp").find((action) => action.type === "mandatory_draw")!.actionId,
    );
    const fixture = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCredits(5)
      .withRunnerCredits(10)
      .withCorpCardInHq(408)
      .withCorpCardInHq(62);
    if (covered) fixture.withRunnerProgramInstalled(35);
    const remainder = [473, 559].map((definitionId) =>
      state.corp.rd.find((id) => state.cardInstances[id]!.definitionId === definitionId)!,
    );
    for (const id of state.corp.rd.filter((id) => !remainder.includes(id))) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    state.corp.rd = remainder;
    const decisionInput = input(state, corp);
    expect(
      [...knownCorpRdDefinitionCounts(decisionInput)!].filter(([, count]) => count > 0),
    ).toEqual(expect.arrayContaining([[473, 1], [559, 1]]));
    const hq = {
      threat: "terminal",
      installedIceCount: 0,
      expectedAgendaLoss: { numerator: 1, denominator: 1 },
      expectedTrashableLoss: { numerator: 0, denominator: 1 },
      accessibleCardCount: 1,
      isMultiaccess: false,
      recentRunOrAccessEvents: 1,
      recentSuccessfulAccessRunnerTurns: 1,
      serverBoundEffectIds: [],
    } as const;
    const allocation: CorpCentralDefenseAllocation = {
      status: "known",
      selectedServerId: "hq",
      evidence: { hq, rd: { ...hq, threat: "none" } },
      canonicalNearTieCandidateServerIds: [],
      hqHold: { status: "ineligible" },
    };
    const draw = decisionInput.legalActions.find((action) => action.type === "draw_card")!;
    const need = corpMissingConcreteDefenseDrawNeed(
      decisionInput,
      draw,
      undefined,
      allocation,
      { knowledge: "known", disposition: "effect_missing" },
    );
    if (covered) {
      expect(need).toBeUndefined();
    } else {
      expect(need).toMatchObject({ serverId: "hq", urgent: true });
    }
  },
);
