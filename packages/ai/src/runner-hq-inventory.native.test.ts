import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "./ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "./plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "./runner-run-target-evaluation";
import { reconstructBeliefState } from "./belief-state";
import { RealEngineFixtureBuilder } from "./evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./runtime/ai-decision-input";

const runnerDeck: DeckDefinition = {
  id: "hq-knowledge-runner",
  name: "HQ knowledge Runner",
  side: "runner",
  identity: 587,
  cards: [
    { id: 50, quantity: 3 },
    { id: 284, quantity: 12 },
  ],
};
const corpDeck: DeckDefinition = {
  id: "hq-knowledge-corp",
  name: "HQ knowledge Corp",
  side: "corp",
  identity: 3,
  cards: [418, 442, 449, 450, 570, 596].map((id) => ({ id, quantity: 3 })),
};

function apply(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  match: (action: LegalAction) => boolean = () => true,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === type && match(candidate),
  );
  if (!action)
    throw new Error(
      "Missing " + side + " " + type + " at " + state.stateVersion,
    );
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}

function hqKnowledge(state: GameState) {
  return reconstructBeliefState(inputFor(state)).runnerOpponentModel!
    .hqHandMemory;
}

function moveTestCardToTop(state: GameState, definitionId: number) {
  const index = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (index < 0)
    throw new Error("Fixture is missing an R&D card " + definitionId);
  state.corp.rd.unshift(state.corp.rd.splice(index, 1)[0]!);
}

