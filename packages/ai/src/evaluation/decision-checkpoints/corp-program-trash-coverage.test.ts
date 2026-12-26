import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { deckSnapshotCardCountsForTest } from "../../deck-snapshot.test-support";
import { corpProgramTrashDefenseSignals } from "../../corp/defense/program-trash-signal";
import { programTrashCoverageLosses } from "../../corp/defense/program-trash-coverage";
import { afterEach, expect, it } from "vitest";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type TraceRulesProfile,
} from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import {
  putCorpIceOnServer,
  installRunnerProgramForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput, chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpProgramTrashChoiceOptionIds } from "../../runtime/corp-program-trash-choice";

const REX = 476;
const RAPTOR = 266;
const CYFERMASTER = 228;
const KRASH = 251;
const WORM = 286;

afterEach(resetResidentPlanPortfolioMemory);

function expectDefenseChoice(
  input: ReturnType<typeof corpInput>,
  decision: ReturnType<typeof chooseCorpAction>,
) {
  const { plan, root, executor, action } = expectCurrentPlanBinding(
    input,
    decision,
    { root: "corp.defend_servers" },
  );
  expect(executor.instanceId).toBe(root.instanceId);
  expect(plan.lane).toBe("plan");
  expect(action.type).toBe("resolve_choice");
  const choice = input.playerView.pendingChoice!;
  expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
  expect(plan.executionOrigin).toMatchObject({
    rootPlanInstanceId: root.instanceId,
    leafPlanInstanceId: executor.instanceId,
    windowId: choice.choiceId,
    stateVersion: input.playerView.stateVersion,
  });
  return action;
}

// Marionette accounts for one lost response in both profiles. Rex adds one in Classic.
it.each([
  ["classic_blind", 2],
  ["modern_open", 1],
] as const)(
  "prices Raptor's native Rex coverage in %s",
  (traceRulesProfile, lostAffordableIce) => {
    const state = choiceState({ rexTraceProfile: traceRulesProfile });
    const input = corpInput(state);
    const rig = input.playerView.opponent.rig!;
    const raptor = rig.find((card) => card.definitionId === RAPTOR)!;
    const choice = input.playerView.pendingChoice!;
    expect(input.playerView.traceRulesProfile).toBe(traceRulesProfile);
    expect(input.playerView.own.credits).toBe(1);
    expect(input.playerView.opponent.credits).toBe(5);
    expect(choice.options).toHaveLength(2);
    expect(
      programTrashCoverageLosses(input, rig).get(raptor.instanceId),
    ).toMatchObject({
      status: "complete",
      lostAffordableIce,
      additionalCredits: 0,
    });

    const decision = chooseCorpAction(input);
    const action = expectDefenseChoice(input, decision);
    if (traceRulesProfile === "classic_blind") {
      expect(selectedTarget(input, decision)).toBe(raptor.instanceId);
      const raptorIds = state.runner.rig.programs.filter(
        (id) => state.cardInstances[id]?.definitionId === RAPTOR &&
          state.cardInstances[id]?.publicInstallation === raptor.instanceId,
      );
      expect(raptorIds).toHaveLength(1);
      const raptorId = raptorIds[0]!;
      expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${raptorId}"`);
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices!,
      });
      if (!applied.ok) throw new Error(applied.error.message);
      expect(applied.state.runner.rig.programs).not.toContain(raptorId);
      expect(applied.state.runner.heap).toContain(raptorId);
      const replay = replayEvents(state, [applied.event]);
      expect(replay.ok).toBe(true);
      expect(hashGameState(replay.state)).toBe(hashGameState(applied.state));
    }
  },
);

