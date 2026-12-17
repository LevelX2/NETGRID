import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import {
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { currentEncounterRequiresDamagePreservingBreak } from "../../runtime/current-encounter-damage";
import { projectRunnerVisibleIceDamage } from "../../runner-damage-threat-assessment";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 240, quantity: 1 }, // Force Shield: two free net/core prevention.
    { id: 266, quantity: 1 }, // Raptor: native Sentry pump and break.
  ],
};
afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "rip-unpreventable-native",
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  return Object.assign(input, buildAiDecisionInputDto(input));
}

function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}

function perform(state: GameState, predicate: (a: LegalAction) => boolean) {
  const action = getLegalActions(state, state.activeSide).find(predicate);
  if (!action)
    throw Error(`Missing native fixture action at ${state.timingPoint}`);
  return apply(state, action);
}

function encounter(iceDefinitionId: number, gripCount: number) {
  let state = createGameAfterSetup({
    seed: `rip-ai-${iceDefinitionId}`,
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
  });
  state = perform(state, (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  const iceId = moveCorpCardToHq(state, iceDefinitionId);
  state = perform(
    state,
    (a) =>
      a.type === "install_card" &&
      a.source === iceId &&
      a.payload?.serverId === "rd",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  for (const id of [240, 266]) {
    const source = moveRunnerCardToGrip(state, id);
    state = perform(
      state,
      (a) => a.type === "install_card" && a.source === source,
    );
  }
  // Declared opening hand budget. Every later encounter transition is native.
  for (const id of state.runner.grip.splice(gripCount)) {
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
    });
  }
  return encounterIce(state, "rd", iceDefinitionId);
}

it.each([
  { id: 1127, hand: 0, damage: 1, core: 0, damageIndexes: [0] },
  { id: 1113, hand: 1, damage: 2, core: 1, damageIndexes: [1, 2] },
])(
  "preserves $id's unpreventable facts through DTO and chooses native mitigation despite Force Shield",
  ({ id, hand, damage, core, damageIndexes }) => {
    let state = encounter(id, hand);
    const initial = structuredClone(state);
    const opening = inputFor(state);
    expect(opening.playerView.own.freeNetOrCoreDamagePreventionRemaining).toBe(
      2,
    );
    const ice = opening.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    expect(
      ice
        .effectiveRunQuote!.subroutines.filter((s) => s.type === "do_damage")
        .map((s) => s.preventable),
    ).toEqual(damageIndexes.map(() => false));
    expect(
      projectRunnerVisibleIceDamage(opening, [ice], {
        assumeUnbrokenSubroutines: true,
        handCount: 5,
      }),
    ).toMatchObject({ projectedDamage: damage, projectedCoreDamage: core });
    expect(currentEncounterRequiresDamagePreservingBreak(opening, 0)).toBe(
      true,
    );
    const broken = new Set<number>();
    for (
      let step = 0;
      step < 12 && state.run?.phase === "encounter_ice";
      step++
    ) {
      const input = inputFor(state);
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.convert_run_window" },
        route: { actionId: action.actionId, stateVersion: state.stateVersion },
      });
      if (action.type === "break_subroutine")
        broken.add(Number(action.payload?.subroutineIndex));
      state = apply(state, action, decision.selectedChoices);
      expect(state.winner).toBeNull();
    }
    for (const index of damageIndexes) expect(broken.has(index)).toBe(true);
    expect(state.runner.coreDamage).toBe(0);
    expect(state.runner.grip).toHaveLength(hand);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("keeps ordinary preventable RIP damage covered by the same native Force Shield", () => {
  const state = encounter(1119, 0);
  const input = inputFor(state);
  const ice = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
  expect(ice.effectiveRunQuote!.subroutines).toEqual([
    expect.objectContaining({
      type: "do_damage",
      amount: 1,
      preventable: true,
    }),
    expect.objectContaining({
      type: "do_damage",
      amount: 1,
      preventable: true,
    }),
  ]);
  expect(
    projectRunnerVisibleIceDamage(input, [ice], {
      assumeUnbrokenSubroutines: true,
    }),
  ).toMatchObject({ projectedDamage: 0, projectedCoreDamage: 0 });
  expect(currentEncounterRequiresDamagePreservingBreak(input, 0)).toBe(false);
});