function fixture() {
  let state = createGameAfterSetup({
    seed: "coupled-hq-installations",
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(442)
    .withCorpCardInHq(449)
    .withRunnerResourceInstalled(50, {})
    .withRunnerCredits(12)
    .withCorpCredits(20);
  moveTestCardToTop(state, 596);
  moveTestCardToTop(state, 450);
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "end_turn");
  state = apply(
    state,
    "runner",
    "activated_card_ability",
    (action) => state.cardInstances[action.source]?.definitionId === 50,
  );
  state = apply(state, "runner", "resolve_choice", undefined, {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["done"],
  });
  expect(hqKnowledge(state)).toMatchObject({
    allCardsKnown: true,
    knownDefinitions: [442, 449, 450],
  });
  state = apply(state, "runner", "end_turn");
  state = apply(state, "corp", "mandatory_draw");
  state = apply(
    state,
    "corp",
    "install_card",
    (action) =>
      state.cardInstances[action.source]?.definitionId === 442 &&
      action.payload?.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    "install_card",
    (action) =>
      state.cardInstances[action.source]?.definitionId === 449 &&
      action.payload?.serverId === "archives",
  );
  state = apply(
    state,
    "corp",
    "play_operation",
    (action) => state.cardInstances[action.source]?.definitionId === 596,
  );
  return apply(state, "corp", "end_turn");
}

function basicRun(input: ReturnType<typeof inputFor>, serverId: "hq" | "rd") {
  const offers = input.legalActions.filter(
    (action) =>
      action.type === "start_run" &&
      action.source === "basic_action" &&
      action.payload?.serverId === serverId,
  );
  expect(offers).toHaveLength(1);
  expect(offers[0]).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return offers[0]!;
}

function startProbe(state: GameState, serverId: string): GameState {
  return apply(
    state,
    "runner",
    "start_run",
    (action) => action.source === "basic_action" && action.payload?.serverId === serverId,
  );
}

function finishProbe(state: GameState): GameState {
  for (let step = 0; state.run && step < 12; step += 1) {
    const options = getLegalActions(state, "runner");
    const action = options.find(
      ({ type }) =>
        type === "jack_out" ||
        type === "continue_run" ||
        type === "access_card" ||
        type === "decline_trash",
    );
    state = action
      ? apply(
          state,
          "runner",
          action.type,
          ({ actionId }) => actionId === action.actionId,
        )
      : apply(state, "corp", "decline_rez");
  }
  expect(state.run).toBeUndefined();
  return state;
}

describe("Runner HQ provenance through native Corp installations", () => {
  it.each([
    ["hq", "archives", 442],
    ["archives", "hq", 449],
  ] as const)(
    "reconciles opaque %s and %s installations in observed rez order",
    (first, second, firstDefinition) => {
      let state = fixture();
      expect(hqKnowledge(state)).toMatchObject({
        handCount: 1,
        allCardsKnown: false,
        ledger: { minimumUnknownCount: 0, unknownRestCount: 0 },
      });
      state = startProbe(state, first);
      state = apply(state, "corp", "rez_ice");
      expect(
        hqKnowledge(state).ledger.possibleDefinitions?.map(
          ({ definitionId }) => definitionId,
        ).sort((left, right) => left - right),
      ).toEqual([442, 449, 450].filter((id) => id !== firstDefinition));
      state = finishProbe(state);
      state = startProbe(state, second);
      state = apply(state, "corp", "rez_ice");
      expect(hqKnowledge(state)).toMatchObject({
        allCardsKnown: true,
        knownDefinitions: [450],
      });
    },
  );
});

afterEach(resetResidentPlanPortfolioMemory);

function decisionAfterKnownHq(
  definitionId: number,
  credits: number,
): GameState {
  let state = createGameAfterSetup({
    seed: "native-hq-trash-payoff",
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerResourceInstalled(50, {})
    .withRunnerCredits(credits + 2);
  moveTestCardToTop(state, definitionId);
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "end_turn");
  state = apply(
    state,
    "runner",
    "activated_card_ability",
    (action) => state.cardInstances[action.source]?.definitionId === 50,
  );
  return apply(state, "runner", "resolve_choice", undefined, {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: ["done"],
  });
}

it.each([
  { credits: 6, expectedChoice: "decline_trash", payoff: "known_low_value" },
  {
    credits: 12,
    expectedChoice: "trash_accessed_card",
    payoff: "trash_affordable",
  },
] as const)(
  "keeps the legal HQ entry and actual Dreff choice consistent at $credits credits",
  ({ credits, expectedChoice, payoff }) => {
    let state = decisionAfterKnownHq(570, credits);
    const input = inputFor(state);
    expect(hqKnowledge(state).knownDefinitions).toEqual([570]);
    const hq = basicRun(input, "hq");
    const route = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === hq.actionId,
    );
    expect(route?.accessPayoff).toBe(payoff);
    basicRun(input, "rd");
    const head = chooseAiAction(input);
    expect(head).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(input.legalActions.some((a) => a.actionId === head.actionId)).toBe(true);
    if (expectedChoice === "trash_accessed_card")
      expect(head.actionId).toBe(hq.actionId);
    else expect(head.actionId).not.toBe(hq.actionId);
    // Exercise the real access in both cases, including the legal opposing choice.
    state = startProbe(state, "hq");
    state = apply(state, "runner", "access_card");
    const window = inputFor(state);
    const trash = window.legalActions.find(
      ({ type }) => type === "trash_accessed_card",
    );
    const accessed = state.run!.accessedCardId!;
    expect(state.cardInstances[accessed]!.definitionId).toBe(570);
    expect(trash).toMatchObject({ source: "current-access", costs: [{ credits: 3 }] });
    expect(state.corp.hq).toContain(accessed);
    expect(window.playerView.run?.accessedCard?.definitionId).toBe(570);
    const selected = chooseAiAction(window);
    const action = window.legalActions.find(
      ({ actionId }) => actionId === selected.actionId,
    );
    expect(action?.type).toBe(expectedChoice);
    expect(
      selected.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    state = apply(
      state,
      "runner",
      expectedChoice,
      ({ actionId }) => actionId === selected.actionId,
    );
    if (expectedChoice === "trash_accessed_card") {
      expect(state.corp.archives).toContain(accessed);
      expect(state.corp.hq).not.toContain(accessed);
    } else {
      expect(state.corp.hq).toContain(accessed);
      expect(state.corp.archives).not.toContain(accessed);
    }
    expect(state.runner.credits).toBe(
      credits - (expectedChoice === "trash_accessed_card" ? 3 : 0),
    );
    expect(hqKnowledge(state).handCount).toBe(
      expectedChoice === "trash_accessed_card" ? 0 : 1,
    );
  },
);

it("retains a known agenda and actually steals it over a legal R&D route", () => {
  let state = decisionAfterKnownHq(418, 12);
  const input = inputFor(state);
  basicRun(input, "rd");
  const head = chooseAiAction(input);
  expect(head.actionId).toBe(basicRun(input, "hq").actionId);
  expect(head.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.pressure_central",
  );
  state = startProbe(state, "hq");
  state = apply(state, "runner", "access_card");
  const accessed = state.run!.accessedCardId!;
  expect(state.cardInstances[accessed]!.definitionId).toBe(418);
  const window = inputFor(state);
  const selected = chooseAiAction(window);
  state = apply(
    state,
    "runner",
    "steal_agenda",
    ({ actionId }) => actionId === selected.actionId,
  );
  expect(state.runner.scoreArea).toContain(accessed);
  expect(state.corp.hq).not.toContain(accessed);
  expect(hqKnowledge(state).handCount).toBe(0);
});

it("spends a second click on reachable HQ after a genuine new observation", () => {
  let state = createGameAfterSetup({
    seed: "native-informative-hq-followup",
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(449)
    .withCorpCardInHq(450)
    .withRezzedCorpIceOnServer("rd", 442)
    .withRunnerCredits(12);
  moveTestCardToTop(state, 596);
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "end_turn");
  const first = inputFor(state);
  const started = chooseAiAction(first);
  expect(started.actionId).toBe(basicRun(first, "hq").actionId);
  state = startProbe(state, "hq");
  state = apply(state, "runner", "access_card");
  const after = inputFor(state);
  expect(hqKnowledge(state)).toMatchObject({
    knownCount: 1,
    ledger: {
      minimumUnknownCount: 2,
      informativeAccessEvents: [expect.any(Number)],
    },
  });
  const followup = chooseAiAction(after);
  expect(followup.actionId).toBe(basicRun(after, "hq").actionId);
  expect(
    followup.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.pressure_central");
  const clicks = state.runner.clicks;
  state = apply(
    state,
    "runner",
    "start_run",
    ({ actionId }) => actionId === followup.actionId,
  );
  expect(state.run?.attackedServerId).toBe("hq");
  expect(state.runner.clicks).toBe(clicks - 1);
});

it("projects the current HQ bonus only to the Runner and consumes it in the native breach", () => {
  let state = createGameAfterSetup({
    seed: "native-quoted-hq-depth",
    runnerDeck,
    corpDeck,
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(449)
    .withCorpCardInHq(450);
  moveTestCardToTop(state, 596);
  state.purgeableRunnerVirusCounters = { corp: { vienna: 1 } };
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "end_turn");
  const input = inputFor(state);
  expect(input.playerView.own.runnerHqAccessBonus).toBe(1);
  expect(getPlayerView(state, "corp").own.runnerHqAccessBonus).toBeUndefined();
  const hq = basicRun(input, "hq");
  expect(
    evaluateRunnerRunTargets({ input }).find(
      (route) => route.actionId === hq.actionId,
    )?.hqAccess,
  ).toMatchObject({ quotedDepth: 2 });
  state = startProbe(state, "hq");
  expect(state.run?.breach?.queue).toHaveLength(2);
});
