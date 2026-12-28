import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  validateGameState,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { ORIGINALSET_DEFAULT_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  buildAiDecisionInput,
  buildAiDecisionInputDto,
  chooseAiAction,
} from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildRunnerShellTradersPipelineSignals } from "./shell-traders-plan-signals";
import {
  sanitizeShellHardwareQuotes,
  shellPreparedMemoryBenefit,
} from "./shell-traders-hardware";
import {
  exactShellTradersStartTurnAction,
  type ShellTradersStartTurnState,
} from "./shell-traders-start-turn";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { assessShellTradersAccess } from "./shell-traders-access";
import { readFileSync } from "node:fs";

const runnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: 388, quantity: 1 },
    { id: 233, quantity: 1 },
    { id: 228, quantity: 1 },
    { id: 235, quantity: 1 },
    { id: 356, quantity: 1 },
    { id: 257, quantity: 1 },
    { id: 274, quantity: 1 },
    { id: 351, quantity: 1 },
    { id: 595, quantity: 5 },
  ],
};
const snapshot = {
  side: "runner" as const,
  deckSnapshotId: "shell-owner-regressions",
  cards: runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
};
afterEach(resetResidentPlanPortfolioMemory);

function take(
  state: GameState,
  actionId: string,
  selectedChoices?: Record<string, unknown>,
) {
  const action = getLegalActions(state, state.activeSide).find(
    (a) => a.actionId === actionId,
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
function prepare(state: GameState, definition: number, counters: number) {
  const action = getLegalActions(state, "runner").find(
    (a) =>
      a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      a.payload.targetCardDefinitionId === definition,
  )!;
  const next = take(state, action.actionId);
  const target = next.specialZones!.setAside.find(
    (id) => next.cardInstances[id]!.definitionId === definition,
  )!;
  // Controlled countdown position. The preparation itself uses its native action.
  next.cardInstances[target]!.counters = { shell: counters };
  return next;
}
function native(theorem = false) {
  const corpDeck = {
    ...ORIGINALSET_DEFAULT_DECKS.corp,
    cards: [
      ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
        (c) => ![8, 491].includes(c.id),
      ),
      { id: 8, quantity: 1 },
      { id: 491, quantity: 1 },
    ],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "shell-owner-regressions",
      runnerDeck,
      corpDeck,
    }),
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerResourceInstalled(388)
    .withRunnerProgramInstalled(233)
    .withRunnerProgramInstalled(228)
    .withRunnerCardInGrip(235)
    .withRunnerCardInGrip(356)
    .withRunnerCredits(20)
    .withRunnerClicks(4);
  state.runner.memoryUsed = 2;
  if (theorem) {
    builder.withCorpHqSize(0).withCorpCardInHq(8);
    for (const type of ["start_run", "access_card", "steal_agenda"]) {
      const action = getLegalActions(state, "runner").find(
        (a) =>
          a.type === type &&
          (type !== "start_run" || a.payload?.serverId === "hq"),
      )!;
      state = take(state, action.actionId);
    }
  } else state.runner.memoryLimit = 2;
  state = prepare(prepare(state, 235, 1), 356, 1);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
function decision(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: snapshot,
  });
  return { input, chosen: chooseAiAction(input) };
}
function startTurn(state: GameState) {
  let next = state;
  while (
    !next.pendingChoice?.source.startsWith("runner_start.delayed_install:")
  ) {
    const actions = getLegalActions(next, next.activeSide);
    const action =
      actions.find((a) => a.type === "end_turn") ??
      actions.find((a) => a.type === "mandatory_draw") ??
      actions.find((a) => a.type === "resolve_choice");
    if (!action) throw Error("Missing native turn continuation");
    const choice = next.pendingChoice;
    next = take(
      next,
      action.actionId,
      choice
        ? {
            choiceId: choice.choiceId,
            selectedOptionIds: choice.options
              .filter((o) => o.selectable !== false)
              .slice(0, choice.minSelections)
              .map((o) => o.id),
          }
        : undefined,
    );
  }
  return next;
}

