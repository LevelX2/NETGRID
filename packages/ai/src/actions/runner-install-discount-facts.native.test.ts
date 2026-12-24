import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { currentRunnerInstallDiscountQuote } from "./runner-install-discount-facts";

const offerFor = (state: GameState, id: string) =>
  getLegalActions(state, "runner").find(
    (action) => action.type === "install_card" && action.source === id,
  )!;

it.each([
  ["Roundhouse Deck", 1051, 1054, 356, 7, 5],
  ["Hardwired Cybernetics", 1268, 346, 356, 1, 0],
  ["Adaptekt chip", 1214, 356, 346, 5, 2],
] as const)(
  "accepts the native %s receiver and rejects a different owned Hardware subtype",
  (
    _label,
    sourceDefinition,
    eligibleDefinition,
    excludedDefinition,
    full,
    discounted,
  ) => {
    const runnerDeck = {
      ...DEMO_DECKS.demo_runner_001,
      id: `discount-entitlement-${sourceDefinition}`,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter(
          ({ id }) =>
            ![
              sourceDefinition,
              eligibleDefinition,
              excludedDefinition,
            ].includes(
              id as
                | typeof sourceDefinition
                | typeof eligibleDefinition
                | typeof excludedDefinition,
            ),
        ),
        ...[sourceDefinition, eligibleDefinition, excludedDefinition].map(
          (id) => ({ id, quantity: 1 }),
        ),
      ],
    };
    let state = createGameAfterSetup({
      seed: runnerDeck.id,
      runnerDeck,
      corpDeck: DEMO_DECKS.demo_corp_001,
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerCredits(20);
    const source = moveRunnerCardCopyToGrip(state, sourceDefinition);
    const eligible = moveRunnerCardCopyToGrip(state, eligibleDefinition);
    const excluded = moveRunnerCardCopyToGrip(state, excludedDefinition);
    const before = hashState(state);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    });
    const install = input.legalActions.find(
      (action) => action.type === "install_card" && action.source === source,
    )!;
    const quote = currentRunnerInstallDiscountQuote(input, install);
    expect(quote?.complete).toBe(true);
    if (!quote?.complete) throw Error("missing native receiver quote");
    expect(quote.options).toContainEqual(
      expect.objectContaining({
        receivers: [
          {
            cardId: eligible,
            baseCredits: full,
            credits: discounted,
            clicks: 1,
          },
        ],
        savedCredits: full - discounted,
      }),
    );
    expect(
      quote.options.some((option) =>
        option.receivers.some((r) => r.cardId === excluded),
      ),
    ).toBe(false);

    const forged = structuredClone(install);
    if (!forged.runnerInstallDiscountQuote?.complete)
      throw Error("missing original quote");
    const forgedReceiver = forged.runnerInstallDiscountQuote.options
      .flatMap(option => option.receivers)
      .find(receiver => receiver.cardId === eligible);
    expect(forgedReceiver).toBeDefined();
    forgedReceiver!.cardId = excluded;
    expect(() => currentRunnerInstallDiscountQuote(input, forged)).toThrow(
      "engine_quote_contract_failed",
    );
    // The test observes the real paid preparation independently of AI selection.
    const prepared = apply(
      state,
      "runner",
      (a) => a.actionId === install.actionId,
    );
    const selected = offerFor(prepared, eligible);
    expect(
      selected.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    ).toBe(discounted);
    const finished = apply(
      prepared,
      "runner",
      (a) => a.actionId === selected.actionId,
    );
    expect(prepared.runner.credits - finished.runner.credits).toBe(discounted);
    expect(selected.source).toBe(eligible);
    expect(finished.cardInstances[eligible]?.zone).toMatchObject({ side: "runner", zone: "rig" });
    expect(finished.runner.grip).not.toContain(eligible);
    expect(finished.runner.grip).toContain(excluded);
    expect(hashState(state)).toBe(before);
    const replay = replayEvents(
      state,
      finished.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(finished));
  },
);
