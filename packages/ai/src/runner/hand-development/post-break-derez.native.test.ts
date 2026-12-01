import { afterEach, expect, it } from "vitest";
import type { GameState, LegalAction, DeckDefinition } from "@netgrid/shared";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  toRunnerTurn,
  scoreCorpAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import { assessPostBreakDerezDevelopment } from "./post-break-derez-development";
import fixture from "./fixtures/wartungsfenster-test-decks.json";

afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("native-post-break-derez");
});
function initial(credits = 20) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-derez-readiness",
      matchId: "native-post-break-derez",
      runnerDeck: fixture.decks.runner as DeckDefinition,
      corpDeck: fixture.decks.corp as DeckDefinition,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(credits)
    .withCorpCredits(10)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631)
    .withRunnerCardInGrip(686)
    .withRunnerCardInGrip(643)
    .withRunnerCardInGrip(644)
    .withRunnerCardInGrip(650)
    .withRezzedCorpIceOnServer("rd", 635);
  state.runner.memoryUsed = 3;
  const operation = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 627,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(operation), 1);
  state.corp.rd.unshift(operation);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function input(state: GameState, side: "runner" | "corp" = "runner") {
  const value = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: fixture.snapshots[side] as AiDeckStrategyDeckSnapshot,
  });
  Object.assign(value, buildAiDecisionInputDto(value));
  expect(value.playerView.opponent).not.toHaveProperty("gripOrHq");
  return value;
}
function apply(
  state: GameState,
  action: LegalAction,
  choices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
function step(state: GameState, side: "runner" | "corp" = "runner") {
  const value = input(state, side),
    decision = chooseAiAction(value),
    action = value.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    state: apply(state, action, decision.selectedChoices),
    input: value,
    decision,
    action,
  };
}
function installed() {
  let state = initial();
  const before = structuredClone(state);
  let install: ReturnType<typeof step> | undefined;
  for (let n = 0; n < 20; n++) {
    const s = step(state);
    state = s.state;
    if (
      s.action.type === "install_card" &&
      s.input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === s.action.source,
      )?.definitionId === 686
    ) {
      install = s;
      break;
    }
  }
  expect(install).toBeDefined();
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return { state, install: install! };
}

it("keeps the funded future full-break investment and actually installs it after the known access", () => {
  const f = installed(),
    plan = f.install.decision.decisionDebug?.planFirstDecision;
  expect(plan).toMatchObject({
    selectedPlan: { moduleId: "runner.develop_board_and_hand" },
    route: {
      actionId: f.install.action.actionId,
      semanticActionType: "install.card",
      stateVersion: f.install.input.playerView.stateVersion,
    },
  });
  expect(f.install.decision.evidence).toContain(
    "plan_assessment_evidence:runner_derez_readiness_visible_funded_full_break",
  );
  expect(
    f.state.cardInstances[f.install.action.source]!.maintenance,
  ).toBeUndefined();
});

it("quotes the complete setup/break/use reserve at the exact funding boundary", () => {
  for (const [credits, admitted] of [
    [12, true],
    [11, false],
  ] as const) {
    const value = input(initial(credits));
    const evaluation = evaluateRunnerHandDevelopment({
      input: value,
      deckCapabilities: value.ownDeckCapabilities!,
    }).find((c) => c.definitionId === 686)!;
    expect(
      assessPostBreakDerezDevelopment(value, evaluation, [], {
        minimumCreditFloor: 3,
      })?.admitted,
    ).toBe(admitted);
  }
});

it("holds the investment at a scoring deadline and when MU is already occupied", () => {
  for (const change of ["deadline", "memory"]) {
    const state = initial();
    if (change === "deadline")
      for (const id of [638, 646, 667]) scoreCorpAgendaForTest(state, id);
    else {
      RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(661);
      state.runner.memoryUsed = 4;
    }
    const value = input(state),
      evaluation = evaluateRunnerHandDevelopment({
        input: value,
        deckCapabilities: value.ownDeckCapabilities!,
      }).find((c) => c.definitionId === 686)!;
    expect(
      assessPostBreakDerezDevelopment(value, evaluation, [], {
        minimumCreditFloor: 3,
      })?.admitted,
      change,
    ).toBe(false);
  }
});

it("uses the canonical continuing derez while preserving its run and replays the payment", () => {
  // Installation admission is proved separately above. Exercise the run
  // owner's entire native sequence from an ordinary legal installation.
  let state = initial();
  const source = input(state).playerView.own.gripOrHq.find(
    (c) => c.definitionId === 686,
  )!.instanceId;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    )!,
  );
  const before = structuredClone(state);
  let use: ReturnType<typeof step> | undefined;
  for (let n = 0; n < 30 && getLegalActions(state, "runner").length; n++) {
    const s = step(state);
    state = s.state;
    if (
      s.action.payload?.cardImplementationAbilityKey ===
      "derez_fully_broken_passed_ice"
    ) {
      use = s;
      break;
    }
  }
  expect(use).toBeDefined();
  expect(use!.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: {
      actionId: use!.action.actionId,
      stateVersion: use!.input.playerView.stateVersion,
    },
  });
  expect(state.cardInstances[use!.action.source]!.maintenance).toBe(true);
  expect(
    state.cardInstances[String(use!.action.payload!.targetIceId)]!.rezzed,
  ).toBe(false);
  expect(state.run?.runId).toBe(use!.input.playerView.run!.runId);
  expect(state.runner.credits).toBe(use!.input.playerView.own.credits - 2);
  expect(
    getLegalActions(state, "runner").some(
      (action) =>
        action.source === use!.action.source &&
        action.type === "trigger_ability",
    ),
  ).toBe(false);
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
