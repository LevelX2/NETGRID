import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { prohibitServerRunsUntilTurnEnd } from "../../../../engine/src/game/run/server-run-start-restrictions";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { validateRunnerProgramSearchPreparationQuote } from "../../actions/runner-program-search-preparation-facts";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
  installRunnerProgramForTest,
  installRunnerProgramCopyForTest,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../../input-dto";
import { runnerProgramSearchStrategyDevelopmentSignals } from "./development-signals";
import { candidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
afterEach(resetResidentPlanPortfolioMemory);
const deck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    { id: 661, quantity: 4 },
    { id: 701, quantity: 4 },
    { id: 710, quantity: 3 },
    { id: 711, quantity: 3 },
    { id: 712, quantity: 3 },
    { id: 717, quantity: 28 },
  ],
};
function fixture(credits = 10, clicks = 4) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "consumable-search-preparation",
      runnerDeck: deck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          { id: 1017, quantity: 3 },
          { id: 588, quantity: 10 },
          { id: 596, quantity: 32 },
        ],
      },
    }),
  );
  for (const id of [...state.runner.grip]) {
    state.runner.grip = state.runner.grip.filter((x) => x !== id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  for (const id of [710, 711, 712]) installRunnerProgramForTest(state, id);
  for (const id of Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === 661,
  )) {
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
    });
  }
  moveRunnerCardCopyToGrip(state, 710);
  // Authored midturn position after three resolved Retinal Scan accesses.
  // Native turn-bound restrictions close runs; gain, draw, installs and end-turn
  // remain untouched. The extra action budget is explicit fixture setup.
  const scans = Object.keys(state.cardInstances).filter(
    (id) => state.cardInstances[id]!.definitionId === 1017,
  );
  for (const [index, serverId] of (
    ["hq", "rd", "archives"] as const
  ).entries()) {
    const source = scans[index]!;
    removeFromAllZones(state, source);
    state.corp.archives.push(source);
    Object.assign(state.cardInstances[source]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
      rezzed: false,
    });
    prohibitServerRunsUntilTurnEnd(state, {
      serverId,
      sourceCardInstanceId: source,
      sourceDefinitionId: 1017,
      sourceAbilityId: "access_effect.0",
    });
  }
  state.runner.credits = credits;
  state.runner.clicks = clicks;
  return state;
}
function input(state: ReturnType<typeof fixture>) {
  const i = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "consumable-search",
      side: "runner",
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
  // Authored policy position: an existing R&D search strategy. All native
  // competitors and the complete 45-card inventories remain available.
  i.ownRunnerStrategicIntent = {
    ...i.ownRunnerStrategicIntent!,
    setupEngine: ["runner.draw_or_search_setup"],
  };
  i.ownStrategicIntentState = {
    ...i.ownStrategicIntentState!,
    targetVector: {
      kind: "central",
      targetId: "rd",
      evidence: ["authored_rd_search_strategy"],
    },
  };
  return i;
}
it("binds a full-Grip consumable search to a native funded target", () => {
  const state = fixture(),
    i = input(state),
    source = i.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        state.cardInstances[a.source]?.definitionId === 661,
    )!;
  expect(i.playerView.own.gripOrHq).toHaveLength(5);
  expect(source.runnerProgramSearchPreparationQuote).toMatchObject({
    complete: true,
    options: expect.arrayContaining([
      expect.objectContaining({
        targetDefinitionId: 701,
        complete: true,
        handCountAfterSearch: 5,
        creditsAfterPreparation: 6,
      }),
    ]),
  });
  const dto = buildAiDecisionInputDto(i);
  expect(
    dto.legalActions.find((a) => a.actionId === source.actionId)
      ?.runnerProgramSearchPreparationQuote,
  ).toEqual(source.runnerProgramSearchPreparationQuote);
  const signals = runnerProgramSearchStrategyDevelopmentSignals(
    i,
    candidates(i),
    i.ownRunnerStrategicIntent!,
    [],
    evaluateRunnerHandDevelopment({
      input: i,
      strategicIntent: i.ownRunnerStrategicIntent!,
    }),
    0,
  );
  expect(
    signals.some((s) => s.programSearchPreparation?.targetDefinitionId === 701),
  ).toBe(true);
  const d = chooseAiAction(i);
  const selected = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(selected.type).toBe("install_card");
  expect(state.cardInstances[selected.source]?.definitionId).toBe(661);
  let current = state;
  const apply = (decision: ReturnType<typeof chooseAiAction>) => {
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    const result = applyAction(current, {
      matchId: current.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: current.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(
      replayEvents(
        current,
        result.state.eventLog.slice(current.eventLog.length),
      ),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
    current = result.state;
  };
  apply(d);
  const searchInput = input(current),
    searchDecision = chooseAiAction(searchInput),
    search = searchInput.legalActions.find(
      (a) => a.actionId === searchDecision.actionId,
    )!;
  expect(search).toMatchObject({
    type: "activated_card_ability",
    source: selected.source,
  });
  apply(searchDecision);
  expect(current.runner.heap).toContain(selected.source);
  const choiceDecision = chooseAiAction(input(current));
  apply(choiceDecision);
  const found = current.runner.grip.find(
    (id) => current.cardInstances[id]!.definitionId === 701,
  )!;
  expect(found).toBeDefined();
  const installInput = input(current),
    installDecision = chooseAiAction(installInput);
  expect(
    installInput.legalActions.find(
      (a) => a.actionId === installDecision.actionId,
    ),
  ).toMatchObject({ type: "install_card", source: found });
  apply(installDecision);
  expect(current.runner.rig.programs).toContain(found);
  expect(current.runner.credits).toBe(6);
  expect(current.runner.clicks).toBe(2);
  expect(current.runner.memoryUsed).toBe(state.runner.memoryUsed + 1);
  const after = input(current);
  expect(
    runnerProgramSearchStrategyDevelopmentSignals(
      after,
      candidates(after),
      after.ownRunnerStrategicIntent!,
      [],
      evaluateRunnerHandDevelopment({
        input: after,
        strategicIntent: after.ownRunnerStrategicIntent!,
      }),
      0,
    ),
  ).toEqual([]);
});
it.each([
  [4, 4],
  [10, 1],
])(
  "does not prepare an unfunded or too-late target (%i credits, %i clicks)",
  (credits, clicks) => {
    const i = input(fixture(credits, clicks));
    expect(
      runnerProgramSearchStrategyDevelopmentSignals(
        i,
        candidates(i),
        i.ownRunnerStrategicIntent!,
        [],
        evaluateRunnerHandDevelopment({
          input: i,
          strategicIntent: i.ownRunnerStrategicIntent!,
        }),
        0,
      ),
    ).toEqual([]);
  },
);

it("keeps preparation facts actor-private and rejects quote drift", () => {
  const state = fixture(),
    i = input(state),
    action = i.legalActions.find((a) => a.runnerProgramSearchPreparationQuote)!;
  for (const side of ["runner", "corp"] as const)
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, side))),
    ).not.toContain("runnerProgramSearchPreparationQuote");
  const original = JSON.stringify(i);
  expect(validateRunnerProgramSearchPreparationQuote(action, 661)).toEqual(
    action.runnerProgramSearchPreparationQuote,
  );
  for (const change of [
    { actionId: "old" },
    { options: [null] },
    { stateVersion: state.stateVersion + 1 },
    { sourceCardInstanceId: "other" },
    { sourceDefinitionId: 701 },
    { capabilityKey: "other" },
    { futureActionId: "invented" },
    {
      options: [
        {
          targetDefinitionId: 588,
          complete: false,
          reason: "target_install_unavailable",
        },
      ],
    },
    {
      options: [
        {
          targetDefinitionId: 701,
          complete: true,
          creditsAfterPreparation: -1,
        },
      ],
    },
    { complete: false, reason: "search_unavailable", options: [] },
  ]) {
    const changed = {
      ...action,
      runnerProgramSearchPreparationQuote: {
        ...action.runnerProgramSearchPreparationQuote!,
        ...change,
      },
    };
    expect(() =>
      buildAiDecisionInputDto({
        ...i,
        legalActions: [changed as typeof action],
      }),
    ).toThrow(PlanResolutionFailure);
  }
  expect(() =>
    validateRunnerProgramSearchPreparationQuote(action, 701),
  ).toThrow();
  expect(JSON.stringify(i)).toBe(original);
});

