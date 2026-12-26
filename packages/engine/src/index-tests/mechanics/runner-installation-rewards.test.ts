import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { runnerInstallationRewardFixture } from "../../test-fixtures/runner-installation-reward-fixture";
import { nextRunnerTurn } from "../../test-fixtures/program-reserve-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import * as registry from "../../card-implementations/registry";
import { captureRunnerInstallationOrigin } from "../../game/install/runner-installation-origin";
import { recordRunnerReinstallation } from "../../mechanics/runner-installation-history";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { startRunnerTurn } from "../../game/engine-runtime-internal/runtime-port-bindings";
afterEach(() => vi.restoreAllMocks());

it.each([
  ["draw", "draw", 2],
  ["decline", "draw", 1],
  ["decline", "decline", 0],
] as const)(
  "binds the shared first completed event and independent copies (%s/%s)",
  (first, second, count) => {
    const f = runnerInstallationRewardFixture();
    const initial = structuredClone(f.state);
    const grip = f.state.runner.grip.length;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
    expect(state.firstRunnerReinstallationThisTurn).toMatchObject({
      origin: "spare_parts",
      targetCardId: f.target,
    });
    expect(state.pendingChoice?.source).toBe(
      "installation.first_reinstallation_draw",
    );
    expect(state.runner.rig.programs).toContain(f.target);
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    const source = state.pendingChoice!.sourceCardInstanceId;
    state = applyChoice(state, "runner", first);
    expect(state.pendingChoice!.sourceCardInstanceId).not.toBe(source);
    state = applyChoice(state, "runner", second);
    expect(state.runner.grip).toHaveLength(grip + count);
    expect(state.pendingRunnerInstallationRewards).toBeUndefined();
    const later = moveRunnerCardCopyToGrip(state, 1228);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === later,
    );
    expect(state.pendingChoice).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    // Replay the complete action-only segment before the fixture's explicit hand move.
    const end = state.eventLog.slice(initial.eventLog.length, -1);
    const replay = replayEvents(initial, end);
    expect(replay.ok).toBe(true);
    const actual = applyChoice(
      applyChoice(
        apply(
          initial,
          "runner",
          (a) => a.type === "install_card" && a.source === f.target,
        ),
        "runner",
        first,
      ),
      "runner",
      second,
    );
    expect(replay.actualFinalStateHash).toBe(hashState(actual));
    for (const side of ["corp", "runner"] as const) {
      const events = JSON.stringify(getPlayerView(actual, side).publicEvents);
      for (const id of actual.runner.grip.filter(
        (id) => !initial.runner.grip.includes(id),
      ))
        expect(events).not.toContain(id);
    }
  },
);

it("does not grant a late or reactivated source a new first event; next turn resets the receipt", () => {
  const f = runnerInstallationRewardFixture(0);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.target,
  );
  expect(state.firstRunnerReinstallationThisTurn?.targetCardId).toBe(f.target);
  const source = moveRunnerCardCopyToGrip(state, 1228);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  expect(state.pendingChoice).toBeUndefined();
  state = nextRunnerTurn(state);
  expect(state.turnSerial).not.toBe(
    state.firstRunnerReinstallationThisTurn?.turnSerial,
  );
});