it("destroys the sole affordable Wall response and applies the exact Defense choice deterministically", () => {
  const initial = choiceState();
  const input = corpInput(initial);
  const decision = chooseCorpAction(input);
  const worm = input.playerView.opponent.rig!.find(
    (card) => card.definitionId === WORM,
  )!;
  expect(selectedTarget(input, decision)).toBe(worm.instanceId);
  const wormIds = initial.runner.rig.programs.filter(
    (id) => initial.cardInstances[id]?.definitionId === WORM &&
      initial.cardInstances[id]?.publicInstallation === worm.instanceId,
  );
  expect(wormIds).toHaveLength(1);
  const wormId = wormIds[0]!;
  expect(JSON.stringify({view: input.playerView, offers: input.legalActions})).not.toContain(`"${wormId}"`);
  expectDefenseChoice(input, decision);
  if (!decision.actionId || !decision.selectedChoices)
    throw new Error("Expected a bound legal action");
  const result = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: initial.stateVersion,
    idempotencyKey: "trash-target",
    selectedChoices: decision.selectedChoices,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  expect(result.state.runner.rig.programs).not.toContain(wormId);
  expect(result.state.runner.heap).toContain(wormId);
  const replay = replayEvents(
    initial,
    result.state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));
});

it("preserves redundant Wall coverage and instead removes the unique affordable decoder", () => {
  const input = corpInput(choiceState({ dwarf: true, gate: true }));
  expect(selectedTargetDefinition(input, chooseCorpAction(input))).toBe(
    CYFERMASTER,
  );
});

it("recognizes universal replacement cost but prioritizes its unique Sentry coverage", () => {
  const input = corpInput(choiceState({ krash: true }));
  const programs = input.playerView.opponent.rig!;
  const losses = programTrashCoverageLosses(input, programs);
  const worm = programs.find((p) => p.definitionId === WORM)!;
  const krash = programs.find((p) => p.definitionId === KRASH)!;
  expect(losses.get(worm.instanceId)).toMatchObject({
    status: "complete",
    lostAffordableIce: 0,
    additionalCredits: 4,
  });
  expect(losses.get(krash.instanceId)).toMatchObject({
    status: "complete",
    lostAffordableIce: 1,
  });
  expect(selectedTarget(input, chooseCorpAction(input))).toBe(krash.instanceId);
});

it("does not award coverage loss for unrezzed ICE", () => {
  const input = corpInput(choiceState({ unrezzedWall: true }));
  const programs = input.playerView.opponent.rig!;
  const wall = input.playerView.servers.find(s => s.id === "rd")?.ice[0];
  expect(wall).toMatchObject({ definitionId: 450, rezzed: false });
  expect(programs.map(p => p.definitionId)).toEqual([WORM, CYFERMASTER]);
  const losses = programTrashCoverageLosses(input, programs);
  for (const program of programs) {
    expect(losses.get(program.instanceId)).toEqual({
      status: "complete", lostAffordableIce: 0, additionalCredits: 0,
    });
  }
  // With the only Wall unrezzed, these two equally priced breaker
  // targets tie on coverage. Their public reference numbering is not strategy.
  const decision = chooseCorpAction(input);
  expectDefenseChoice(input, decision);
  expect(programs.map(p => p.instanceId)).toContain(selectedTarget(input, decision));
  resetResidentPlanPortfolioMemory();
  expect(selectedTarget(input, chooseCorpAction(input))).toBe(selectedTarget(input, decision));
});

it("does not award coverage loss for a path already unaffordable before the trash", () => {
  const input = corpInput(choiceState({ gate: true, credits: 1 }));
  expect(selectedTargetDefinition(input, chooseCorpAction(input))).toBe(WORM);
});

it("keeps the target unchanged when the public Runner hand count changes", () => {
  const input = corpInput(choiceState());
  const first = selectedTarget(input, chooseCorpAction(input));
  resetResidentPlanPortfolioMemory();
  input.playerView.opponent.handCount = 20;
  expect(selectedTarget(input, chooseCorpAction(input))).toBe(first);
});

it("requires current Engine quotes for known rezzed ICE", () => {
  const input = corpInput(choiceState());
  delete input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!
    .effectiveRunQuote;
  expect(() => chooseCorpAction(input)).toThrow("missing_action_semantics");
});

it("diagnoses a pending Defense program-trash choice without its LegalAction", () => {
  const input = corpInput(choiceState());
  expect(() =>
    corpProgramTrashDefenseSignals({ ...input, legalActions: [] }, []),
  ).toThrow(
    expect.objectContaining({
      code: "missing_action_semantics",
      context: expect.objectContaining({ owner: "rules_contract" }),
    }),
  );
});

