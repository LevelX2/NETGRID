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
  breakCurrentSubroutine,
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
function initial(
  credits = 20,
  sourceDefinitionId = 686,
  relativeInner = false,
) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-derez-readiness",
      matchId: "native-post-break-derez",
      runnerDeck: {
        ...fixture.decks.runner,
        cards: fixture.decks.runner.cards.map((c) =>
          c.id === 686 ? { ...c, id: sourceDefinitionId } : c,
        ),
      } as DeckDefinition,
      corpDeck: {
        ...fixture.decks.corp,
        cards: fixture.decks.corp.cards.map((c) =>
          relativeInner && c.id === 622 ? { ...c, id: 79 } : c,
        ),
      } as DeckDefinition,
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
    .withRunnerCardInGrip(sourceDefinitionId)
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
function input(
  state: GameState,
  side: "runner" | "corp" = "runner",
  sourceDefinitionId = 686,
) {
  const value = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      ...fixture.snapshots[side],
      cards: fixture.snapshots[side].cards.map((c) =>
        side === "runner" && c.cardId === 686
          ? { ...c, cardId: sourceDefinitionId }
          : c,
      ),
    } as AiDeckStrategyDeckSnapshot,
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
function step(
  state: GameState,
  side: "runner" | "corp" = "runner",
  sourceDefinitionId = 686,
) {
  const value = input(state, side, sourceDefinitionId),
    decision = chooseAiAction(value),
    action = value.legalActions.find((a) => a.actionId === decision.actionId)!;
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    nativePassedIceId: state.run?.lastPassedIceId,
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

it("keeps a funded last-click setup and includes every known ICE in a multilayer reserve", () => {
  for (const [mode, admitted] of [
    ["funded", true],
    ["unfunded_inner", false],
    ["unknown_inner", false],
  ] as const) {
    const state = initial(mode === "unfunded_inner" ? 18 : 19);
    RealEngineFixtureBuilder.forState(state)
      .withRunnerClicks(1)
      .withRezzedCorpIceOnServer("rd", 622);
    if (mode === "unknown_inner") {
      const id = state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
      Object.assign(state.cardInstances[id]!, { rezzed: false, faceup: false });
    }
    const value = input(state),
      evaluation = evaluateRunnerHandDevelopment({
        input: value,
        deckCapabilities: value.ownDeckCapabilities!,
      }).find((c) => c.definitionId === 686)!;
    const assessment = assessPostBreakDerezDevelopment(value, evaluation, [], {
      minimumCreditFloor: 3,
    });
    expect(assessment?.admitted, mode).toBe(admitted);
    if (admitted)
      expect(assessment!.evidenceCodes).toContain(
        "runner_derez_readiness_full_path_ice_count:2",
      );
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

it.each([686, 37])(
  "uses continuing source %s through its run plan, pays its whole cost and replays",
  (sourceDefinitionId) => {
    // Installation admission is proved separately above. Exercise the run
    // owner's entire native sequence from an ordinary legal installation.
    let state = initial(20, sourceDefinitionId);
    const source = input(
      state,
      "runner",
      sourceDefinitionId,
    ).playerView.own.gripOrHq.find(
      (c) => c.definitionId === sourceDefinitionId,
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
      const s = step(state, "runner", sourceDefinitionId);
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
    if (sourceDefinitionId === 686)
      expect(state.cardInstances[use!.action.source]!.maintenance).toBe(true);
    else expect(state.runner.heap).toContain(use!.action.source);
    const target = use!.nativePassedIceId!;
    expect(target).toBeDefined();
    expect(use!.action.payload!.targetIceId).toBe(state.cardInstances[target]!.publicInstallation);
    expect(state.cardInstances[target]!.rezzed).toBe(false);
    const plan = use!.decision.decisionDebug!.planFirstDecision!;
    expect(plan.route).toMatchObject({
      stepId: plan.selectedStep!.stepId,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(state.run?.runId).toBe(use!.input.playerView.run!.runId);
    expect(state.runner.credits).toBe(
      use!.input.playerView.own.credits - (sourceDefinitionId === 686 ? 2 : 0),
    );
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
  },
);

it.each([635, 654])(
  "uses continuing derez after outer ICE %s and keeps the funded inner path",
  (outer) => {
    let state = initial();
    RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
      "rd",
      622,
    );
    const server = state.corp.servers.find((s) => s.id === "rd")!;
    // The added ICE is inner; retain the more expensive original outer target.
    server.ice.reverse();
    if (outer !== 635)
      RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
        "rd",
        outer,
      );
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
    for (let n = 0; n < 35 && getLegalActions(state, "runner").length; n++) {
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
    expect(use!.input.playerView.run?.position?.kind).toBe("ice");
    expect(use!.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: {
        actionId: use!.action.actionId,
        stateVersion: use!.input.playerView.stateVersion,
      },
    });
    expect(state.cardInstances[source]!.maintenance).toBe(true);
    expect(state.run?.runId).toBe(use!.input.playerView.run?.runId);
    expect(state.runner.credits).toBe(use!.input.playerView.own.credits - 2);
    expect(
      state.cardInstances[
        state.corp.servers.find((s) => s.id === "rd")!.ice[0]!
      ]!.rezzed,
    ).toBe(true);
    const replay = replayEvents(
      before,
      state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(state));
  },
);

it.each([686, 37])(
  "declines the affordable continuing source %s when conditional rez pressure does not cover its cost",
  (sourceDefinitionId) => {
    let state = initial(20, sourceDefinitionId);
    const server = state.corp.servers.find((s) => s.id === "rd")!;
    const old = server.ice.pop()!;
    state.corp.rd.push(old);
    Object.assign(state.cardInstances[old]!, {
      zone: { side: "corp", zone: "rd" },
      rezzed: false,
      faceup: false,
    });
    RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer(
      "rd",
      645,
    );
    const source = input(
      state,
      "runner",
      sourceDefinitionId,
    ).playerView.own.gripOrHq.find(
      (c) => c.definitionId === sourceDefinitionId,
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
    for (let n = 0; n < 12 && !state.run; n++)
      state = step(state, "runner", sourceDefinitionId).state;
    expect(state.run?.attackedServerId).toBe("rd");
    for (let n = 0; n < 8 && state.run?.phase !== "encounter_ice"; n++) {
      const actions = getLegalActions(state, state.activeSide);
      const action =
        actions.find((a) => a.type === "continue_run") ??
        actions.find((a) => a.type === "decline_rez");
      if (!action) throw Error("Missing native encounter entry");
      state = apply(state, action);
    }
    state = breakCurrentSubroutine(state, 631, 0);
    state = apply(
      state,
      getLegalActions(state, "runner").find((a) => a.type === "continue_run")!,
    );
    const offer = getLegalActions(state, "runner").find(
      (a) => a.type === "trigger_ability" && a.source === source,
    )!;
    expect(offer).toBeDefined();
    expect(state.runner.credits).toBeGreaterThanOrEqual(2);
    const declined = step(state, "runner", sourceDefinitionId);
    expect(declined.action.actionId).not.toBe(offer.actionId);
    expect(declined.action.type).toBe("continue_run");
    expect(declined.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "runner.convert_run_window" },
      route: {
        actionId: declined.action.actionId,
        stateVersion: state.stateVersion,
      },
    });
    const plan = declined.decision.decisionDebug!.planFirstDecision!;
    expect(plan.route?.stepId).toBe(plan.selectedStep!.stepId);
    expect(declined.state.runner.heap).not.toContain(source);
    expect(declined.state.cardInstances[source]!.maintenance).not.toBe(true);
    const replay = replayEvents(
      before,
      declined.state.eventLog.filter(
        (e) => e.stateVersionAfter > before.stateVersion,
      ),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(declined.state));
  },
);

it("uses fresh relative ICE facts in the actual continuing run plan", () => {
  let state = initial(20, 686, true);
  RealEngineFixtureBuilder.forState(state).withRezzedCorpIceOnServer("rd", 79);
  const server = state.corp.servers.find((s) => s.id === "rd")!;
  server.ice.reverse();
  const inner = server.ice[0]!;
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
  for (let n = 0; n < 30; n++) {
    const next = step(state);
    state = next.state;
    if (
      next.action.source === source &&
      next.action.type === "trigger_ability"
    ) {
      use = next;
      break;
    }
    if (!state.run && state.runner.clicks === 0) break;
  }
  expect(use).toBeDefined();
  const q = use!.action.runnerPostPassDerezQuote!;
  if (!q.complete || !q.outcomes[0]?.complete)
    throw Error("Missing exact transition");
  expect(
    q.prepared.servers.find((s) => s.id === "rd")!.ice[0]!.effectiveRunQuote
      ?.effectiveStrength,
  ).toBe(1);
  expect(
    q.outcomes[0].after.servers.find((s) => s.id === "rd")!.ice[0]!
      .effectiveRunQuote?.effectiveStrength,
  ).toBe(0);
  expect(use!.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: {
      actionId: use!.action.actionId,
      stateVersion: use!.input.playerView.stateVersion,
    },
  });
  expect(state.cardInstances[inner]!.rezzed).toBe(true);
  const replay = replayEvents(
    before,
    state.eventLog.filter((e) => e.stateVersionAfter > before.stateVersion),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
