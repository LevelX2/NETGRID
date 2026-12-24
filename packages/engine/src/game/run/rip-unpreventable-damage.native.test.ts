import { describe, expect, it } from "vitest";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  breakCurrentSubroutine,
  drawRunnerCardsForTest,
  emptyRunnerGripForTest,
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function act(
  state: GameState,
  side: Side,
  select: (action: LegalAction) => boolean,
): GameState {
  const next = apply(state, side, select);
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  return next;
}

function runnerReady(
  iceDefinitionId: number,
  installedIds: number[] = [240],
): GameState {
  let state = createGameAfterSetup({
    seed: `rip-unpreventable-${iceDefinitionId}-${installedIds.join("-")}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1113, 1127, 1119, 443].map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[240, 273, 266, 344, 732].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = act(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 40;
  const iceId = moveCorpCardToHq(state, iceDefinitionId);
  state = act(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      action.source === iceId &&
      action.payload?.serverId === "rd" &&
      action.payload?.placement === "ice",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  for (const id of installedIds) {
    const source = moveRunnerCardToGrip(state, id);
    state = act(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === source,
    );
  }
  drawRunnerCardsForTest(state, Math.max(0, 5 - state.runner.grip.length));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}

function encounter(state: GameState, definitionId: number): GameState {
  const next = encounterIce(state, "rd", definitionId);
  expect(next.run?.phase).toBe("encounter_ice");
  const installedIce = state.corp.servers.find(({ id }) => id === "rd")!.ice[0]!;
  expect(next.run?.attackedServerId).toBe("rd");
  expect(next.run?.position).toEqual({ kind: "ice", serverId: "rd", iceIndex: 0 });
  expect(next.run?.encounteredIceId).toBe(installedIce);
  expect(next.cardInstances[installedIce]!.definitionId).toBe(definitionId);
  expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
  return next;
}

function continueEncounter(state: GameState): GameState {
  return act(state, "runner", (action) => action.type === "continue_run");
}

function finishEncounterIfPending(state: GameState): GameState {
  return state.run?.phase === "encounter_ice" && !state.pendingChoice
    ? continueEncounter(state)
    : state;
}

function expectReplay(initial: GameState, state: GameState): void {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
}

function effectsSince(initial: GameState, state: GameState) {
  return state.eventLog
    .slice(initial.eventLog.length)
    .flatMap((event) => event.publicPayload.resolvedEffects ?? []);
}

describe("RIP ICE unpreventable printed damage", () => {
  it("resolves Magnetic Grapple's damage before ending the run with live prevention installed", () => {
    const initial = runnerReady(1127);
    let state = encounter(initial, 1127);
    expect(initial.corp.credits - state.corp.credits).toBe(6);
    const quote = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "rd",
    )!.ice[0]!.effectiveRunQuote!;
    expect(quote.subroutines).toEqual([
      expect.objectContaining({
        type: "do_damage",
        damageType: "net",
        amount: 1,
        preventable: false,
      }),
      expect.objectContaining({ type: "end_the_run" }),
    ]);
    const before = state.runner.grip.length;
    state = continueEncounter(state);
    expect(state.runner.grip).toHaveLength(before - 1);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run).toBeUndefined();
    expect(state.winner).toBeNull();
    expect(state.runner.coreDamage).toBe(0);
    expect(state.runnerTurnFlags?.damagePreventionUsage).toEqual(
      initial.runnerTurnFlags?.damagePreventionUsage,
    );
    expect(
      effectsSince(initial, state).filter(
        (effect) => effect.kind === "resolve_subroutine",
      ),
    ).toEqual([
      expect.objectContaining({
        sourceDefinitionId: 1127,
        subroutineIndex: 0,
        damageType: "net",
        amount: 1,
        preventable: false,
      }),
      expect.objectContaining({
        sourceDefinitionId: 1127,
        subroutineIndex: 1,
        endedRun: true,
      }),
    ]);
    expect(state.randomCounter - initial.randomCounter).toBe(1);
    expectReplay(initial, state);
  });

  it("continues Arena Champion after the Corp's program choice and applies brain and net damage once", () => {
    const initial = runnerReady(1113, [240, 273]);
    const shieldId = initial.runner.rig.programs.find(
      (id) => initial.cardInstances[id]!.definitionId === 273,
    )!;
    const forceShieldId = initial.runner.rig.programs.find(
      (id) => initial.cardInstances[id]!.definitionId === 240,
    )!;
    let state = encounter(initial, 1113);
    expect(initial.corp.credits - state.corp.credits).toBe(9);
    const quote = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "rd",
    )!.ice[0]!.effectiveRunQuote!;
    expect(quote.subroutines.slice(1)).toEqual([
      expect.objectContaining({ damageType: "core", preventable: false }),
      expect.objectContaining({ damageType: "net", preventable: false }),
    ]);
    state = continueEncounter(state);
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      presentationKey: "trash_installed_program",
    });
    expect(state.runner.grip).toHaveLength(initial.runner.grip.length);
    const option = state.pendingChoice!.options.find(
      (entry) => entry.value === shieldId,
    )!;
    state = applyChoice(state, "corp", option.id);
    state = finishEncounterIfPending(state);
    expect(state.runner.rig.programs).toContain(forceShieldId);
    expect(state.runner.rig.programs).not.toContain(shieldId);
    expect(state.runner.heap.filter((id) => id === shieldId)).toHaveLength(1);
    expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 2);
    expect(state.runner.coreDamage).toBe(1);
    expect(getPlayerView(state, "runner").own.maxHandSize).toBe(4);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run?.phase).toBe("movement");
    expect(state.runnerTurnFlags?.damagePreventionUsage).toEqual(
      initial.runnerTurnFlags?.damagePreventionUsage,
    );
    const damageEffects = effectsSince(initial, state).filter(
      (effect) => effect.subroutineType === "do_damage",
    );
    expect(damageEffects).toEqual([
      expect.objectContaining({
        subroutineIndex: 1,
        damageType: "core",
        amount: 1,
        preventable: false,
      }),
      expect.objectContaining({
        subroutineIndex: 2,
        damageType: "net",
        amount: 1,
        preventable: false,
      }),
    ]);
    expect(state.randomCounter - initial.randomCounter).toBe(2);
    expectReplay(initial, state);
  });

  it.each(["draw", "decline"] as const)(
    "resumes after the first-damage reward without repeating unpreventable core damage: %s",
    (decision) => {
      const initial = runnerReady(1113, [240, 273, 732]);
      const shieldId = initial.runner.rig.programs.find(
        (id) => initial.cardInstances[id]!.definitionId === 273,
      )!;
      let state = continueEncounter(encounter(initial, 1113));
      const option = state.pendingChoice!.options.find(
        (entry) => entry.value === shieldId,
      )!;
      state = applyChoice(state, "corp", option.id);
      state = finishEncounterIfPending(state);
      expect(state.pendingChoice?.source).toBe("damage.first_suffered_draw");
      expect(state.run?.resolvedSubroutineIndexes).toEqual([0, 1]);
      expect(state.runner.coreDamage).toBe(1);
      expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 1);
      const suspended = structuredClone(state);
      state = applyChoice(state, "runner", decision);
      state = finishEncounterIfPending(state);
      expect(state.runner.coreDamage).toBe(1);
      expect(state.runner.grip).toHaveLength(
        initial.runner.grip.length - 2 + (decision === "draw" ? 1 : 0),
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(state.pendingFirstDamageRewards).toBeUndefined();
      expect(state.run?.phase).toBe("movement");
      expect(
        effectsSince(initial, state).filter(
          (effect) => effect.subroutineType === "do_damage",
        ),
      ).toEqual([
        expect.objectContaining({
          subroutineIndex: 1,
          damageType: "core",
          preventable: false,
        }),
        expect.objectContaining({
          subroutineIndex: 2,
          damageType: "net",
          preventable: false,
        }),
      ]);
      expect(state.randomCounter - initial.randomCounter).toBe(2);
      expectReplay(initial, state);
      expectReplay(suspended, state);
    },
  );

  it.each([
    { definitionId: 1119, damageType: "net", packets: 2 },
    { definitionId: 443, damageType: "core", packets: 1 },
  ])(
    "still offers and applies the same Force Shield for preventable $damageType damage",
    ({ definitionId, damageType, packets }) => {
      const initial = runnerReady(definitionId);
      let state = continueEncounter(encounter(initial, definitionId));
      for (let index = 0; index < packets; index += 1) {
        expect(state.pendingChoice?.source).toBe(
          "v120.event_modification.prevent",
        );
        expect(state.imminentEvent?.payload.damageType).toBe(damageType);
        expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
        const option = state.pendingChoice!.options.find(
          (entry) => entry.id !== "pass",
        )!;
        expect(option.label).toContain("Force Shield");
        state = applyChoice(state, "runner", option.id);
        state = finishEncounterIfPending(state);
      }
      expect(state.runner.grip).toHaveLength(initial.runner.grip.length);
      expect(state.runner.coreDamage).toBe(0);
      expect(state.pendingChoice).toBeUndefined();
      expect(state.randomCounter).toBe(initial.randomCounter);
      expectReplay(initial, state);
    },
  );

  it("allows a normal sentry breaker to break the unpreventable routine independently", () => {
    const initial = runnerReady(1127, [266]);
    let state = encounter(initial, 1127);
    state = breakCurrentSubroutine(state, 266, 0);
    expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
    state = continueEncounter(state);
    expect(state.runner.grip).toEqual(initial.runner.grip);
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(initial.runner.credits - 3);
    expect(
      effectsSince(initial, state).filter(
        (effect) => effect.kind === "resolve_subroutine",
      ),
    ).toEqual([
      expect.objectContaining({ subroutineIndex: 1, endedRun: true }),
    ]);
    expectReplay(initial, state);
  });

  it("continues Arena Champion when the Runner has no program to trash", () => {
    const initial = runnerReady(1113, []);
    const state = continueEncounter(encounter(initial, 1113));
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 2);
    expect(state.runner.coreDamage).toBe(1);
    expect(effectsSince(initial, state)).toContainEqual(
      expect.objectContaining({
        subroutineType: "trash_installed_program",
        cardsTrashed: 0,
      }),
    );
    expectReplay(initial, state);
  });

  it("retains AP subroutine ignoring while unpreventable net damage still resolves", () => {
    const initial = runnerReady(1113, [344]);
    const state = continueEncounter(encounter(initial, 1113));
    expect(state.runner.grip).toHaveLength(initial.runner.grip.length - 1);
    expect(state.runner.coreDamage).toBe(0);
    expect(
      effectsSince(initial, state).filter(
        (effect) => effect.subroutineType === "do_damage",
      ),
    ).toEqual([
      expect.objectContaining({
        subroutineIndex: 2,
        damageType: "net",
        preventable: false,
      }),
    ]);
    expectReplay(initial, state);
  });

  it.each([
    { definitionId: 1127, lethalIndex: 0, damageType: "net" },
    { definitionId: 1113, lethalIndex: 1, damageType: "core" },
  ])(
    "ends the game on lethal $damageType before later subroutines resolve",
    ({ definitionId, lethalIndex, damageType }) => {
      const initial = runnerReady(definitionId, []);
      emptyRunnerGripForTest(initial);
      const state = continueEncounter(encounter(initial, definitionId));
      expect(state).toMatchObject({
        winner: "corp",
        gameEndReason: "flatline",
        phase: "game_over",
      });
      expect(state.run).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(getLegalActions(state, "runner")).toEqual([]);
      const resolved = effectsSince(initial, state).filter(
        (effect) => effect.kind === "resolve_subroutine",
      );
      expect(resolved).toContainEqual(
        expect.objectContaining({
          subroutineIndex: lethalIndex,
          damageType,
          amount: 1,
          preventable: false,
        }),
      );
      expect(
        resolved.some((effect) => (effect.subroutineIndex ?? -1) > lethalIndex),
      ).toBe(false);
      expectReplay(initial, state);
    },
  );
});
