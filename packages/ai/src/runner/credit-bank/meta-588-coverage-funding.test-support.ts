import assert from "node:assert/strict";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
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
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { evaluateRunnerHandDevelopment } from "../hand-development/hand-development-evaluation";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import type { RunnerCreditBankSignal } from "./credit-bank-types";

const matches = new Set<string>();
export function release588Fixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}
export function coverageBank588(
  options: {
    credits?: number;
    stored?: [number, number];
    clicks?: number;
  } = {},
) {
  const credits = options.credits ?? 9,
    stored = options.stored ?? [9, 3],
    clicks = options.clicks ?? 4;
  const runnerDeck: DeckDefinition = {
    id: "current588-runner",
    name: "One-bank Sentry coverage",
    side: "runner",
    identity: 587,
    cards: [
      { id: 214, quantity: 1 },
      { id: 233, quantity: 1 },
      { id: 228, quantity: 1 },
      { id: 273, quantity: 1 },
      { id: 366, quantity: 2 },
      { id: 345, quantity: 2 },
      { id: 373, quantity: 2 },
      { id: 383, quantity: 1 },
      { id: 351, quantity: 1 },
      { id: 257, quantity: 1 },
      { id: 320, quantity: 16 },
    ],
  };
  const corpDeck: DeckDefinition = {
    id: "current588-corp",
    name: "Visible Sentry demand",
    side: "corp",
    identity: 3,
    cards: [
      { id: 435, quantity: 2 },
      { id: 588, quantity: 18 },
    ],
  };
  const snapshot = {
    deckSnapshotId: runnerDeck.id,
    side: "runner" as const,
    cards: runnerDeck.cards.map((c) => ({
      cardId: c.id,
      quantity: c.quantity,
    })),
  };
  let state = createGameAfterSetup({
    matchId: `current588-${credits}-${stored.join("-")}-${clicks}`,
    seed: "current588-bank",
    runnerDeck,
    corpDeck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  perform("mandatory_draw", "corp");
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerCredits(credits - (4 - clicks))
    .withCorpCredits(6);
  for (const def of [233, 228, 273]) {
    const id = take("runner", def);
    state.runner.rig.programs.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  for (const def of [345, 345]) {
    const id = take("runner", def);
    state.runner.rig.hardware.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
  }
  const banks = stored.map((amount) => {
    const id = take("runner", 366);
    state.runner.rig.resources.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
      counters: { bit: amount },
    });
    return id;
  });
  for (const def of [214, 373, 373, 383, 351, 257]) {
    const id = take("runner", def);
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
  }
  for (const server of ["hq", "rd"] as const) {
    const id = take("corp", 435);
    state.corp.servers.find((s) => s.id === server)!.ice.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: server },
      faceup: true,
      rezzed: true,
    });
  }
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (sum, id) =>
      sum +
      runnerInstalledProgramMemoryCost(
        state.cardInstances[id]!,
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
      ),
    0,
  );
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const initial = state;
  perform("end_turn", "corp");
  for (let i = clicks; i < 4; i++) perform("gain_credit", "runner");
  expect(state.runner.credits).toBe(credits);
  expect(state.runner.clicks).toBe(clicks);
  const answer = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === 214,
  )!;
  function take(side: "runner" | "corp", definition: number) {
    const zone = side === "runner" ? state.runner.stack : state.corp.rd;
    const index = zone.findIndex(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    assert.ok(index >= 0, `Missing declared ${side} card ${definition}`);
    return zone.splice(index, 1)[0]!;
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
  function perform(type: LegalAction["type"], side: "runner" | "corp") {
    const action = getLegalActions(state, side).find((a) => a.type === type);
    assert.ok(action, `Missing ${side} ${type} at ${state.timingPoint}`);
    apply(action);
  }
  function input() {
    const hash = hashGameState(state);
    const result = buildAiDecisionInput(state, "runner", {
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
    const action = getLegalActions(state, "runner").find(
      (a) => a.actionId === decision.actionId,
    );
    assert.ok(action);
    return {
      input: currentInput,
      decision,
      action,
      portfolio: residentPlanPortfolioSnapshot(currentInput)!,
    };
  }
  function restart(current: ReturnType<typeof decide>) {
    const cp = exportAiRuntimeCheckpoint(current.input, runnerDeck.id);
    releaseAiMatchRuntime(state.matchId);
    restoreAiRuntimeCheckpoint(current.input, runnerDeck.id, cp);
    return decide();
  }
  function replay() {
    const result = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(result.ok).toBe(true);
    expect(hashGameState(result.state)).toBe(hashGameState(state));
  }
  function bindingContext() {
    const current = decide(),
      currentInput = current.input;
    const gaps = current.portfolio.instances
      .filter((p) => p.moduleId === "runner.rig_and_coverage")
      .map((p) => (p.moduleState as { gap: RunnerCoverageGapSignal }).gap)
      .filter((g) => g.requiredRole === "breaker_sentry");
    assert.ok(
      gaps.length > 0,
      "Current Sentry coverage must be materialized before binder checks",
    );
    const gap = structuredClone(gaps[0]!);
    delete gap.bankFunding;
    if (gap.answerInstallCost !== undefined)
      gap.fundingGap = Math.max(
        0,
        gap.answerInstallCost - currentInput.playerView.own.credits,
      );
    const candidates = buildActionSemanticCandidates({
      legalActions: currentInput.legalActions,
      observerSide: currentInput.side,
      stateVersion: currentInput.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(currentInput.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    assert.ok(currentInput.ownDeckCapabilities);
    const development = evaluateRunnerHandDevelopment({
      input: currentInput,
      actionCandidates: candidates,
      deckCapabilities: currentInput.ownDeckCapabilities,
    });
    // Explicit pre-binding module inputs for isolated binder checks. Action IDs,
    // available amounts and payout semantics come from the current Engine offer.
    const signals: RunnerCreditBankSignal[] = banks.map((id) => {
      const payout = candidates.find(
        (c) =>
          c.sourceCardInstanceId === id &&
          c.planOwnerBinding?.route === "cash_out",
      )?.economyProjection?.netLiquidCreditGain;
      assert.ok(typeof payout === "number");
      const build = candidates
        .filter(
          (c) =>
            c.sourceCardInstanceId === id &&
            c.planOwnerBinding?.route === "build",
        )
        .map((c) => c.actionId);
      return {
        bankId: id,
        phase: "build",
        actionIds: build,
        priorityClass: "P6",
        currentStoredCredits: payout,
        estimatedPayout: payout,
        value: 0,
        evidenceCodes: ["explicit_current_unbound_bank_unit_model"],
      };
    });
    return {
      ...current,
      input: currentInput,
      candidates,
      gaps: [gap],
      banks: signals,
      development,
    };
  }
  return {
    get state() {
      return state;
    },
    banks,
    answer,
    input,
    decide,
    restart,
    apply,
    replay,
    bindingContext,
  };
}
