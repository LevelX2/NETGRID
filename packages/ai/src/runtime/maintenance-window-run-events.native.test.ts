import { afterEach, expect, it } from "vitest";
import type { GameState, AiDecision } from "@netgrid/shared";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { projectRunnerRunActions } from "../actions/run-action-projection";

afterEach(resetResidentPlanPortfolioMemory);
function fixture(definition: number) {
  let state = toRunnerTurn(onrV1Game(`normal-run-event-ai-${definition}`));
  for (const id of state.runner.grip) {
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const id = `event_${definition}`;
  state.runner.grip = [id];
  state.cardInstances[id] = {
    instanceId: id,
    definitionId: definition,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = 12;
  state.runner.clicks = 1;
  state.corp.credits = 0;
  return { state, id };
}
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, state.activeSide, {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "normal-run-event-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, d: AiDecision) {
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
it.each([680, 681, 682])(
  "adopts normal event %s and retains its real current run route",
  (definition) => {
    const f = fixture(definition);
    if (definition === 680) {
      for (let n = 0; n < 3; n++) {
        addRezzedCorpIceForTest(f.state, 444, "hq", `wire-hq-${n}`);
        addRezzedCorpIceForTest(f.state, 443, "rd", `wire-rd-${n}`);
      }
      addInstalledRunnerProgramForTest(f.state, 35, "breaker");
      f.state.runner.memoryUsed = 2;
      for (const id of f.state.runner.stack.slice(0, 3)) {
        f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
        f.state.runner.grip.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
    }
    const i = input(f.state),
      projections = projectRunnerRunActions({ input: i });
    if (definition === 680)
      expect(
        projections.find((p) => p.actionType === "play_event"),
      ).toMatchObject({ encounterIceStrengthDelta: -1 });
    const before = structuredClone(f.state),
      decision = chooseAiAction(i),
      action = i.legalActions.find((a) => a.actionId === decision.actionId)!;
    expect(action.type).toBe("play_event");
    expect(action.source).toBe(f.id);
    const pf = decision.decisionDebug!.planFirstDecision!;
    expect(pf.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: f.state.stateVersion,
    });
    expect(pf.selectedStep?.planInstanceId).toBe(pf.leafExecutorInstanceId);
    let state = execute(f.state, decision);
    for (let n = 0; n < 3 && state.run && state.activeSide === "runner"; n++) {
      const next = chooseAiAction(input(state));
      state = execute(state, next);
    }
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);

function lampFixture(urgent: boolean) {
  const f = fixture(679);
  f.state.runner.clicks = urgent ? 3 : 2;
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.id,
  );
  const server = "hq";
  if (urgent) {
    const money = "front_money";
    f.state.runner.grip.push(money);
    f.state.cardInstances[money] = {
      instanceId: money,
      definitionId: 651,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === money,
    );
    f.state.runner.credits = 0;
    for (const id of f.state.runner.stack.slice(0, 3)) {
      f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
      f.state.runner.grip.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    }
  } else {
    f.state.corp.credits = 10;
    for (let n = 0; n < 3; n++)
      addRezzedCorpIceForTest(f.state, 442, "rd", `closed-${n}`);
    addInstalledRunnerProgramForTest(f.state, 35, "lamp-breaker");
    f.state.runner.memoryUsed = 3;
  }
  for (let n = 0; n < 2; n++) {
    const ice = addRezzedCorpIceForTest(f.state, 465, server, `lamp-${n}`);
    f.state.cardInstances[ice]!.faceup = false;
    f.state.cardInstances[ice]!.rezzed = false;
  }
  if (urgent)
    for (let n = 0; n < 2; n++) {
      const ice = addRezzedCorpIceForTest(f.state, 465, "rd", `lamp-rd-${n}`);
      f.state.cardInstances[ice]!.faceup = false;
      f.state.cardInstances[ice]!.rezzed = false;
    }
  if (!urgent)
    for (const id of f.state.runner.stack.slice(0, 3)) {
      f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
      f.state.runner.grip.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    }
  return f;
}
it("uses the main-phase ICE exposure through the normal information plan", () => {
  const f = lampFixture(false),
    before = structuredClone(f.state),
    i = input(f.state),
    d = chooseAiAction(i),
    a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a).toMatchObject({
    type: "activated_card_ability",
    source: f.id,
    payload: { targetServerId: "hq" },
  });
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.expose_information",
  );
  let state = execute(f.state, d);
  expect(state.pendingChoice?.source).toContain(
    "p3_36.expose_installed_card_review:",
  );
  state = execute(state, chooseAiAction(input(state)));
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it("retains the real income-run plan through paid run-start exposure and both existing review windows", () => {
  const f = lampFixture(true),
    before = structuredClone(f.state),
    i = input(f.state),
    d = chooseAiAction(i),
    a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a).toMatchObject({
    type: "activated_card_ability",
    source: "front_money",
  });
  let state = execute(f.state, d);
  expect(state.pendingChoice?.source).toContain("runner_run_start.expose_ice:");
  const root = d.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
  const choiceInput = input(state),
    expose = chooseAiAction(choiceInput);
  expect(expose.selectedChoices?.selectedOptionIds).toHaveLength(2);
  expect(expose.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
    root,
  );
  state = execute(state, expose);
  expect(state.cardInstances[f.id]!.maintenance).toBe(true);
  state = execute(state, chooseAiAction(input(state)));
  state = execute(state, chooseAiAction(input(state)));
  expect(state.run?.runStartExposure).toBeUndefined();
  expect(state.run?.approachedIceId).toBeDefined();
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});

it("repairs an installed information source only while unknown ICE still supplies its concrete purpose", () => {
  const f = lampFixture(false);
  f.state.cardInstances[f.id]!.maintenance = true;
  const before = structuredClone(f.state),
    i = input(f.state),
    d = chooseAiAction(i),
    a = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(a).toMatchObject({ type: "repair_card", source: f.id });
  expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "runner.expose_information",
  );
  const state = execute(f.state, d);
  expect(state.cardInstances[f.id]!.maintenance).toBeUndefined();
  expect(state.runner.credits).toBe(before.runner.credits - 1);
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});
it.each(["missing", "positive", "foreign_source", "foreign_ability"])(
  "fails closed on a %s current encounter-strength quote",
  (mutation) => {
    const f = fixture(680),
      i = input(f.state),
      action = i.legalActions.find(
        (a) => a.type === "play_event" && a.source === f.id,
      )!;
    if (mutation === "missing")
      delete action.payload!.cardImplementationRunEncounterIceStrengthDelta;
    if (mutation === "positive")
      action.payload!.cardImplementationRunEncounterIceStrengthDelta = 1;
    if (mutation === "foreign_source") action.payload!.cardId = "other_source";
    if (mutation === "foreign_ability")
      action.abilityRef = {
        ...action.abilityRef!,
        sourceAbilityId: action.abilityRef!.sourceAbilityId + 1,
      };
    expect(() => projectRunnerRunActions({ input: i })).toThrow();
  },
);

it("does not repair information program just to repeat already public ICE knowledge", () => {
  const f = lampFixture(false);
  f.state.cardInstances[f.id]!.maintenance = true;
  for (const server of f.state.corp.servers)
    for (const id of server.ice) {
      f.state.cardInstances[id]!.rezzed = true;
      f.state.cardInstances[id]!.faceup = true;
    }
  const i = input(f.state),
    d = chooseAiAction(i);
  expect(
    i.legalActions.find((a) => a.actionId === d.actionId),
  ).not.toMatchObject({ type: "repair_card", source: f.id });
});
it.each(["target_fort", "missing_price", "source"])(
  "rejects a %s drift in the current run-start exposure input",
  (drift) => {
    const f = lampFixture(true),
      d = chooseAiAction(input(f.state)),
      state = execute(f.state, d),
      i = input(state);
    if (drift === "target_fort")
      i.playerView.pendingChoice!.options[0]!.metadata!.targetServerId =
        "archives";
    if (drift === "missing_price")
      delete i.playerView.pendingChoice!.options[0]!.metadata!.creditCost;
    if (drift === "source")
      i.playerView.pendingChoice!.sourceCardDefinitionId = 680;
    expect(() => chooseAiAction(i)).toThrow();
  },
);
