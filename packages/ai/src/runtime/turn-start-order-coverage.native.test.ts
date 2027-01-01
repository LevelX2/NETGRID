import {
  createGameAfterSetup,
  type GameState,
  type Side,
} from "@netgrid/engine";
import type { CardInstanceId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { addRezzedCorpRootForTest } from "../../../engine/src/test-fixtures/index-test-helpers";
import {
  ONR_V1_9_9_CORP_DECK,
  ONR_V1_9_9_RUNNER_DECK,
  apply,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";

/** The Engine asks for an order as soon as two different sources are due. Every
 * source must therefore be known to the AI, or the match stops at that window. */
describe("turn-start ordering covers every due source", () => {
  const withCards = <
    Deck extends { cards: { id: number; quantity: number }[] },
  >(
    deck: Deck,
    ids: readonly number[],
  ) => ({
    ...deck,
    cards: [...deck.cards, ...ids.map((id) => ({ id, quantity: 1 }))],
  });

  function firstChosenDefinition(
    state: GameState,
    side: Side,
    deck: { id: string; cards: readonly { id: number; quantity: number }[] },
  ) {
    const choice = state.pendingChoice!;
    expect(choice.source).toBe(`${side}_start.order:${state.stateVersion}`);
    const decision = chooseAiAction(
      buildAiDecisionInput(state, side, {
        difficulty: "normal",
        ownDeckSnapshot: {
          deckSnapshotId: deck.id,
          side,
          cards: deck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      }),
    );
    const [selectedId] = decision.selectedChoices!
      .selectedOptionIds as string[];
    const selected = choice.options.find(({ id }) => id === selectedId);
    return state.cardInstances[String(selected?.value)]?.definitionId;
  }

  const endTurn = (state: GameState) =>
    apply(
      state,
      "runner",
      (action) => action.type === "end_turn" && action.source === "game_rule",
    );

  const FLOATING_RUNNER_BBS = 375;
  it.each([
    { card: 189, first: 189 }, // Bargain with Viacox: forced random action
    { card: 202, first: 202 }, // Lucidrine Drip Feed: action or core damage
    { card: 1041, first: FLOATING_RUNNER_BBS }, // Patience: own credit deposit
    { card: 1058, first: FLOATING_RUNNER_BBS }, // Aubrey: own credit deposit
    { card: 1066, first: 1066 }, // Lars Dali: loss before income
    { card: 1262, first: FLOATING_RUNNER_BBS }, // Chuck Lie: HQ inspection
    { card: 1265, first: FLOATING_RUNNER_BBS }, // Weasel: stack inspection
  ])("orders Runner source $card beside an income", ({ card, first }) => {
    const deck = withCards(ONR_V1_9_9_RUNNER_DECK, [FLOATING_RUNNER_BBS, card]);
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: `runner-start-order-${card}`,
        runnerDeck: deck,
        corpDeck: ONR_V1_9_9_CORP_DECK,
      }),
    );
    Object.assign(state.runner, {
      credits: 40,
      memoryLimit: 20,
      maxHandSize: 30,
      clicks: 2,
    });
    for (const id of [FLOATING_RUNNER_BBS, card]) {
      const source = moveRunnerCardToGrip(state, id);
      state = apply(
        state,
        "runner",
        (action) => action.type === "install_card" && action.source === source,
      );
    }
    expect(
      firstChosenDefinition(toRunnerTurn(endTurn(state)), "runner", deck),
    ).toBe(first);
  });

  const POLYMER = 423;
  const EMPOWERMENT = 411;
  const NEGOTIATING = 526;
  const SUBSIDIARY = 430;
  it.each([
    { cards: [POLYMER, EMPOWERMENT], first: POLYMER },
    { cards: [POLYMER, SUBSIDIARY], first: POLYMER },
    { cards: [SUBSIDIARY, EMPOWERMENT], first: SUBSIDIARY },
    { cards: [SUBSIDIARY, 547], first: 547 }, // Remote Facility: same class
    { cards: [POLYMER, 556], first: 556 }, // Spinn: same class, stable order
    // A drawn agenda can still be shown, so the draw comes first.
    { cards: [NEGOTIATING, EMPOWERMENT], first: EMPOWERMENT },
  ])("orders Corp sources $cards", ({ cards, first }) => {
    const deck = withCards(ONR_V1_9_9_CORP_DECK, cards);
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: `corp-start-order-${cards.join("-")}`,
        runnerDeck: ONR_V1_9_9_RUNNER_DECK,
        corpDeck: deck,
      }),
    );
    for (const [index, id] of cards.entries()) {
      if ([POLYMER, EMPOWERMENT, SUBSIDIARY].includes(id)) {
        const instanceId = `scored_${index}` as CardInstanceId;
        state.cardInstances[instanceId] = {
          instanceId,
          definitionId: id,
          owner: "corp",
          controller: "corp",
          zone: { side: "corp", zone: "scoreArea" },
          faceup: true,
          rezzed: true,
          advancementCounters: 0,
          strengthModifier: 0,
        };
        state.corp.scoreArea.push(instanceId);
        continue;
      }
      const source = addRezzedCorpRootForTest(state, id, `r${7 + index}`, "a");
      state.cardInstances[source]!.counters = { bit: 3 };
    }
    state.runner.clicks = 0;
    expect(firstChosenDefinition(endTurn(state), "corp", deck)).toBe(first);
  });
});
