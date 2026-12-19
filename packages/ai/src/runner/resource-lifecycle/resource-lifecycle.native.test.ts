import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput, chooseAiAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: 48, quantity: 1 },
    { id: 380, quantity: 1 },
    { id: 595, quantity: 10 },
  ],
};
const corpDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.corp,
  cards: [
    ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
      (c) => ![419, 425, 491, 522, 658].includes(c.id),
    ),
    { id: 419, quantity: 1 },
    { id: 425, quantity: 1 },
    { id: 491, quantity: 4 },
    { id: 522, quantity: 1 },
    { id: 658, quantity: 1 },
  ],
};
const snapshot = {
  side: "runner" as const,
  deckSnapshotId: "resource-lifecycle-native-regressions",
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};

afterEach(resetResidentPlanPortfolioMemory);

function take(
  state: GameState,
  action: LegalAction | undefined,
  choices?: Record<string, unknown>,
) {
  if (!action) throw Error("Missing native action at " + state.timingPoint);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function fixture(
  options: {
    scored?: number;
    asset?: boolean;
    ice?: boolean;
    maintenance?: boolean;
    clicks?: number;
    resource?: number;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "resource-lifecycle-native",
    runnerDeck,
    corpDeck,
  });
  if (options.scored) {
    const draw = getLegalActions(state, "corp").find(
      (a) => a.type === "mandatory_draw",
    );
    if (draw) state = take(state, draw);
    RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
      "r1",
      options.scored,
      10,
      { faceup: true },
    );
    state = take(
      state,
      getLegalActions(state, "corp").find((a) => a.type === "score_agenda"),
    );
    state = toRunnerTurnFromCorpMain(state);
  } else state = toRunnerTurn(state);
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerResourceInstalled(options.resource ?? 48)
    .withRunnerCredits(31)
    .withRunnerClicks(options.clicks ?? 1)
    .withCorpHqSize(0)
    .withCorpCredits(0);
  const installWall = (serverId: "hq" | "rd" | "archives" | "r1") => {
    const card = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 491 && c.zone.zone !== "serverIce",
    )!;
    expect(card).toBeDefined();
    removeFromAllZones(state, card.instanceId);
    state.corp.servers
      .find((s) => s.id === serverId)!
      .ice.push(card.instanceId);
    Object.assign(card, {
      zone: { side: "corp", zone: "serverIce", serverId },
      faceup: true,
      rezzed: true,
    });
  };
  for (const server of ["hq", "rd", "archives"] as const) installWall(server);
  if (options.asset) {
    builder.withCorpRemoteRoot("r1", 522, 0, { faceup: true, rezzed: true });
    installWall("r1");
  }
  if (options.ice) {
    builder.withRezzedCorpIceOnServer("hq", 658);
    const id = state.corp.servers
      .find((s) => s.id === "hq")!
      .ice.find((id) => state.cardInstances[id]!.definitionId === 658)!;
    if (options.maintenance) state.cardInstances[id]!.maintenance = true;
  }
  // Controlled endgame inventory: spent cards are in the Heap. Every native
  // competing credit, run, draw and end-turn offer remains in the decision.
  for (const id of state.runner.stack.splice(0)) {
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
      rezzed: false,
    });
  }
  expect(validateGameState(state).ok).toBe(true);
  return state;
}

function decide(state: GameState) {
  const before = hashGameState(state);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: snapshot,
  });
  const result = chooseAiAction(input);
  expect(hashGameState(state)).toBe(before);
  return { input, result };
}

function selfTrash(state: GameState) {
  return getLegalActions(state, "runner").find(
    (a) => a.payload?.cardImplementationAbilityKey === "trash_source_action",
  )!;
}

