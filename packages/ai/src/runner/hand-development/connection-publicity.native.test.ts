import {
  applyAction,
  createGameAfterSetup,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it, afterEach } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseRunnerAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);
const cards = [
  { id: 175, quantity: 6 },
  { id: 166, quantity: 1 },
  { id: 383, quantity: 22 },
  { id: 307, quantity: 16 },
];

function fixture(
  clicks: number,
  credits: number,
  second: boolean,
  blocked: boolean,
  handSize = 6,
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      matchId: "connection-publicity",
      seed: "connection-publicity",
      runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: 406, quantity: 10 },
          { id: 12, quantity: 1 },
          { id: 450, quantity: 34 },
        ],
      },
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerClicks(clicks)
    .withRunnerCredits(credits)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withRezzedCorpIceOnServer("hq", 12);
  if (blocked) builder.withRezzedCorpIceOnServer("rd", 450);
  for (const definition of [175, 383, second ? 383 : 307, 307, 307, 175].slice(
    0,
    handSize,
  )) {
    const index = state.runner.stack.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    if (index < 0) throw new Error("Missing stack copy of " + definition);
    const id = state.runner.stack.splice(index, 1)[0]!;
    state.runner.grip.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

function runnerInput(state: ReturnType<typeof fixture>) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "connection-publicity",
      side: "runner",
      cards: cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}

function pick(state: ReturnType<typeof fixture>) {
  const input = runnerInput(state);
  const decision = chooseRunnerAction(input);
  expect(decision.fallbackUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  return { decision, action };
}

it("uses two distinct free Connections for the current funded point behind blocked centrals", () => {
  const initial = fixture(3, 10, true, true);
  let state = initial;
  const installed = new Set<string>();
  for (const type of [
    "install_card",
    "install_card",
    "play_event",
    "resolve_choice",
  ]) {
    const { decision, action } = pick(state);
    expect(action.type).toBe(type);
    if (type === "install_card") installed.add(String(action.source));
    if (type === "resolve_choice") {
      expect(installed.size).toBe(2);
      const selected = decision.selectedChoices?.selectedOptionIds as string[] | undefined;
      const targets = selected?.map(
        (id) => state.pendingChoice!.options.find((option) => option.id === id)?.value,
      );
      expect(targets?.sort()).toEqual([...installed].sort());
    }
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(state.corp.badPublicity).toBe(1);
  expect(state.runner.credits).toBe(6);
  expect(state.runner.grip).toHaveLength(3);
  expect(state.runner.rig.resources).toHaveLength(0);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashGameState(replay.state)).toBe(hashGameState(state));
});

it("classifies the optional damage trigger even without a funded event", () => {
  const state = fixture(3, 3, true, true);
  const input = runnerInput(state);
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source &&
      state.cardInstances[a.source]?.definitionId === 383,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: install.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const { action, decision } = pick(result.state);
  expect(action.type).not.toBe("trigger_ability");
  expect(action.type).not.toBe("install_card");
  expect(
    decision.decisionDebug?.planFirstDecision?.dispositions,
  ).toContainEqual(
    expect.objectContaining({
      evidenceCode: "runner_self_damage_economy_requires_bound_parent_funding",
    }),
  );
});

it("keeps the minimum hand buffer when the exchange would leave just two cards", () => {
  expect(pick(fixture(3, 10, true, true, 5)).action.type).not.toBe(
    "install_card",
  );
});

it.each([
  [2, 10, true, true],
  [3, 3, true, true],
  [3, 10, false, true],
  [3, 10, true, false],
] as const)(
  "does not start an unbound installation with %i clicks and %i credits (%s/%s)",
  (clicks, credits, second, blocked) => {
    expect(
      pick(fixture(clicks, credits, second, blocked)).action.type,
    ).not.toBe("install_card");
  },
);
