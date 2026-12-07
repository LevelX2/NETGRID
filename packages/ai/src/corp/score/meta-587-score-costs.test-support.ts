import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
} from "@netgrid/shared";
import { expect } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";

const matches = new Set<string>();
export function releaseScoreCostFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}

export function incompleteScoreInput(
  kind: "complete-score-resource-cost" | "generated-score",
) {
  const saved = JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta587-incomplete-score-inputs.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { inputs: Record<typeof kind, AiDecisionInputWithDeckCapabilities> };
  const input = saved.inputs[kind];
  assert.ok(
    input.matchId,
    "The retained negative input must identify its match",
  );
  matches.add(input.matchId);
  return { ...input, ...buildAiDecisionInputDto(input) };
}

export function scoreCostFixture(
  kind: "fixed" | "generated",
  advancement = kind === "fixed" ? 1 : 0,
) {
  const installedDefinition = kind === "fixed" ? 65 : 66;
  const hqDefinition = kind === "fixed" ? 66 : 418;
  const deck: DeckDefinition = {
    id: `current-score-costs-${kind}`,
    name: "Current complete score costs",
    side: "corp",
    identity: 3,
    cards: [
      { id: installedDefinition, quantity: 1 },
      { id: hqDefinition, quantity: 1 },
      { id: 516, quantity: 1 },
      { id: 509, quantity: 1 },
      { id: 449, quantity: 1 },
      { id: 473, quantity: 1 },
      { id: 457, quantity: 1 },
      { id: 588, quantity: 16 },
    ],
  };
  let state = createGameAfterSetup({
    matchId: `${deck.id}-${advancement}`,
    seed: "current-score-cost-comparison",
    corpDeck: deck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw);
  state = nativeScoreStep(state, draw).state;
  const fixture = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(kind === "fixed" ? 7 : 9)
    .withCorpCardInHq(hqDefinition)
    .withCorpCardInHq(516)
    .withCorpRemoteRoot("r1", installedDefinition, advancement)
    .withRezzedCorpIceOnServer("r1", 449)
    .withRezzedCorpIceOnServer("hq", 473)
    .withRezzedCorpIceOnServer("rd", 457);
  if (kind === "generated") fixture.withCorpCardInHq(509);
  // The declared board predates this turn; subsequent resource changes and
  // all scoring transitions go through current Engine LegalActions.
  beginCorpDevelopmentTurn(state);
  if (kind === "generated") {
    const credit = getLegalActions(state, "corp").find(
      (a) => a.type === "gain_credit",
    );
    assert.ok(credit);
    state = nativeScoreStep(state, credit).state;
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const installed = state.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  const hqAgenda = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === hqDefinition,
  )!;
  const snapshot = {
    deckSnapshotId: deck.id,
    side: "corp" as const,
    cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
  };
  function input(observed: GameState = state) {
    const before = hashGameState(observed);
    const result = buildAiDecisionInput(observed, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    expect(hashGameState(observed)).toBe(before);
    return result;
  }
  function decide(observed: GameState = state) {
    const currentInput = input(observed),
      before = structuredClone(currentInput);
    const decision = chooseAiAction(currentInput);
    expect(currentInput).toEqual(before);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = getLegalActions(observed, "corp").find(
      (a) => a.actionId === decision.actionId,
    );
    assert.ok(
      action,
      "The score decision must select a current Engine LegalAction",
    );
    const portfolio = residentPlanPortfolioSnapshot(currentInput)!;
    const signals = portfolio.instances
      .filter((p) => p.moduleId === "corp.score_agenda")
      .map((p) => (p.moduleState as { signal: CorpScoreProjectSignal }).signal);
    expect(signals.length).toBeGreaterThan(0);
    if (action.type === "resolve_choice") {
      expect(
        portfolio.instances.find(
          (p) => p.instanceId === portfolio.rootForegroundInstanceId,
        )?.moduleId,
      ).toBe("corp.score_agenda");
    } else {
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.score_agenda");
      expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: observed.stateVersion,
      });
    }
    return { input: currentInput, decision, action, signals };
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
  function finish(agendaId: string, first: ReturnType<typeof decide>) {
    const initial = state;
    let current = first;
    // A guard against nontermination, not an expected historical action count.
    for (
      let steps = 0;
      steps < 12 && !state.corp.scoreArea.includes(agendaId);
      steps++
    ) {
      state = nativeScoreStep(
        state,
        current.action,
        current.decision.selectedChoices,
      ).state;
      if (!state.corp.scoreArea.includes(agendaId)) current = decide(state);
    }
    expect(state.corp.scoreArea).toContain(agendaId);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
    return {
      state,
      creditsSpent: initial.corp.credits - state.corp.credits,
      clicksSpent: initial.corp.clicks - state.corp.clicks,
      pointsScored:
        getPlayerView(state, "corp").own.agendaPoints -
        getPlayerView(initial, "corp").own.agendaPoints,
    };
  }
  return {
    get state() {
      return state;
    },
    installed,
    hqAgenda,
    input,
    decide,
    restart,
    finish,
  };
}

function nativeScoreStep(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result;
}