it("retains the spare-part origin through paid MU replacement including removal of its carrier", () => {
  const f = runnerInstallationRewardFixture(1, false, 227);
  for (const [id, card] of Object.entries(f.state.cardInstances).filter(
    ([id, c]) => c.definitionId === 220 && id !== f.target,
  )) {
    if (f.state.runner.rig.programs.length >= 4) break;
    removeFromAllZones(f.state, id);
    f.state.runner.rig.programs.push(id);
    Object.assign(card, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
  }
  f.state.runner.memoryUsed = 4;
  const initial = structuredClone(f.state);
  const pendingInstall = getLegalActions(f.state, "runner").find(
    (a) =>
      a.type === "install_card" &&
      a.source === f.target &&
      a.payload?.runnerProgramTrashBeforeInstall === true,
  )!;
  expect(pendingInstall.runnerInstallationRewardQuote).toMatchObject({
    complete: false,
    reason: "installation_response_required",
  });
  expect(pendingInstall.runnerInstallationRewardQuote).not.toHaveProperty(
    "options",
  );
  let state = apply(
    f.state,
    "runner",
    (a) => a.actionId === pendingInstall.actionId,
  );
  expect(state.firstRunnerReinstallationThisTurn).toBeUndefined();
  state = applyChoice(state, "runner", `card_${f.source}`);
  expect(state.runner.heap).toContain(f.source);
  expect(state.runner.rig.programs).toContain(f.target);
  expect(state.firstRunnerReinstallationThisTurn?.origin).toBe("spare_parts");
  expect(state.runner.credits).toBe(initial.runner.credits - 5);
  state = applyChoice(state, "runner", "draw");
  expect(
    replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});

it.each([1, 3])(
  "uses amount %i through quote, choice and nested replacement, with replay",
  (amount) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = original(id);
        return id === 1228
          ? {
              ...rule!,
              runnerInstallationReward: {
                ...rule!.runnerInstallationReward!,
                effect: { kind: "draw_cards", amount },
              },
            }
          : rule;
      },
    );
    const f = runnerInstallationRewardFixture(2, true);
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "runner"))),
    ).not.toContain("runnerInstallationRewardQuote");
    const quote = getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === f.target,
    )!.runnerInstallationRewardQuote!;
    expect(quote).toMatchObject({
      complete: true,
      mode: "qualifying_install",
      stateVersion: f.state.stateVersion,
    });
    if (!quote.complete) throw Error("missing_complete_quote");
    expect(quote.options).toHaveLength(2);
    for (const option of quote.options)
      expect(option).toMatchObject({
        amount,
        origin: "spare_parts",
        creditsAfterInstall: f.state.runner.credits,
        draw: {
          projectedGrossDrawCount: amount + 1,
          projectedNetHandDelta: amount,
        },
      });
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
    const sources = [...f.sources].sort();
    for (let copy = 0; copy < 2; copy++) {
      expect(state.pendingChoice?.sourceCardInstanceId).toBe(sources[copy]);
      expect(state.pendingChoice?.options[0]?.metadata?.amount).toBe(amount);
      state = applyChoice(state, "runner", "draw");
      expect(state.pendingChoice?.source).toContain("crash");
      const rewards = state.pendingRunnerInstallationRewards!;
      expect(rewards.drawing?.sourceCardId).toBe(sources[copy]);
      expect(rewards.remaining.map(r => r.sourceCardId)).toEqual(sources.slice(copy + 1));
      expect(state.pendingNormalMaintenanceRewards).toBeUndefined();
      expect(validateGameState(state).errors).toEqual([]);
      state = JSON.parse(JSON.stringify(state));
      state = applyChoice(
        state,
        "runner",
        state.pendingChoice!.options.find((o) =>
          String(o.id).startsWith("top_"),
        )!.id,
      );
    }
    expect(state.runner.grip).toHaveLength(
      initial.runner.grip.length + amount * 2,
    );
    expect(state.pendingRunnerInstallationRewards).toBeUndefined();
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

it("rejects stale and unaffordable installation without consuming the event", () => {
  const f = runnerInstallationRewardFixture(1, false, 227);
  const action = getLegalActions(f.state, "runner").find(
    (a) => a.type === "install_card" && a.source === f.target,
  )!;
  const result = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion - 1,
  });
  expect(result.ok).toBe(false);
  expect(hashState(result.state)).toBe(hashState(f.state));
  f.state.runner.credits = 0;
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "install_card" && a.source === f.target,
    ),
  ).toBe(false);
  expect(f.state.firstRunnerReinstallationThisTurn).toBeUndefined();
});

