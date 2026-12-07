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

function fixture(runnerCredits = 0) {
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
    .withCorpCredits(3);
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
  return { input, draw, allocation, ice };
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