it("requires the selected Defense executor instead of ranking targets again in the resolver", () => {
  const input = corpInput(choiceState());
  const action = input.legalActions.find((a) => a.type === "resolve_choice")!;
  const choice = input.playerView.pendingChoice!;
  expect(() =>
    selectedCorpProgramTrashChoiceOptionIds(
      input,
      action,
      choice,
      choice.options,
    ),
  ).toThrow("window_origin_missing");
  chooseCorpAction(input);
  expect(
    selectedCorpProgramTrashChoiceOptionIds(
      input,
      action,
      choice,
      choice.options,
    ),
  ).toHaveLength(1);
  choice.stateVersion--;
  expect(() =>
    selectedCorpProgramTrashChoiceOptionIds(
      input,
      action,
      choice,
      choice.options,
    ),
  ).toThrow("window_origin_missing");
});

function selectedTarget(
  input: ReturnType<typeof corpInput>,
  decision: ReturnType<typeof chooseCorpAction>,
): string {
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1)
    throw new Error("Expected one bound target");
  const id = ids[0];
  return String(
    input.playerView.pendingChoice!.options.find((o) => o.id === id)!.value,
  );
}

function selectedTargetDefinition(
  input: ReturnType<typeof corpInput>,
  decision: ReturnType<typeof chooseCorpAction>,
) {
  const targetId = selectedTarget(input, decision);
  return input.playerView.opponent.rig!.find(
    (card) => card.instanceId === targetId,
  )?.definitionId;
}

function corpInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "normal",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "program-trash-coverage-test",
      side: "corp",
      cards: deckSnapshotCardCountsForTest(state, "corp"),
    },
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
    actionNumber: state.stateVersion,
  });
}

function choiceState(
  options: {
    dwarf?: boolean;
    gate?: boolean;
    krash?: boolean;
    unrezzedWall?: boolean;
    credits?: number;
    rexTraceProfile?: TraceRulesProfile;
  } = {},
): GameState {
  const corp = [87, options.rexTraceProfile ? REX : 450, 459];
  const runner = [286, options.rexTraceProfile ? RAPTOR : 228, 233, 251];
  let state = createGameAfterSetup({
    seed: "program-trash-coverage",
    ...(options.rexTraceProfile
      ? { traceRulesProfile: options.rexTraceProfile }
      : {}),
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        ...corp.map((id) => ({ id, quantity: 1 })),
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
          (c) => !corp.includes(c.id),
        ),
      ],
    },
    runnerDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        ...runner.map((id) => ({ id, quantity: 1 })),
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter(
          (c) => !runner.includes(c.id),
        ),
      ],
    },
  });
  state = applyMatching(state, (a) => a.type === "mandatory_draw");
  const marionette = putCorpIceOnServer(state, "hq", corp[0]!);
  const coverageIce = putCorpIceOnServer(state, "rd", corp[1]!);
  state.cardInstances[coverageIce]!.rezzed = !options.unrezzedWall;
  state.cardInstances[coverageIce]!.faceup = !options.unrezzedWall;
  if (options.gate) {
    const gate = putCorpIceOnServer(state, "archives", corp[2]!);
    state.cardInstances[gate]!.rezzed = true;
    state.cardInstances[gate]!.faceup = true;
  }
  installRunnerProgramForTest(state, runner[0]!);
  installRunnerProgramForTest(state, runner[1]!);
  if (options.dwarf) installRunnerProgramForTest(state, runner[2]!);
  if (options.krash) installRunnerProgramForTest(state, runner[3]!);
  state.runner.credits = options.rexTraceProfile ? 5 : (options.credits ?? 6);
  state.corp.credits = options.rexTraceProfile ? 4 : 20;
  state.corp.clicks = 0;
  state = applyMatching(state, (a) => a.type === "end_turn");
  state = applyMatching(
    state,
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = applyMatching(
    state,
    (a) => a.type === "rez_ice" && a.source === marionette,
  );
  for (let i = 0; !state.pendingChoice && i < 5; i++)
    state = applyMatching(
      state,
      (a) => a.type === "decline_rez" || a.type === "continue_run",
    );
  expect(state.pendingChoice?.source).toContain("trash_installed_program");
  return state;
}

function applyMatching(
  state: GameState,
  matches: (action: LegalAction) => boolean,
): GameState {
  const action = getLegalActions(state, state.activeSide).find(matches);
  if (!action) throw new Error(`No action at ${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `fixture:${state.stateVersion}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