it.each(["heap", "stack"] as const)(
  "uses the native free search/install path from %s, then the shared first-event group",
  (zone) => {
    const f = runnerInstallationRewardFixture(1, false, 220, [
      { id: 322, quantity: 1 },
    ]);
    const event = moveRunnerCardCopyToGrip(f.state, 322);
    const target = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 220 && c.instanceId !== f.target,
    )!.instanceId;
    removeFromAllZones(f.state, target);
    f.state.runner[zone].push(target);
    f.state.cardInstances[target]!.zone = { side: "runner", zone };
    const initial = structuredClone(f.state);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    state = applyChoice(state, "runner", `source_${zone}`);
    state = applyChoice(state, "runner", `card_${target}`);
    expect(state.runner.rig.programs).toContain(target);
    if (zone === "heap") {
      expect(state.firstRunnerReinstallationThisTurn?.origin).toBe("heap");
      state = applyChoice(state, "runner", "decline");
    } else {
      expect(state.firstRunnerReinstallationThisTurn).toBeUndefined();
    }
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
    if (zone === "heap") expect(state.pendingChoice).toBeUndefined();
    else state = applyChoice(state, "runner", "draw");
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

it("binds immediate origins and both card types at the shared completion owner, including turn-start and opposing-turn boundaries", () => {
  const f = runnerInstallationRewardFixture(1, false, 220, [
    { id: 340, quantity: 1 },
    { id: 1238, quantity: 1 },
  ]);
  const hardwareSource = moveRunnerCardCopyToGrip(f.state, 1238);
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === hardwareSource,
  );
  for (const definitionId of [220, 340])
    for (const originKind of [
      "heap",
      "spare_parts",
      "grip",
      "unbound_set_aside",
    ] as const)
      for (const turn of ["runner_start", "runner_main", "corp"] as const) {
        const state = structuredClone(f.state);
        const target =
          definitionId === 220
            ? f.target
            : Object.values(state.cardInstances).find(
                (c) => c.definitionId === definitionId,
              )!.instanceId;
        const card = state.cardInstances[target]!;
        const binding = { ...state.cardInstances[f.target]!.programReserve! };
        removeFromAllZones(state, target);
        delete card.programReserve;
        if (originKind === "heap" || originKind === "grip") {
          state.runner[originKind].push(target);
          card.zone = { side: "runner", zone: originKind };
        } else {
          state.specialZones!.setAside.push(target);
          card.zone = {
            side: "special",
            zone: "set_aside",
            visibility: "public",
          };
          card.faceup = true;
          card.rezzed = false;
          if (originKind === "spare_parts")
            card.programReserve = {
              ...binding,
              sourceCardId:
                definitionId === 340 ? hardwareSource : binding.sourceCardId,
            };
        }
        if (turn === "corp") state.runnerTurnRunHistory!.current = null;
        if (turn === "runner_start") startRunnerTurn(state);
        const origin = captureRunnerInstallationOrigin(state, target);
        expect(origin.origin).toBe(
          originKind === "unbound_set_aside" ? "other" : originKind,
        );
        expect(state.firstRunnerReinstallationThisTurn).toBeUndefined();
        expect(() =>
          recordRunnerReinstallation(
            state,
            target,
            CARD_DEFINITIONS_BY_ID[definitionId]!,
            origin,
          ),
        ).toThrow("completion_binding");
        removeFromAllZones(state, target);
        card.zone = { side: "runner", zone: "rig" };
        card.faceup = card.rezzed = true;
        state.runner.rig[definitionId === 220 ? "programs" : "hardware"].push(
          target,
        );
        recordRunnerReinstallation(
          state,
          target,
          CARD_DEFINITIONS_BY_ID[definitionId]!,
          origin,
        );
        if (originKind === "grip" && turn !== "corp" && definitionId === 220)
          expect(state.firstRunnerGripProgramInstallTurnSerial).toBe(
            state.turnSerial,
          );
        const qualifies =
          turn !== "corp" && ["heap", "spare_parts"].includes(originKind);
        expect(!!state.pendingRunnerInstallationRewards).toBe(qualifies);
        if (qualifies) {
          expect(state.firstRunnerReinstallationThisTurn).toMatchObject({
            targetCardId: target,
            origin: originKind,
          });
          // Reopening, reactivation or another completion in the same group never resets the receipt.
          delete state.pendingRunnerInstallationRewards;
          state.cardInstances[f.sources[0]!]!.rezzed = true;
          recordRunnerReinstallation(
            state,
            target,
            CARD_DEFINITIONS_BY_ID[definitionId]!,
            origin,
          );
          expect(state.pendingRunnerInstallationRewards).toBeUndefined();
        }
      }
});

it("grants a fresh first event in the next native runner turn and ignores hand reinstallation", () => {
  const f = runnerInstallationRewardFixture(1, false, 220, [
    { id: 322, quantity: 2 },
  ]);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.target,
  );
  state = applyChoice(state, "runner", "decline");
  state = nextRunnerTurn(state);
  const hand = moveRunnerCardCopyToGrip(state, 220);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === hand,
  );
  expect(state.pendingChoice).toBeUndefined();
  const target = Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === 220 &&
      !state.runner.rig.programs.includes(c.instanceId),
  )!.instanceId;
  removeFromAllZones(state, target);
  state.runner.heap.push(target);
  state.cardInstances[target]!.zone = { side: "runner", zone: "heap" };
  const event = moveRunnerCardCopyToGrip(state, 322);
  state.runner.credits = 10;
  state.runner.clicks = 3;
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === event,
  );
  state = applyChoice(state, "runner", "source_heap");
  state = applyChoice(state, "runner", `card_${target}`);
  expect(state.pendingChoice?.source).toBe(
    "installation.first_reinstallation_draw",
  );
  state = applyChoice(state, "runner", "draw");
  expect(
    replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
