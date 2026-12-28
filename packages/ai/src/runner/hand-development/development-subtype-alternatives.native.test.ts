import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup } from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS } from "@netgrid/shared";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput, chooseAiAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "keeps other selectable subtypes beside a bound wall install (reverse %s)",
  (reverse) => {
    const runnerDeck = {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [233, 266, 150, 257, 274, 228, 235, 356, 357, 595].map((id) => ({
        id,
        quantity: id === 595 ? 9 : 1,
      })),
    };
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "runner-rig",
        runnerDeck,
        corpDeck: {
          ...ORIGINALSET_DEFAULT_DECKS.corp,
          cards: [
            ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
              (c) => ![491, 478, 435].includes(c.id),
            ),
            ...[491, 478, 435].map((id) => ({ id, quantity: 1 })),
          ],
        },
      }),
    );
    const builder = RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerClicks(3)
      .withRunnerCredits(15)
      .withRezzedCorpIceOnServer("hq", 491);
    for (const id of [233, 266, 150, 257, 356])
      builder.withRunnerCardInGrip(id);
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: {
        side: "runner",
        deckSnapshotId: "runner-coverage",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    if (reverse) input.legalActions = [...input.legalActions].reverse();
    const offers = input.legalActions.filter(
      (a) => a.type === "install_card" && a.payload?.selectedSubtype,
    );
    expect(offers).toHaveLength(3);
    const heads =
      chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!
        .heads;
    for (const offer of offers) {
      expect(
        heads
          .filter((h) => h.actionId === offer.actionId)
          .map((h) => h.moduleId),
      ).toEqual([
        offer.payload?.selectedSubtype === "wall"
          ? "runner.rig_and_coverage"
          : "runner.develop_board_and_hand",
      ]);
    }
  },
);
