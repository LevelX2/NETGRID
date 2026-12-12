import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { deckSnapshotCardCountsForTest } from "../../deck-snapshot.test-support";
import { afterEach, expect, it } from "vitest";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import {
  installRunnerProgramForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  putCorpIceOnServer,
  removeEverywhere,
  scoreCorpAgendaForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { buildAiDecisionInput, chooseCorpAction } from "../../index";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { assessCorpEconomyAssetPayback } from "../../corp/economy/economy-asset-payback";

afterEach(() => resetResidentPlanPortfolioMemory());

function expectDefenseChoice(
  input: ReturnType<typeof corpInput>,
  decision: ReturnType<typeof chooseCorpAction>,
) {
  // Delayed success resolves through the window origin without a turn-plan route.
  const plan = decision.decisionDebug!.planFirstDecision!;
  const choice = input.playerView.pendingChoice!;
  const root = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) => p.instanceId === plan.rootPlanInstanceId,
  )!;
  expect(root.moduleId).toBe("corp.defend_servers");
  expect(decision).toMatchObject({
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: { choiceId: choice.choiceId },
  });
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({
    type: "resolve_choice",
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  expect(plan).toMatchObject({
    leafExecutorInstanceId: root.instanceId,
    selectedStep: { planInstanceId: root.instanceId, stepId: choice.choiceId },
    executionOrigin: {
      rootPlanInstanceId: root.instanceId,
      leafPlanInstanceId: root.instanceId,
      windowId: choice.choiceId,
      stateVersion: input.playerView.stateVersion,
    },
  });
}
it.each([
  [1, 449],
  [4, 491],
  [6, 449],
] as const)(
  "compares pure ETR choices against %s remaining runner credits",
  (credits, expected) => {
    let state = choiceState(credits);
    const initial = structuredClone(state);
    const eventStart = state.eventLog.length;
    const input = corpInput(state);
    const decision = chooseCorpAction(input);
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedOptionId(decision),
    )!;
    expect(state.cardInstances[String(option.value)]?.definitionId).toBe(
      expected,
    );
    expectDefenseChoice(input, decision);
    state = applyMatching(
      state,
      (a) => a.actionId === decision.actionId,
      option.id,
    );
    expect(state.run?.encounteredIceId).toBe(option.value);
    const replay = replayEvents(initial, state.eventLog.slice(eventStart));
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
    expect(getPlayerView(initial, "runner").pendingChoice).toBeUndefined();
  },
);

it("binds a delayed R&D success to its source during a physical HQ encounter", () => {
  const state = choiceState(4, 0, false, true, false, "private_ldl");
  const input = corpInput(state);
  const choice = input.playerView.pendingChoice!;
  expect(input.playerView.run).toMatchObject({
    attackedServerId: "hq",
    accessServerOverride: "rd",
    position: { kind: "server", serverId: "hq" },
  });
  const dreff = input.playerView.servers.find((s) => s.id === "rd")!.root[0]!;
  expect(choice.sourceCardInstanceId).toBe(dreff.instanceId);
  expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  const decision = chooseCorpAction(input);
  const selected = choice.options.find(
    (o) => o.id === selectedOptionId(decision),
  )!;
  const quote = JSON.parse(
    String(selected.metadata!.temporaryEncounterBreakQuoteJson),
  );
  expect(quote).toMatchObject({ serverId: "hq", runId: state.run!.runId });
  expectDefenseChoice(input, decision);
  const next = applyMatching(
    state,
    (a) => a.actionId === decision.actionId,
    selected.id,
  );
  expect(next.run?.encounteredIceId).toBe(selected.value);
  const replay = replayEvents(
    state,
    next.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(next));
});

