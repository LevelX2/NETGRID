import { withDecisionDerivedCache } from "../../decision-derived-cache";
import {
  corpBasicCreditOffers,
  exactCorpBasicFunding,
  basicCorpPoolGain,
} from "../corp-basic-credit-facts";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  apply,
  assertReplay,
  offer,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { chooseCorpAction } from "../../ai-runtime-public-entrypoints";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { allocateCorpCentralDefenseFromAiFacts } from "../../corp/defense/corp-central-defense-facts-adapter";
import { buildAiDecisionInput } from "../ai-decision-input";
import { corpMissingConcreteDefenseDrawNeed } from "./corp-defensive-draw";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(runnerCredits = 0, credits = 3, debt = 0) {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      { id: 713, quantity: 1 },
      { id: 710, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 703, quantity: 1 }],
  };
  let state = createGameAfterSetup({
    seed: "conditional-central-defense-draw",
    runnerDeck,
    corpDeck,
  });
  const mandatory = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const opened = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: mandatory.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "conditional-defense-draw-start",
  });
  if (!opened.ok) throw Error(JSON.stringify(opened.error));
  state = opened.state;
  // Controlled current-rules board: a known conditional Runner strength source
  // and a still-unrezzed, fundable central ICE. Native views quote its rez.
  RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(713)
    .withRunnerProgramInstalled(710)
    .withRunnerCredits(runnerCredits)
    .withCorpIceOnServer("hq", 703)
    .withCorpIceOnServer("rd", 589)
    .withCorpHqSize(0)
    .withCorpCardInHq(588)
    .withCorpCredits(credits);
  if (debt)
    state.actionEconomy = {
      ...state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "conditional-defense-draw-corp",
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const draw = input.legalActions.find(
    (a) => a.type === "draw_card" && a.source === "basic_action",
  )!;
  expect(draw).toBeDefined();
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(allocation).toMatchObject({ status: "known", selectedServerId: "hq" });
  const ice = input.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
  expect(ice.effectiveRunQuote).toBeUndefined();
  expect(ice.effectivePostRezRunQuote).toMatchObject({ complete: true });
  return { state, input, draw, allocation, ice };
}

it("uses the complete native post-rez package before suppressing a defensive draw", () => {
  const { input, draw, allocation } = fixture();
  expect(
    corpMissingConcreteDefenseDrawNeed(input, draw, undefined, allocation, {
      knowledge: "known",
      disposition: "effect_missing",
    }),
  ).toBeUndefined();
});

it.each(["missing", "stale"] as const)(
  "keeps unbound post-rez protection unknown: %s",
  (change) => {
    const { input, draw, allocation, ice } = fixture();
    if (change === "missing") delete ice.effectivePostRezRunQuote;
    else ice.effectivePostRezRunQuote!.expiresAtStateVersion--;
    expect(
      corpMissingConcreteDefenseDrawNeed(input, draw, undefined, allocation, {
        knowledge: "known",
        disposition: "effect_missing",
      }),
    ).toMatchObject({ serverId: "hq" });
  },
);

it("keeps drawing useful when the Runner can pay the quoted post-rez break", () => {
  const { input, draw, allocation } = fixture(20);
  expect(
    corpMissingConcreteDefenseDrawNeed(input, draw, undefined, allocation, {
      knowledge: "known",
      disposition: "effect_missing",
    }),
  ).toMatchObject({ serverId: "hq" });
});

it.each([
  [1, 0, 4],
  [1, 1, 3],
  [2, 1, 4],
  [2, 2, 3],
])(
  "uses only available basic gains before dropping the draw at %i credits and %i debt",
  (credits, debt, pool) => {
    const { state, input, draw, allocation, ice } = fixture(0, credits, debt);
    expect(ice.effectiveRezCostQuote).toMatchObject({
      complete: true,
      finalCredits: 4,
    });
    let funded = structuredClone(state);
    for (let click = 0; click < state.corp.clicks; click++)
      funded = apply(
        funded,
        offer(funded, "corp", (a) => a.type === "gain_credit"),
      );
    expect(funded.corp.credits).toBe(pool);
    assertReplay(state, funded);
    const need = corpMissingConcreteDefenseDrawNeed(
      input,
      draw,
      undefined,
      allocation,
      {
        knowledge: "known",
        disposition: "effect_missing",
      },
    );
    expect(need?.serverId).toBe(pool < 4 ? "hq" : undefined);
    const decision = chooseCorpAction(input);
    const { action } = expectCurrentPlanBinding(input, decision, {
      root: expect.any(String),
    });
    assertReplay(
      state,
      apply(structuredClone(state), action, decision.selectedChoices),
    );
  },
);

it("shares the current basic funding facts only within one decision and one input", () => {
  const { input } = fixture(0, 1, 1);
  const action = input.legalActions.find((a) => a.type === "gain_credit")!;
  const prior = exactCorpBasicFunding(input);
  const projected = structuredClone(input);
  projected.legalActions = [
    {
      ...action,
      actionId: "stale",
      expiresAtStateVersion: action.expiresAtStateVersion - 1,
    },
    { ...action, actionId: "paid", costs: [{ clicks: 1, credits: 1 }] },
    {
      ...action,
      actionId: "slow",
      costs: [{ clicks: 2 }],
      payload: { ...action.payload, gainCreditsAmount: 3 },
    },
    action,
  ];
  withDecisionDerivedCache(() => {
    const current = exactCorpBasicFunding(input);
    expect(current).not.toBe(prior);
    expect(current).toEqual([{ gain: 1, clicks: 1 }]);
    expect(exactCorpBasicFunding(input)).toBe(current);
    expect(
      corpBasicCreditOffers(projected).map((x) => x.action.actionId),
    ).toEqual(["paid", "slow", action.actionId]);
    const offers = exactCorpBasicFunding(projected);
    expect(offers).toEqual([
      { gain: 3, clicks: 2 },
      { gain: 1, clicks: 1 },
    ]);
    expect(basicCorpPoolGain(offers[0]!, 5, 1)).toBe(5);
    expect(basicCorpPoolGain(offers[0]!, 1, 0)).toBe(0);
    expect(basicCorpPoolGain(offers[1]!, 3, 1)).toBe(2);
    expect(basicCorpPoolGain(offers[1]!, 3, 0)).toBe(3);
  });
});
