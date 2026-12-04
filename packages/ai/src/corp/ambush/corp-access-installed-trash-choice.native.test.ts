import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import {
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "access-trash-coverage-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 710, quantity: 2 },
    { id: 711, quantity: 1 },
    { id: 712, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "access-trash-coverage-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 444, quantity: 1 },
    { id: 464, quantity: 1 },
    { id: 535, quantity: 1 },
  ],
};

function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.code);
  return result.state;
}

function fixture(
  options: { ice?: number; backup?: boolean; credits?: number } = {},
) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "access-trash-visible-coverage",
      runnerDeck,
      corpDeck,
    }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  const programs = options.backup ? [710, 710, 712] : [710, 711, 712];
  const installed: Array<{ definitionId: number; instanceId: string }> = [];
  for (const definitionId of programs) {
    const instanceId = moveRunnerCardCopyToGrip(state, definitionId);
    const action = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === instanceId,
    );
    if (!action) throw new Error("Native program installation missing");
    state = apply(state, action);
    installed.push({ definitionId, instanceId });
  }
  state.runner.credits = options.credits ?? 10;
  const ice = putCorpIceOnServer(state, "hq", options.ice ?? 444);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const trap = putCorpRootInRemote(state, 535);
  state.cardInstances[trap]!.rezzed = true;
  state.cardInstances[trap]!.faceup = true;
  state.cardInstances[trap]!.advancementCounters = 1;
  const before = structuredClone(state);
  const run = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  if (!run) throw new Error("Native trap run missing");
  state = apply(state, run);
  for (let step = 0; step < 8 && !state.pendingChoice; step++) {
    const runner = getLegalActions(state, "runner");
    const access =
      runner.find((a) => a.type === "access_card") ??
      runner.find((a) => a.type === "continue_run");
    const pass = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez" && a.payload?.runRootRezPass === true,
    );
    const action = access ?? pass;
    if (!action) throw new Error("Native access continuation missing");
    state = apply(state, action);
  }
  expect(state.pendingChoice?.source).toBe(
    "card_implementation.runner_installed_multi_trash",
  );
  const input = buildAiDecisionInput(state, "corp", {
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
  return { before, state, input, installed };
}

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { ice: 444, expected: 710, description: "Wall" },
  { ice: 464, expected: 711, description: "Code Gate" },
])(
  "trashes the sole affordable $description answer before a more expensive unrelated breaker",
  ({ ice, expected }) => {
    const f = fixture({ ice });
    const beforeHash = hashState(f.state);
    const decision = chooseAiAction(f.input);
    const target = f.installed.find((c) => c.definitionId === expected)!;
    expect(decision.selectedChoices).toEqual({
      choiceId: f.state.pendingChoice!.choiceId,
      selectedOptionIds: [`target_${target.instanceId}`],
    });
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(hashState(f.state)).toBe(beforeHash);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: f.state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    const action = f.input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const after = apply(f.state, action, decision.selectedChoices);
    expect(after.runner.heap).toContain(target.instanceId);
    const replay = replayEvents(
      f.before,
      after.eventLog.slice(f.before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(after));
  },
);

it.each([
  { backup: true, description: "another active copy preserves coverage" },
  { credits: 0, description: "the visible path is already unaffordable" },
])("retains ordinary target valuation when $description", (options) => {
  const f = fixture(options);
  const decision = chooseAiAction(f.input);
  const target = f.installed.find((c) => c.definitionId === 712)!;
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([
    `target_${target.instanceId}`,
  ]);
});