it.each(["source", "fort"])(
  "rejects a foreign delayed-success %s",
  (variant) => {
    const input = corpInput(choiceState(4));
    const choice = input.playerView.pendingChoice!;
    if (variant === "source") choice.sourceCardInstanceId = "foreign-source";
    else {
      const fort = input.playerView.servers.find((s) =>
        s.root.some((c) => c.instanceId === choice.sourceCardInstanceId),
      )!;
      expect(fort.id).not.toBe("rd");
      choice.source = choice.source.replace(":" + fort.id + ":", ":rd:");
    }
    expect(() => chooseCorpAction(input)).toThrow("window_origin_missing");
  },
);

it.each(["missing", "stale", "foreign_run", "malformed"])(
  "rejects a %s temporary break quote",
  (variant) => {
    const input = corpInput(choiceState(4));
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.metadata?.temporaryEncounterBreakQuoteJson !== undefined,
    )!;
    const quote = JSON.parse(
      option.metadata!.temporaryEncounterBreakQuoteJson as string,
    );
    if (variant === "missing")
      delete option.metadata!.temporaryEncounterBreakQuoteJson;
    if (variant === "malformed")
      option.metadata!.temporaryEncounterBreakQuoteJson = "{";
    if (variant === "stale")
      option.metadata!.temporaryEncounterBreakQuoteJson = JSON.stringify({
        ...quote,
        stateVersion: quote.stateVersion - 1,
      });
    if (variant === "foreign_run")
      option.metadata!.temporaryEncounterBreakQuoteJson = JSON.stringify({
        ...quote,
        runId: "other",
      });
    expect(() => chooseCorpAction(input)).toThrow("window_origin_missing");
  },
);

it("does not turn an explicitly unmodeled option into a proven access block", () => {
  const state = choiceState(4);
  const input = corpInput(state);
  const option = input.playerView.pendingChoice!.options.find(
    (o) => state.cardInstances[String(o.value)]?.definitionId === 491,
  )!;
  const quote = JSON.parse(
    option.metadata!.temporaryEncounterBreakQuoteJson as string,
  );
  option.metadata!.temporaryEncounterBreakQuoteJson = JSON.stringify({
    ...quote,
    status: "unmodeled",
    reason: "visible_runner_break_projection_unknown",
  });
  const decision = chooseCorpAction(input);
  expect(selectedIceDefinition(state, decision)).toBe(449);
});

it("does not spend more solely to make an unthreatened fort harder", () => {
  const state = choiceState(4);
  const input = corpInput(state);
  const remote = input.playerView.servers.find((server) => server.id === "r1")!;
  remote.root = remote.root.filter((card) => card.type !== "agenda");
  expect(selectedIceDefinition(state, chooseCorpAction(input))).toBe(449);
});

it("includes current run-only credits in the visible break response", () => {
  const state = choiceState(4, 2);
  const decision = chooseCorpAction(corpInput(state));
  expect(selectedIceDefinition(state, decision)).toBe(449);
});