describe("Shell Traders native owner regressions", () => {
  function stagedMode(ice: number, credits: number) {
    const deck = {
      ...runnerDeck,
      cards: [...runnerDeck.cards, { id: 150, quantity: 1 }],
    };
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "delayed-subtype-" + ice,
        runnerDeck: deck,
        corpDeck: {
          ...ORIGINALSET_DEFAULT_DECKS.corp,
          cards: [
            ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter((c) => c.id !== ice),
            { id: ice, quantity: 1 },
          ],
        },
      }),
    );
    RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerResourceInstalled(388)
      .withRunnerCardInGrip(150)
      .withRunnerCredits(credits)
      .withRunnerClicks(4)
      .withRezzedCorpIceOnServer("rd", ice);
    state = prepare(state, 150, 3);
    const ownDeckSnapshot = {
      ...snapshot,
      deckSnapshotId: "delayed-subtype-" + ice,
      cards: [...snapshot.cards, { cardId: 150, quantity: 1 }],
    };
    function input(s: GameState) {
      return buildAiDecisionInput(s, "runner", { ownDeckSnapshot });
    }
    return { state, input };
  }

  it.each([
    [478, "code_gate"],
    [435, "sentry"],
  ] as const)(
    "chooses a matching initial subtype for public ICE %i",
    (ice, mode) => {
      const prepared = stagedMode(ice, 10);
      let state = prepared.state;
      const target = state.specialZones!.setAside[0]!;
      for (let n = 0; n < 3; n++) {
        const action = getLegalActions(state, "runner").find(
          (a) =>
            a.payload?.delayedInstallAbility === "remove_shell_counter" &&
            a.payload.targetCardId === target,
        )!;
        state = take(state, action.actionId);
      }
      const input = prepared.input(state);
      const selected = chooseAiAction(input);
      expect(
        selected.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("runner.shell_traders_pipeline");
      if (!selected.actionId)
        throw Error("Missing delayed installation action");
      const final = take(state, selected.actionId, selected.selectedChoices);
      expect(final.cardInstances[target]!.selectedSubtype).toBe(mode);
      expect(final.runner.credits).toBe(7);
      expect(final.runner.clicks).toBe(3);
      expect(validateGameState(final).ok).toBe(true);
    },
  );

  it("funds three Shell counters and Scramble at five credits, without paying a later mode switch", () => {
    const prepared = stagedMode(478, 5);
    const input = prepared.input(prepared.state);
    const action = input.legalActions.find(
      (a) => a.payload?.delayedInstallAbility === "remove_shell_counter",
    )!;
    const source = action.source,
      target = action.payload?.targetCardId;
    if (!source || typeof target !== "string")
      throw Error("Missing prepared breaker");
    const assess = () => assessShellTradersAccess(input, source, target, "rd");
    expect(assess()).toMatchObject({
      status: "funded",
      requiredCredits: 5,
      completionCredits: 3,
      knownPathCost: 2,
      requiredClicks: 1,
    });
    input.playerView.own.credits = 4;
    expect(assess().status).toBe("blocked");
    input.playerView.own.credits = 5;
    const ice = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    delete ice.effectiveRunQuote;
    expect(assess().status).toBe("unknown");
  });

  it("uses the installed agenda's effective MU when resolving delayed installation", () => {
    let state = native(true);
    const initial = state;
    const action = getLegalActions(state, "runner").find(
      (a) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        a.payload.targetCardDefinitionId === 235,
    )!;
    state = take(state, action.actionId); // Controlled Engine continuation, independent of the start choice.
    const theorem = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 8,
    )!;
    const choice = state.pendingChoice!;
    const resolve = getLegalActions(state, "runner").find(
      (a) => a.type === "resolve_choice",
    )!;
    const end = take(state, resolve.actionId, {
      choiceId: choice.choiceId,
      selectedOptionIds: [`card_${theorem}`],
    });
    expect(
      end.runner.rig.programs.map((id) => end.cardInstances[id]!.definitionId),
    ).toEqual(expect.arrayContaining([233, 228, 235]));
    expect(end.runner.memoryUsed).toBe(3);
    expect(end.pendingChoice).toBeUndefined();
    const replay = replayEvents(
      initial,
      end.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Shell MU replay failed");
    expect(hashGameState(replay.state)).toBe(hashGameState(end));
  });

  it("binds the start choice to the pipeline and completes memory before sacrificing a unique breaker", () => {
    const start = startTurn(native(true));
    const { input, chosen } = decision(start);
    const chip = input.playerView.specialZones!.setAside.find(
      (c) => c.definitionId === 356,
    )!;
    expect(chosen.selectedChoices?.selectedOptionIds).toEqual([
      `card_${chip.instanceId}`,
    ]);
    const plan = chosen.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("runner.shell_traders_pipeline");
    expect(plan.executionOrigin?.leafPlanInstanceId).toBe(
      plan.leafExecutorInstanceId,
    );
    const end = take(start, chosen.actionId!, chosen.selectedChoices);
    expect(end.runner.rig.hardware).toContain(chip.instanceId);
    expect(
      end.runner.rig.programs.map((id) => end.cardInstances[id]!.definitionId),
    ).toEqual(expect.arrayContaining([233, 228, 8]));
    expect(getPlayerView(end, "runner").own.memoryLimit).toBe(7);
  });

  it("admits and executes paid prepared memory when it removes the current pipeline deficit", () => {
    const state = native();
    const beforeHash = hashGameState(state);
    const { input, chosen } = decision(state);
    expect(hashGameState(state)).toBe(beforeHash);
    const planner = chosen.decisionDebug!.planFirstDecision!.turnPlanning!;
    const head = planner.heads.find(
      (h) => h.actionId === chosen.actionId && h.selectedInLine,
    )!;
    const line = planner.consideredLines!.find(
      (l) => l.lineId === planner.selectedLine.lineId,
    )!;
    expect(line.evaluationValues.flexibility).toBe(
      head.assessment!.withinClassValue,
    );
    const chip = input.playerView.specialZones!.setAside.find(
      (c) => c.definitionId === 356,
    )!;
    const action = input.legalActions.find(
      (a) => a.actionId === chosen.actionId,
    )!;
    expect(action.payload?.targetCardId).toBe(chip.instanceId);
    expect(
      chosen.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("runner.shell_traders_pipeline");
    const end = take(state, action.actionId, chosen.selectedChoices);
    expect(end.runner.credits).toBe(state.runner.credits - 1);
    expect(end.runner.clicks).toBe(state.runner.clicks);
    expect(getPlayerView(end, "runner").own.memoryLimit).toBe(5);
    expect(end.runner.rig.programs).toEqual(state.runner.rig.programs);
  });

  it("keeps a prepared capacity completion held when the rig already has enough free MU", () => {
    const state = native();
    state.runner.memoryLimit = 4;
    const { input, chosen } = decision(state);
    const chip = input.legalActions.find(
      (a) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        a.payload.targetCardDefinitionId === 356,
    )!;
    expect(
      chosen.decisionDebug!.planFirstDecision!.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: chip.actionId,
        ownerModuleId: "runner.shell_traders_pipeline",
        disposition: "explicitly_nonproductive",
      }),
    );
  });

  it("lets a current P2 tag clear interrupt optional paid capacity setup", () => {
    const state = native();
    state.runner.tags = 1;
    const { input, chosen } = decision(state);
    expect(
      input.legalActions.find((a) => a.actionId === chosen.actionId)?.type,
    ).toBe("remove_tag");
  });

  it("evaluates prepared access hardware through the shared card-purpose owner", () => {
    let state = native();
    state.runner.clicks = 2;
    RealEngineFixtureBuilder.forState(state).withRunnerCardInGrip(351);
    state = prepare(state, 351, 1);
    const { input, chosen } = decision(state);
    const action = input.legalActions.find(
      (a) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        a.payload.targetCardDefinitionId === 351,
    )!;
    const planner = chosen.decisionDebug!.planFirstDecision!.turnPlanning!;
    expect(
      planner.heads.some(
        (h) =>
          h.moduleId === "runner.shell_traders_pipeline" &&
          h.actionId === action.actionId,
      ),
    ).toBe(true);
    expect(
      chosen.decisionDebug!.planFirstDecision!.dispositions.some(
        (d) =>
          d.actionId === action.actionId &&
          d.disposition === "explicitly_nonproductive",
      ),
    ).toBe(false);
  });

  it("rejects stale/foreign hardware facts and start-choice bindings", () => {
    const start = startTurn(native(true));
    const { input, chosen } = decision(start);
    const quotes = input.runnerDelayedInstallHardwareQuotes!;
    expect(quotes).toHaveLength(1);
    for (const change of [
      { stateVersion: input.playerView.stateVersion - 1 },
      { sourceCardInstanceId: "different-source" },
      { targetCardInstanceId: "different-target" },
      { optionId: "different-option" },
      { memoryLimitAfter: Infinity },
    ])
      expect(() =>
        sanitizeShellHardwareQuotes(input, [{ ...quotes[0]!, ...change }]),
      ).toThrow();
    const unrelated = {
      ...input.legalActions[0]!,
      actionId: "unrelated-action",
      type: "gain_credit" as const,
    };
    expect(() =>
      sanitizeShellHardwareQuotes(
        { ...input, legalActions: [...input.legalActions, unrelated] },
        [{ ...quotes[0]!, actionId: unrelated.actionId }],
      ),
    ).toThrow();
    const roundtrip = buildAiDecisionInputDto(input);
    expect(roundtrip.runnerDelayedInstallHardwareQuotes).toEqual(quotes);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const binding = portfolio.instances.find(
      (p) => p.instanceId === portfolio.executorInstanceId,
    )!.moduleState as ShellTradersStartTurnState;
    expect(exactShellTradersStartTurnAction(input, binding)?.actionId).toBe(
      chosen.actionId,
    );
    expect(
      exactShellTradersStartTurnAction(input, {
        ...binding,
        stateVersion: binding.stateVersion - 1,
      }),
    ).toBeUndefined();
    expect(
      exactShellTradersStartTurnAction(input, {
        ...binding,
        targetCardInstanceId: "different-target",
      }),
    ).toBeUndefined();
    for (const side of ["runner", "corp"] as const)
      expect(getPlayerView(start, side)).not.toHaveProperty(
        "runnerDelayedInstallHardwareQuotes",
      );
  });

  it("requires complete native capacity facts for a concrete prepared memory deficit", () => {
    const { input } = decision(native());
    const chip = input.playerView.specialZones!.setAside.find(
      (c) => c.definitionId === 356,
    )!;
    const quote = input.runnerDelayedInstallHardwareQuotes![0]!;
    expect(shellPreparedMemoryBenefit(input, chip, quote.actionId)).toBe(1);
    expect(() =>
      shellPreparedMemoryBenefit(
        { ...input, runnerDelayedInstallHardwareQuotes: [] },
        chip,
        quote.actionId,
      ),
    ).toThrow(/invalid_player_view_card_projection/);
    const boundary = {
      ...input,
      runnerDelayedInstallHardwareQuotes: [
        { ...quote, outcome: "boundary" as const },
      ],
    };
    expect(shellPreparedMemoryBenefit(boundary, chip, quote.actionId)).toBe(0);
    const missingMemory = structuredClone(input);
    delete missingMemory.playerView.own.memoryUsed;
    expect(() =>
      shellPreparedMemoryBenefit(missingMemory, chip, quote.actionId),
    ).toThrow(/invalid_player_view_card_projection/);
  });

  it("does not reserve all backlog MU against a funded one-program installation", () => {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: "shell-backlog",
        runnerDeck,
        corpDeck: {
          ...ORIGINALSET_DEFAULT_DECKS.corp,
          cards: [
            ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter((c) => c.id !== 491),
            { id: 491, quantity: 1 },
          ],
        },
      }),
    );
    const builder = RealEngineFixtureBuilder.forState(state)
      .withRunnerGripSize(0)
      .withRunnerResourceInstalled(388)
      .withRunnerCredits(20)
      .withRunnerClicks(4)
      .withRezzedCorpIceOnServer("hq", 491);
    for (const id of [233, 257, 274]) builder.withRunnerCardInGrip(id);
    for (const id of [233, 257, 274])
      state = prepare(state, id, id === 233 ? 1 : 3);
    const input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: snapshot,
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "runner",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        input.playerView.own.rig!.map((c) => [c.instanceId, c.definitionId!]),
      ),
    });
    const gap = {
      gapId: "wall",
      requiredRole: "breaker_wall" as const,
      priorityClass: "P4" as const,
      targetServerId: "hq",
      evidenceCode: "known_hq_wall",
      deckHasAnswer: true,
      answerInHand: false,
      fundingActionIds: [],
      directSearchActionIds: [],
      searchEngineSetupActionIds: [],
      drawForAnswerActionIds: [],
    };
    const generic = {
      ...gap,
      gapId: "generic",
      priorityClass: "P2" as const,
    };
    const { targetServerId: _server, ...withoutServer } = generic;
    const evaluate = (
      coverageGaps: Parameters<
        typeof buildRunnerShellTradersPipelineSignals
      >[0]["coverageGaps"],
    ) =>
      buildRunnerShellTradersPipelineSignals({
        input,
        candidates,
        coverageGaps,
        handDevelopment: [],
      }).find((s) => s.targetDefinitionId === 233)!;
    const signal = evaluate([gap]);
    expect(evaluate([withoutServer]).phase).toBe("hold");
    for (const gaps of [
      [withoutServer, gap],
      [gap, withoutServer],
    ]) {
      const alternative = evaluate(gaps);
      expect(alternative.phase).toBe("progress");
      expect(alternative.coverageBinding?.gapId).toBe(gap.gapId);
      expect(alternative.actionIds).toEqual(signal.actionIds);
    }
    expect(signal.accessAssessment?.status).toBe("funded");
    expect(signal.phase).toBe("progress");
    const end = take(state, signal.actionIds[0]!);
    expect(end.runner.memoryUsed).toBe(1);
    expect(end.runner.heap).toEqual([]);
  });

  it("retains a funded witness with ten prepared breakers", () => {
    const capture = JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-e553-d147-replay.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input = capture.input;
    input.playerView.own.credits = 100;
    input.playerView.own.memoryLimit = 30;
    const cards = input.playerView.specialZones.setAside.filter(
      (c: { definitionId: number }) => [228, 235].includes(c.definitionId),
    );
    const actions = input.legalActions.filter(
      (a: { payload?: Record<string, unknown> }) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        cards.some(
          (c: { instanceId: string }) =>
            c.instanceId === a.payload!.targetCardId,
        ),
    );
    // Controlled larger PlayerView. Every duplicate retains the source's native quote.
    for (let i = 2; i < 10; i++) {
      const card = {
        ...structuredClone(cards[i % 2]),
        instanceId: `extra-${i}`,
      };
      const action = structuredClone(actions[i % 2]);
      action.actionId = `extra-action-${i}`;
      action.payload.targetCardId = card.instanceId;
      input.playerView.specialZones.setAside.push(card);
      input.legalActions.push(action);
    }
    const result = assessShellTradersAccess(input, "c2e9", "c1ep", "r1");
    expect(result.status).toBe("funded");
    expect(result.requiredCredits).toBeLessThanOrEqual(100);
  });
});