it.each(["held_target", "no_memory"] as const)(
  "keeps concrete setup boundaries: %s",
  (boundary) => {
    const state = fixture();
    if (boundary === "held_target") moveRunnerCardCopyToGrip(state, 701);
    else {
      installRunnerProgramCopyForTest(state, 710);
      expect(new Set(state.runner.rig.programs).size).toBe(4);
      expect(state.runner.memoryUsed).toBe(4);
    }
    const i = input(state);
    expect(
      runnerProgramSearchStrategyDevelopmentSignals(
        i,
        candidates(i),
        i.ownRunnerStrategicIntent!,
        [],
        evaluateRunnerHandDevelopment({
          input: i,
          strategicIntent: i.ownRunnerStrategicIntent!,
        }),
        0,
      ),
    ).toEqual([]);
  },
);
it("uses the final installation hand fit and ignores Stack order", () => {
  const state = fixture();
  moveRunnerCardCopyToGrip(state, 717);
  const before = hashState(state),
    i = input(state),
    source = i.legalActions.find((a) => a.runnerProgramSearchPreparationQuote)!;
  expect(source.runnerProgramSearchPreparationQuote).toMatchObject({
    complete: true,
    options: expect.arrayContaining([
      expect.objectContaining({
        targetDefinitionId: 701,
        complete: true,
        handCountAfterSearch: 6,
        handCountAfterPreparation: 5,
      }),
    ]),
  });
  expect(
    runnerProgramSearchStrategyDevelopmentSignals(
      i,
      candidates(i),
      i.ownRunnerStrategicIntent!,
      [],
      evaluateRunnerHandDevelopment({
        input: i,
        strategicIntent: i.ownRunnerStrategicIntent!,
      }),
      0,
    ).length,
  ).toBeGreaterThan(0);
  expect(hashState(state)).toBe(before);
  const reordered = structuredClone(state);
  reordered.runner.stack.reverse();
  expect(
    input(reordered).legalActions.find((a) => a.actionId === source.actionId)!
      .runnerProgramSearchPreparationQuote,
  ).toEqual(source.runnerProgramSearchPreparationQuote);
  const text = JSON.stringify(source.runnerProgramSearchPreparationQuote);
  for (const id of state.runner.stack)
    expect(text).not.toContain('"' + id + '"');
});

it.each([4, 5])(
  "preserves the bound post-preparation hand floor %i",
  (floor) => {
    const i = input(fixture());
    const signals = runnerProgramSearchStrategyDevelopmentSignals(
      i,
      candidates(i),
      i.ownRunnerStrategicIntent!,
      [],
      evaluateRunnerHandDevelopment({
        input: i,
        strategicIntent: i.ownRunnerStrategicIntent!,
      }),
      floor,
    );
    expect(signals.length > 0).toBe(floor === 4);
  },
);