it("ends a real temporary Asp encounter against the full four-credit runner trace response", () => {
  let state = choiceState(4, 0, false, true, true);
  const initial = structuredClone(state);
  const eventStart = state.eventLog.length;
  const input = corpInput(state);
  const decision = chooseCorpAction(input);
  expect(selectedIceDefinition(state, decision)).toBe(433);
  expectDefenseChoice(input, decision);
  state = applyMatching(
    state,
    (a) => a.actionId === decision.actionId,
    selectedOptionId(decision),
  );
  for (let step = 0; !state.trace && step < 8; step++)
    state = applyMatching(state, (a) => a.type === "continue_run");
  expect(state.trace).toMatchObject({
    traceLimit: 5,
    traceRulesProfile: "modern_open",
  });
  const bid = chooseCorpAction(corpInput(state));
  const zeroBid = state.pendingChoice!.options.find((o) => o.value === 0)!;
  expect(selectedOptionId(bid)).toBe(zeroBid.id);
  state = applyMatching(state, (a) => a.actionId === bid.actionId, zeroBid.id);
  const fullBid = state.pendingChoice!.options.find((o) => o.value === 4)!;
  state = applyMatching(state, (a) => a.type === "resolve_choice", fullBid.id);
  for (let step = 0; state.run && step < 8; step++)
    state = applyMatching(state, (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(0);
  expect(state.corp.credits).toBe(8);
  const replay = replayEvents(initial, state.eventLog.slice(eventStart));
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
});

it("already values a BBS pool more highly behind effective protection", () => {
  const state = choiceState(1);
  delete state.run;
  delete state.pendingChoice;
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.activeSide = "corp";
  state.corp.clicks = 3;
  for (const id of [...state.runner.rig.programs]) {
    removeEverywhere(state, id);
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  state.runner.memoryUsed = 0;
  state.runnerTurnRunHistory = { current: null, previous: [] };
  beginCorpDevelopmentTurn(state);
  const open = corpInput(state);
  const payback = (input: ReturnType<typeof corpInput>) =>
    assessCorpEconomyAssetPayback({
      input,
      serverId: "r1",
      cadence: "finite_pool",
      baselineHorizonTurns: 3,
      finitePoolCredits: 16,
      payoutCreditsPerExecution: 2,
      payoutActionCost: 1,
      setupCreditCost: 0,
      setupActionCost: 1,
    });
  const ice = state.cardInstances[putCorpIceOnServer(state, "r1", 491)]!;
  ice.rezzed = true;
  ice.faceup = true;
  const protectedQuote = payback(corpInput(state))!;
  const openQuote = payback(open)!;
  expect(openQuote.protectionState).toBe("unprotected");
  expect(openQuote.projectedCredits).toBe(4);
  expect(protectedQuote.protectionState).toBe("protected_not_contestable");
  expect(protectedQuote).toMatchObject({
    projectedPayoutsByTurn: [2, 3, 3],
    projectedCredits: 16,
  });
  expect(protectedQuote.projectedNetCredits).toBeGreaterThan(
    openQuote.projectedNetCredits,
  );
});

it.each([true, false])(
  "already converts an available score after the defended run before extra economy (terminal=%s)",
  (terminal) => {
    let state = choiceState(1, 0, true, terminal);
    const decision = chooseCorpAction(corpInput(state));
    state = applyMatching(
      state,
      (a) => a.actionId === decision.actionId,
      selectedOptionId(decision),
    );
    for (let i = 0; state.run && i < 15; i++)
      state = applyMatching(state, (a) => a.type === "continue_run");
    expect(state.run).toBeUndefined();
    state = applyMatching(state, (a) => a.type === "end_turn");
    state = applyMatching(state, (a) => a.type === "mandatory_draw");
    const initial = structuredClone(state);
    const eventStart = state.eventLog.length;
    const bbsActions = getLegalActions(state, "corp").filter(
      (a) =>
        a.source !== undefined &&
        state.cardInstances[a.source]?.definitionId === 521,
    );
    expect(bbsActions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "activated_card_ability",
          payload: expect.objectContaining({
            gainCreditsAmount: 2,
            cardImplementationTakesHostedCredits: true,
          }),
        }),
      ]),
    );
    for (let i = 0; !state.winner && i < 4; i++) {
      const input = corpInput(state);
      const next = chooseCorpAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === next.actionId,
      )!;
      expect(["advance_card", "score_agenda"]).toContain(action.type);
      expect(
        next.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.score_agenda");
      state = applyMatching(state, (a) => a.actionId === next.actionId);
    }
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(
      terminal ? 8 : 5,
    );
    expect(state.winner).toBe(terminal ? "corp" : null);
    const replay = replayEvents(initial, state.eventLog.slice(eventStart));
    expect(replay.ok).toBe(true);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
  },
);

function corpInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "normal",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "dreff-budget-test",
      side: "corp",
      cards: deckSnapshotCardCountsForTest(state, "corp"),
    },
    decisionId: `${state.matchId}:${state.stateVersion}:corp`,
    actionNumber: state.stateVersion,
  });
}

