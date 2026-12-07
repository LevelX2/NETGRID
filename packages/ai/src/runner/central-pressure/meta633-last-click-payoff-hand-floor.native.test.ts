import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  applyAction,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { scoreRunnerAgendaForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";

const cp = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-deep633-last-click-payoff-hand-floor-d53.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
};
afterEach(resetResidentPlanPortfolioMemory);

/** Declared current public board and complete own inventory. Unknown Corp
 * hand/stock cards are neutral controls, not recovered historical identities. */
function position(
  variant: "native" | "at_floor" | "surplus" | "remaining_click" = "native",
) {
  const source = cp.input,
    view = source.playerView,
    deck = source.ownDeckSnapshot!;
  const publicCorp = [
    ...view.servers.flatMap((s) => [...s.ice, ...s.root]),
    ...view.own.scoreArea,
    ...view.opponent.scoreArea,
    ...(view.opponent.discardCards ?? []),
  ];
  const knownDiscards = view.opponent.discardCards ?? [];
  const counts = new Map<number, number>([
    [
      22,
      view.opponent.handCount +
        view.opponent.deckCount +
        view.opponent.discardCount -
        knownDiscards.length,
    ],
  ]);
  for (const card of publicCorp) {
    if (!card.known || !card.definitionId)
      throw Error(
        "The hand-buffer control requires its known public Corp board",
      );
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  }
  const state = createGameAfterSetup({
    seed: "current-last-click-hand-control",
    matchId: source.matchId!,
    agendaPointsToWin: view.agendaPointsToWin,
    traceRulesProfile: view.traceRulesProfile!,
    runnerDeck: {
      id: deck.deckSnapshotId,
      name: "Current hand-buffer control",
      side: "runner",
      identity: view.own.identity.definitionId!,
      cards: deck.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
    },
    corpDeck: {
      id: "declared-hand-buffer-corp",
      name: "Declared public Corp board",
      side: "corp",
      identity: view.opponent.identity.definitionId!,
      cards: [...counts].map(([id, quantity]) => ({ id, quantity })),
    },
  });
  state.stateVersion = view.stateVersion;
  state.turnSerial = view.turnSerial!;
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runnerTurnRunHistory = { current: [], previous: [] };
  const builder = RealEngineFixtureBuilder.forState(state);
  builder
    .withRunnerGripSize(0)
    .withRunnerCredits(view.own.credits)
    .withRunnerClicks(view.own.clicks)
    .withRunnerTags(view.own.tags)
    .withCorpCredits(view.opponent.credits);
  for (const card of view.own.gripOrHq)
    builder.withRunnerCardInGrip(card.definitionId!);
  for (const card of view.own.rig!) {
    if (card.type !== "program")
      throw Error("Explicit installed-card placement required");
    builder.withRunnerProgramInstalled(card.definitionId!);
  }
  for (const card of view.own.heapOrArchives) {
    const id = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === card.definitionId,
    )!;
    if (!id) throw Error("Missing physical public Heap copy");
    removeFromAllZones(state, id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
    state.runner.heap.push(id);
  }
  for (const server of view.servers)
    for (const card of server.ice) {
      if (!card.rezzed)
        throw Error("An explicit unrezzed-ICE control is required");
      builder.withRezzedCorpIceOnServer(server.id, card.definitionId!);
    }
  for (const card of view.own.scoreArea)
    scoreRunnerAgendaForTest(state, card.definitionId!);
  if (view.opponent.scoreArea.length)
    throw Error("Explicit Corp score placement required");
  for (let n = 0; n < view.opponent.discardCount; n++) {
    const definition =
      n < knownDiscards.length ? knownDiscards[n]!.definitionId! : 22;
    const id = [...state.corp.rd, ...state.corp.hq].find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    )!;
    if (!id) throw Error("Missing declared Corp discard control");
    removeFromAllZones(state, id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: n < knownDiscards.length,
      rezzed: false,
    });
    state.corp.archives.push(id);
  }
  builder.withCorpHqSize(view.opponent.handCount);
  state.runner.memoryLimit = view.own.memoryLimit!;
  state.runner.memoryUsed = view.own.memoryUsed!;
  const payoffDefinition = view.own.gripOrHq.find(
    (c) => c.type === "hardware",
  )!.definitionId!;
  if (variant === "surplus" || variant === "at_floor") {
    const extraCount = variant === "surplus" ? 3 : 2;
    const heldDefinitions = new Set(
      view.own.gripOrHq.map((c) => c.definitionId),
    );
    const extras = state.runner.stack
      .filter((id) =>
        heldDefinitions.has(state.cardInstances[id]!.definitionId),
      )
      .slice(0, extraCount);
    expect(extras).toHaveLength(extraCount);
    for (const id of extras) {
      removeFromAllZones(state, id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "grip" },
        faceup: false,
      });
      state.runner.grip.push(id);
    }
  }
  if (variant === "remaining_click") state.runner.clicks += 1;
  beginCorpDevelopmentTurn(state);
  const validation = validateGameState(state);
  if (!validation.ok) throw Error(JSON.stringify(validation.errors));
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: deck,
    difficulty: source.difficulty,
    profileId: source.profileId,
    eventTail: structuredClone(source.eventTail),
  });
  expect(input.playerView.own.agendaPoints).toBe(view.own.agendaPoints);
  const payoff = input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === a.source && c.definitionId === payoffDefinition,
      ),
  );
  expect(payoff.length).toBeGreaterThan(0);
  restoreAiRuntimeCheckpoint(input, deck.deckSnapshotId, cp.runtime);
  return { state, input, payoff };
}
function decide(variant: Parameters<typeof position>[0] = "native") {
  const position_ = position(variant),
    { input } = position_;
  const before = JSON.stringify(input),
    decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan.leafExecutorInstanceId).toBe(
    residentPlanPortfolioSnapshot(input)!.executorInstanceId,
  );
  return { ...position_, decision, action, plan };
}
function execute(result: ReturnType<typeof decide>) {
  let state = result.state;
  const initial = structuredClone(state);
  let decision = result.decision;
  for (let n = 0; n < 4; n++) {
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
    if (!state.pendingChoice) break;
    decision = chooseAiAction(
      buildAiDecisionInput(state, "runner", {
        ownDeckSnapshot: result.input.ownDeckSnapshot!,
        difficulty: result.input.difficulty,
        profileId: result.input.profileId,
      }),
    );
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  }
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error("Hand-buffer replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
  return state;
}

it("retains the built hand buffer below the confirmed floor instead of spending its last-click card on access payoff", () => {
  const result = decide();
  expect(result.input.playerView.own.clicks).toBe(1);
  expect(result.input.playerView.own.gripOrHq.length).toBeLessThan(4);
  expect(result.payoff.some((a) => a.actionId === result.action.actionId)).toBe(
    false,
  );
  expect(
    result.plan.turnPlanning!.consideredLines!.some((l) =>
      result.payoff.some((a) => a.actionId === l.firstActionId),
    ),
  ).toBe(false);
  const after = execute(result);
  expect(after.runner.grip.length).toBeGreaterThanOrEqual(
    result.state.runner.grip.length,
  );
});
it("still installs payoff when five actual hand cards preserve the four-card floor", () => {
  const result = decide("surplus");
  expect(result.input.playerView.own.gripOrHq).toHaveLength(5);
  expect(result.payoff.some((a) => a.actionId === result.action.actionId)).toBe(
    true,
  );
  const after = execute(result);
  expect(after.runner.rig.hardware).toContain(result.action.source);
  expect(after.runner.grip.length).toBeGreaterThanOrEqual(4);
});
it("keeps a hand exactly at the four-card floor intact on the last click", () => {
  const result = decide("at_floor");
  expect(result.input.playerView.own.gripOrHq).toHaveLength(4);
  expect(result.payoff.some((a) => a.actionId === result.action.actionId)).toBe(
    false,
  );
  expect(
    result.plan.turnPlanning!.consideredLines!.some((l) =>
      result.payoff.some((a) => a.actionId === l.firstActionId),
    ),
  ).toBe(false);
  expect(execute(result).runner.grip.length).toBeGreaterThanOrEqual(4);
});
it("retains the existing development horizon when another normal click remains", () => {
  const result = decide("remaining_click");
  expect(result.input.playerView.own.clicks).toBeGreaterThan(1);
  expect(result.payoff.some((a) => a.actionId === result.action.actionId)).toBe(
    true,
  );
  const after = execute(result);
  expect(after.runner.rig.hardware).toContain(result.action.source);
  expect(after.runner.clicks).toBeGreaterThan(0);
});