function selectRemoval(state: GameState) {
  const { input, result } = decide(state);
  const trash = selfTrash(state);
  const plan = result.decisionDebug!.planFirstDecision!;
  expect(result.actionId).toBe(trash.actionId);
  expect(plan.selectedPlan?.moduleId).toBe("runner.resource_lifecycle");
  expect(plan.route).toMatchObject({
    actionId: trash.actionId,
    stateVersion: state.stateVersion,
    stepId: plan.selectedStep!.stepId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
  expect(plan.executionOrigin?.leafPlanInstanceId).toBe(
    plan.leafExecutorInstanceId,
  );
  expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
  const after = take(state, trash, result.selectedChoices);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  expect(after.runner.credits).toBe(state.runner.credits - 2);
  expect(after.runner.rig.resources).not.toContain(trash.source);
  return after;
}

function corpTrace(state: GameState, definitionId: number, runnerBid: number) {
  let current = take(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "end_turn" && a.source === "game_rule",
    ),
  );
  const draw = getLegalActions(current, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  if (draw) current = take(current, draw);
  const source = Object.values(current.cardInstances).find(
    (c) => c.definitionId === definitionId,
  )!.instanceId;
  current = take(
    current,
    getLegalActions(current, "corp").find(
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
  for (let i = 0; i < 4 && current.pendingChoice; i++) {
    const choice = current.pendingChoice;
    const value = choice.side === "runner" ? runnerBid : 0;
    const option = choice.options.find(
      (o) => o.value === value && o.selectable !== false,
    )!;
    expect(option).toBeDefined();
    current = take(
      current,
      getLegalActions(current, choice.side).find(
        (a) => a.type === "resolve_choice",
      ),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: [option.id],
      },
    );
  }
  expect(current.pendingChoice).toBeUndefined();
  expect(validateGameState(current).ok).toBe(true);
  return current;
}

describe("Resource lifecycle native regressions", () => {
  it.each([419, 425])(
    "removes the liability before a public scored trace source %i can act",
    (definitionId) => {
      const initial = fixture({ scored: definitionId });
      const removed = selectRemoval(initial);
      const after = corpTrace(
        removed,
        definitionId,
        definitionId === 419 ? 2 : 5,
      );
      expect(after.runner.tags).toBe(0);
      // Controlled counterfactual: keep the card and execute the same Corp trace
      // and bids through real turn transitions and the native trace resolver.
      expect(
        corpTrace(initial, definitionId, definitionId === 419 ? 2 : 5).runner
          .tags,
      ).toBe(2);
      const replay = replayEvents(
        initial,
        after.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      if (!replay.ok) throw Error("Resource lifecycle replay failed");
      expect(hashGameState(replay.state)).toBe(hashGameState(after));
    },
  );

  it("uses the last click before a public Corp-main trace without requiring a following run", () => {
    const initial = fixture({ asset: true });
    expect(initial.runner.clicks).toBe(1);
    expect(corpTrace(selectRemoval(initial), 522, 5).runner.tags).toBe(0);
    expect(corpTrace(initial, 522, 5).runner.tags).toBe(2);
  });

  it("retains income when the only printed trace packet is currently empty", () => {
    const state = fixture({ ice: true, maintenance: true, clicks: 2 });
    const { input, result } = decide(state);
    const ice = input.playerView.servers
      .flatMap((s) => s.ice)
      .find((c) => c.definitionId === 658)!;
    expect(ice.effectiveRunQuote!.subroutines).toEqual([]);
    const trash = selfTrash(state);
    expect(result.actionId).not.toBe(trash.actionId);
    expect(
      result.decisionDebug!.planFirstDecision!.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: trash.actionId,
        ownerModuleId: "runner.resource_lifecycle",
        disposition: "explicitly_nonproductive",
      }),
    );
  });

  it("recognizes an active modal trace packet and retains its run-click boundary", () => {
    const enough = fixture({ ice: true, clicks: 2 });
    selectRemoval(enough);
    resetResidentPlanPortfolioMemory();
    const lastClick = fixture({ ice: true, clicks: 1 });
    const { result } = decide(lastClick);
    expect(result.actionId).not.toBe(selfTrash(lastClick).actionId);
  });

  it("counts the Loan exit value once in the actual selected turn line", () => {
    const state = fixture({ resource: 380, clicks: 0 });
    state.runner.credits = 10;
    const { input, result } = decide(state);
    const action = input.legalActions.find(
      (a) => a.actionId === result.actionId,
    )!;
    expect(action.payload?.cardImplementationLifecycleAction).toBe(
      "end_of_runner_turn",
    );
    const plan = result.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan!.moduleId).toBe("runner.resource_lifecycle");
    const planner = plan.turnPlanning!;
    const head = planner.heads.find(
      (h) => h.actionId === result.actionId && h.selectedInLine,
    )!;
    const line = planner.consideredLines!.find(
      (l) => l.lineId === planner.selectedLine.lineId,
    )!;
    expect(head.assessment!.withinClassValue).toBeGreaterThan(0);
    expect(line.evaluationValues.flexibility).toBe(
      head.assessment!.withinClassValue,
    );
    const end = take(state, action);
    expect(end.runner.credits).toBe(0);
    expect(line.projectedEndState).toMatchObject({
      creditMinimum: end.runner.credits,
      creditMaximum: end.runner.credits,
    });
    expect(end.runner.rig.resources).not.toContain(action.source);
  });
});