function selectedOptionId(
  decision: ReturnType<typeof chooseCorpAction>,
): string {
  const ids = decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(ids) || ids.length !== 1 || typeof ids[0] !== "string")
    throw new Error("Expected one bound option");
  return ids[0];
}

function selectedIceDefinition(
  state: GameState,
  decision: ReturnType<typeof chooseCorpAction>,
) {
  const selected = state.pendingChoice?.options.find(
    (option) => option.id === selectedOptionId(decision),
  );
  return state.cardInstances[String(selected?.value)]?.definitionId;
}

function choiceState(
  credits: number,
  badPublicity = 0,
  scoring = false,
  terminal = true,
  trace = false,
  runSource: "remote" | "private_ldl" = "remote",
): GameState {
  const corpCards = [
    ...(trace ? [433, 455] : [449, 491]),
    570,
    411,
    66,
    417,
    521,
  ];
  let state = createGameAfterSetup({
    seed: "dreff-visible-budget",
    traceRulesProfile: "modern_open",
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        ...corpCards.map((id) => ({ id, quantity: 1 })),
        ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
          (c) => !corpCards.includes(c.id),
        ),
      ],
    },
    runnerDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        {
          id: trace ? 252 : 251,
          quantity: 1,
        },
        ...(runSource === "private_ldl" ? [{ id: 318, quantity: 1 }] : []),
        ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter(
          (c) =>
            c.id !== (trace ? 252 : 251) &&
            (runSource !== "private_ldl" || c.id !== 318),
        ),
      ],
    },
  });
  state = applyMatching(state, (a) => a.type === "mandatory_draw");
  for (const id of [...state.corp.hq]) {
    removeEverywhere(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  if (runSource === "private_ldl") {
    addRezzedCorpRootForTest(state, 570, "rd", "off_server_success");
    moveRunnerCardToGrip(state, 318);
  } else {
    const dreff = state.cardInstances[putCorpRootInRemote(state, 570)]!;
    dreff.faceup = true;
    dreff.rezzed = true;
  }
  state.cardInstances[putCorpRootInRemote(state, 411)]!.advancementCounters = 1;
  if (scoring) {
    scoreCorpAgendaForTest(state, 66);
    if (terminal) scoreCorpAgendaForTest(state, 417);
    const bbsId = putCorpRootInRemote(state, 521);
    state = applyMatching(
      state,
      (a) => a.type === "rez_card" && a.source === bbsId,
    );
  }
  for (const id of corpCards.slice(0, 2)) moveCorpCardToHq(state, id);
  installRunnerProgramForTest(state, trace ? 252 : 251);
  state.runner.credits = credits;
  state.corp.credits = 10;
  state.corp.clicks = 0;
  const end = chooseCorpAction(corpInput(state));
  expect(
    getLegalActions(state, "corp").find((a) => a.actionId === end.actionId)
      ?.type,
  ).toBe("end_turn");
  state = applyMatching(state, (a) => a.actionId === end.actionId);
  state.corp.badPublicity = badPublicity;
  state = applyMatching(state, (a) =>
    runSource === "private_ldl"
      ? a.type === "play_event" &&
        !!a.source &&
        state.cardInstances[a.source]?.definitionId === 318
      : a.type === "start_run" && a.payload?.serverId === "r1",
  );
  for (let step = 0; !state.pendingChoice && step < 10; step++)
    state = applyMatching(
      state,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  expect(state.pendingChoice?.source).toContain("p3_54.delayed_success");
  return state;
}

function applyMatching(
  state: GameState,
  matches: (action: LegalAction) => boolean,
  optionId?: string,
): GameState {
  const action = getLegalActions(state, state.activeSide).find(matches);
  if (!action) throw new Error(`Missing action at ${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `dreff-test:${state.stateVersion}`,
    ...(optionId
      ? {
          selectedChoices: {
            choiceId: state.pendingChoice?.choiceId,
            selectedOptionIds: [optionId],
          },
        }
      : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
