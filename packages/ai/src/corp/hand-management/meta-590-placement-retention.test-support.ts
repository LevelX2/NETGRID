import assert from "node:assert/strict";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";

const matches = new Set<string>();
export function releasePlacementRetentionFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}

export function placementRetentionFixture(
  credits: number,
  hqAccess: "two_cards" | "blocked" = "two_cards",
  secondAgenda: 418 | 1110 = 418,
  drawLastCard = false,
) {
  // Use two-point agendas throughout. A cheaper single-point discard would
  // create a third retention option in the blocked-HQ comparison.
  const handDefinitions = [406, secondAgenda, 65, 516, 79, 65, 428];
  const deck: DeckDefinition = {
    id: "current-placement-retention-corp",
    name: "Current matchpoint placement retention",
    side: "corp",
    identity: 3,
    cards: [
      { id: 406, quantity: 1 },
      { id: secondAgenda, quantity: 1 },
      { id: 65, quantity: 2 },
      { id: 516, quantity: 1 },
      { id: 79, quantity: 1 },
      { id: 428, quantity: 1 },
      { id: 66, quantity: 3 },
      { id: 473, quantity: 1 },
      { id: 449, quantity: 1 },
      { id: 457, quantity: 1 },
      // Subsequent mandatory draws cannot introduce another scoring tool or
      // a cheaper agenda and accidentally replace the retained combination.
      { id: 456, quantity: 16 },
    ],
  };
  const snapshot = {
    deckSnapshotId: deck.id,
    side: "corp" as const,
    cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
  };
  const runnerDeck: DeckDefinition = {
    id: "current-placement-retention-runner",
    name: "Visible HQ pressure with no barrier breaker",
    side: "runner",
    identity: 587,
    cards: [
      { id: 226, quantity: 1 },
      { id: 341, quantity: 1 },
      { id: 309, quantity: 12 },
    ],
  };
  let state = createGameAfterSetup({
    matchId: `${deck.id}-${credits}-${hqAccess}`,
    seed: "current-placement-retention",
    corpDeck: deck,
    runnerDeck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  perform("mandatory_draw");
  if (hqAccess === "two_cards") {
    // Prepare the visible HQ threat through actual installs before authoring
    // the Corp position. Codecracker cannot pass either protected barrier.
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withRunnerCredits(6)
      .withRunnerCardInGrip(226)
      .withRunnerCardInGrip(341);
    perform("end_turn");
    for (const definition of [226, 341]) {
      const install = getLegalActions(state, "runner").find(
        (action) =>
          action.type === "install_card" &&
          action.source &&
          state.cardInstances[action.source]?.definitionId === definition,
      );
      assert.ok(install, `Missing native Runner install ${definition}`);
      apply(install);
    }
    perform("end_turn", "runner");
    perform("mandatory_draw");
  }
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits - (drawLastCard ? 2 : 3))
    .withRezzedCorpIceOnServer("hq", 473)
    .withRezzedCorpIceOnServer("rd", 457)
    .withRezzedCorpIceOnServer("r1", 449);
  if (drawLastCard) {
    const top = takeFromRd(handDefinitions.pop()!);
    state.corp.rd.unshift(top);
  }
  for (const definition of handDefinitions) {
    const id = takeFromRd(definition);
    state.corp.hq.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
  }
  for (const definition of [66, 66, 66]) {
    const id = takeFromRd(definition);
    state.corp.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  // Authored initial inventory; all later resource and phase transitions are
  // native. Archives are empty and the Runner is below terminal exposure.
  // Two-card HQ access and blocked HQ change the cost of discarding a
  // duplicate agenda. Keep that exposure separate from the scoring deadline.
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(6);
  const initial = state;
  for (let i = 0; i < 2; i++) perform("gain_credit");
  const beforeDraw = drawLastCard ? input() : undefined;
  perform(drawLastCard ? "draw_card" : "gain_credit");
  perform("end_turn");
  const operation = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === 516,
  )!;
  expect(getPlayerView(state, "corp").pendingChoice?.source).toBe(
    "discard_phase",
  );
  expect(state.corp.credits).toBe(credits);
  expect(state.corp.clicks).toBe(0);

  function takeFromRd(definition: number) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    assert.ok(id, `Missing declared card ${definition}`);
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    return id;
  }
  function apply(
    action: LegalAction,
    choices?: PlayerAction["selectedChoices"],
  ) {
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(choices ? { selectedChoices: choices } : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
    state = result.state;
  }
  function perform(type: LegalAction["type"], side: Side = "corp") {
    const action = getLegalActions(state, side).find((a) => a.type === type);
    assert.ok(action, `Missing ${side} ${type} at ${state.timingPoint}`);
    apply(action);
    return action;
  }
  function input() {
    const hash = hashGameState(state);
    const result = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    expect(hashGameState(state)).toBe(hash);
    return result;
  }
  function decide() {
    const currentInput = input(),
      before = structuredClone(currentInput);
    const decision = chooseAiAction(currentInput);
    expect(currentInput).toEqual(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = getLegalActions(state, "corp").find(
      (a) => a.actionId === decision.actionId,
    );
    assert.ok(action, "The decision must select a current Engine LegalAction");
    return { input: currentInput, decision, action };
  }
  function restart(current: ReturnType<typeof decide>) {
    const checkpoint = exportAiRuntimeCheckpoint(
      current.input,
      snapshot.deckSnapshotId,
    );
    releaseAiMatchRuntime(state.matchId);
    restoreAiRuntimeCheckpoint(
      current.input,
      snapshot.deckSnapshotId,
      checkpoint,
    );
    return decide();
  }
  function applyDecision(chosen: ReturnType<typeof decide>) {
    apply(chosen.action, chosen.decision.selectedChoices);
  }
  function replay() {
    const result = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(result.ok).toBe(true);
    expect(hashGameState(result.state)).toBe(hashGameState(state));
  }
  function finishMatchpoint() {
    // Controlled opponent pass, not an assertion about Runner behavior.
    perform("end_turn", "runner");
    const handBeforeDraw = new Set(state.corp.hq);
    perform("mandatory_draw");
    const drawn = state.corp.hq.filter((id) => !handBeforeDraw.has(id));
    expect(drawn.length).toBeGreaterThan(0);
    for (const id of drawn)
      expect(
        getPlayerView(state, "corp").own.gripOrHq.find(
          (c) => c.instanceId === id,
        )?.type,
      ).toBe("ice");
    const before = state;
    let playedSupport = false;
    for (let steps = 0; steps < 12 && !state.winner; steps++) {
      const current = decide();
      const portfolio = residentPlanPortfolioSnapshot(current.input)!;
      const owner =
        current.action.type === "resolve_choice"
          ? portfolio.instances.find(
              (p) => p.instanceId === portfolio.rootForegroundInstanceId,
            )?.moduleId
          : current.decision.decisionDebug?.planFirstDecision?.selectedPlan
              ?.moduleId;
      expect(owner).toBe("corp.score_agenda");
      if (current.action.type !== "resolve_choice") {
        expect(
          current.decision.decisionDebug?.planFirstDecision?.route,
        ).toMatchObject({
          actionId: current.action.actionId,
          stateVersion: state.stateVersion,
        });
      }
      if (
        current.action.type === "play_operation" &&
        current.action.source === operation
      )
        playedSupport = true;
      applyDecision(current);
    }
    expect(playedSupport).toBe(true);
    expect(state.winner).toBe("corp");
    expect(
      getPlayerView(state, "corp").own.agendaPoints,
    ).toBeGreaterThanOrEqual(state.agendaPointsToWin);
    expect(before.corp.credits - state.corp.credits).toBe(6);
    expect(before.corp.clicks - state.corp.clicks).toBe(3);
    replay();
  }
  return {
    get state() {
      return state;
    },
    operation,
    beforeDraw,
    decide,
    restart,
    applyDecision,
    finishMatchpoint,
    replay,
  };
}
