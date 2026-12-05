import { expect } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "../../../packages/engine/src/index";
import {
  breakCurrentSubroutine,
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { apply, offer } from "../repair-reactive-group/fixture";

export function postPassDerezFixture(
  sourceDefinitionId: number,
  hostedBreaker = false,
) {
  const runnerCards = [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![sourceDefinitionId, 631, 35].includes(c.id),
    ),
    { id: sourceDefinitionId, quantity: 1 },
    { id: 631, quantity: 1 },
    { id: 35, quantity: 1 },
  ];
  const snapshot = {
    deckSnapshotId: `derez-${sourceDefinitionId}`,
    side: "runner" as const,
    cards: runnerCards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `post-pass-quote-${sourceDefinitionId}`,
      runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards: runnerCards },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter(
            (c) => ![79, 446].includes(c.id),
          ),
          { id: 79, quantity: 1 },
          { id: 446, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 80;
  state.corp.credits = 80;
  state.runner.clicks = 12;
  const inner = putCorpIceOnServer(state, "hq", 79);
  Object.assign(state.cardInstances[inner]!, { rezzed: true, faceup: true });
  const outer = putCorpIceOnServer(state, "hq", 446);
  let source = "",
    breaker = "",
    preparationState = structuredClone(state);
  for (const definition of [631, 35, sourceDefinitionId]) {
    const id = moveRunnerCardToGrip(state, definition);
    if (definition === sourceDefinitionId) {
      source = id;
      preparationState = structuredClone(state);
    }
    if (definition === 631) breaker = id;
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === id,
      ),
    );
  }
  if (hostedBreaker) state.cardInstances[breaker]!.hostedOn = source;
  const bookmark = structuredClone(state),
    hash = hashState(state);
  const installQuote = getLegalActions(bookmark, "runner");
  expect(hashState(state)).toBe(hash);
  state = encounterIce(state, "hq", 446);
  state = breakCurrentSubroutine(state, 631, 0);
  state = breakCurrentSubroutine(state, 35, 1);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "continue_run"),
  );
  const action = offer(
    state,
    "runner",
    (a) => a.type === "trigger_ability" && a.source === source,
  );
  return {
    state,
    source,
    inner,
    outer,
    breaker,
    bookmark,
    installQuote,
    action,
    snapshot,
    preparationState,
  };
}
