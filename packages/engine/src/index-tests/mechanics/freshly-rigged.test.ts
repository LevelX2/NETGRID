import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  applyAction,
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
import {
  freshlyRiggedFixture,
  playFreshlyRigged,
  freshlyRiggedAccess,
  finishFreshlyRiggedRun,
} from "../../test-fixtures/freshly-rigged-fixture";
import { nextRunnerTurn } from "../../test-fixtures/program-reserve-fixture";
import {
  installMarket,
  reserveTradeFixture,
  preparedTrade,
  nextTradeTurn,
} from "../../test-fixtures/reserve-trade-fixture";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { cardImplementationConditionMet } from "../../ability-engine/card-implementation-runtime-shared";
import {
  canResolveOnPlayCardImplementationAbility,
  canResolveActivatedCardImplementationAbility,
} from "../../ability-engine/card-implementation-runtime-legality";
import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

const offers = (state: GameState, id: string) =>
  getLegalActions(state, "runner").filter(
    (a) => a.type === "play_event" && a.source === id,
  );
function replay(before: GameState, state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
}

it.each(["heap", "stack", "grip", "spare_parts"] as const)(
  "requires a completed installation directly from %s before the event is offered",
  (origin) => {
    const f = freshlyRiggedFixture(false);
    expect(offers(f.state, f.id)).toHaveLength(0); // Preparing an open spare is insufficient.
    if (origin === "heap" || origin === "stack" || origin === "grip") {
      removeFromAllZones(f.state, f.target);
      f.state.runner[origin].push(f.target);
      f.state.cardInstances[f.target]!.zone = { side: "runner", zone: origin };
    }
    const search = moveRunnerCardCopyToGrip(f.state, 322);
    const before = structuredClone(f.state);
    let state = f.state;
    if (origin === "heap" || origin === "stack") {
      state = apply(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === search,
      );
      expect(offers(state, f.id)).toHaveLength(0);
      state = applyChoice(state, "runner", "source_" + origin);
      state = applyChoice(state, "runner", "card_" + f.target);
    } else
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === f.target,
      );
    expect(state.runner.rig.programs).toContain(f.target);
    expect(
      offers(state, f.id)
        .map((a) => a.payload?.serverId)
        .sort(),
    ).toEqual(["hq", "rd"]);
    expect(state.firstRunnerReinstallationThisTurn !== undefined).toBe(
      origin === "heap" || origin === "spare_parts",
    );
    replay(before, state);
  },
);

it("distinguishes resource setup, preparation and installing hardware from hand", () => {
  const f = reserveTradeFixture(668, [{ id: 1240, quantity: 1 }]);
  const event = moveRunnerCardCopyToGrip(f.state, 1240);
  const before = structuredClone(f.state);
  let state = installMarket(f.state, f.source);
  expect(offers(state, event)).toHaveLength(0);
  const credits = state.runner.credits;
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.target,
  );
  expect(state.runner.credits).toBe(credits - 2);
  expect(state.cardInstances[f.target]!.counters?.bit).toBe(3);
  expect(state.firstRunnerReinstallationThisTurn).toBeUndefined();
  expect(offers(state, event)).toHaveLength(2);
  state = freshlyRiggedAccess(playFreshlyRigged(state, event, "rd"));
  expect(
    state.run?.breach?.queue.filter((entry) => entry.zone === "rd"),
  ).toHaveLength(3);
  replay(before, state);
});

it.each(["install", "sell"] as const)(
  "uses the native hardware turn-start %s result",
  (mode) => {
    const f = preparedTrade(351, [{ id: 1240, quantity: 1 }]);
    let state = nextTradeTurn(f.state);
    const before = structuredClone(state);
    const option = state.pendingChoice!.options.find((o) =>
      mode === "install" ? !!o.runnerInstallAction : o.id === mode,
    )!;
    state = applyChoice(state, "runner", option.id);
    const event = moveRunnerCardCopyToGrip(state, 1240);
    expect(offers(state, event)).toHaveLength(mode === "install" ? 2 : 0);
    // The explicit hand fixture move is outside this native transition's replay.
    const native = applyChoice(before, "runner", option.id);
    replay(before, native);
  },
);

it.each(["hq", "rd"] as const)(
  "pays once and accesses three stored cards plus one upgrade at %s; a second copy reuses the receipt",
  (server) => {
    const f = freshlyRiggedFixture();
    const root = addRezzedCorpRootForTest(f.state, 578, server, "fresh-root");
    f.state.cardInstances[root]!.faceup = false;
    f.state.cardInstances[root]!.rezzed = false;
    const second = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 1240 && c.instanceId !== f.id,
    )!;
    removeFromAllZones(f.state, second.instanceId);
    second.zone = { side: "runner", zone: "grip" };
    f.state.runner.grip.push(second.instanceId);
    const before = structuredClone(f.state);
    let state = freshlyRiggedAccess(playFreshlyRigged(f.state, f.id, server));
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.runner.heap).toContain(f.id);
    expect(state.run).toMatchObject({
      successful: true,
      accessCount: 3,
      successfulRunEffectTargetServerId: server,
    });
    expect(
      state.run!.breach!.queue.filter((e) => e.zone === server),
    ).toHaveLength(3);
    expect(
      state.run!.breach!.queue.filter((e) => e.cardInstanceId === root),
    ).toHaveLength(1);
    state = finishFreshlyRiggedRun(state);
    expect(offers(state, second.instanceId)).toHaveLength(2);
    state = freshlyRiggedAccess(
      playFreshlyRigged(state, second.instanceId, server),
    );
    expect(state.run?.accessCount).toBe(3);
    state = finishFreshlyRiggedRun(state);
    state = freshlyRiggedAccess(
      apply(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      ),
    );
    expect(state.run?.accessCount).toBe(1);
    replay(before, state);
    for (const side of ["runner", "corp"] as const) {
      const events = JSON.stringify(
        getPlayerView(state, side).publicEvents.slice(
          before.eventLog.length,
          before.eventLog.length + 2,
        ),
      );
      for (const id of [...before.corp.hq, ...before.corp.rd])
        expect(events).not.toContain(id);
    }
  },
);

it("keeps the receipt after target/carrier removal, rejects stale or unaffordable actions, and expires at the next turn", () => {
  const f = freshlyRiggedFixture();
  for (const id of [f.target, f.source]) {
    removeFromAllZones(f.state, id);
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  f.state.runner.memoryUsed = 0;
  const action = offers(f.state, f.id)[0]!;
  expect(action).toBeDefined();
  const before = hashState(f.state);
  const stale = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion - 1,
  });
  expect(stale.ok).toBe(false);
  expect(hashState(f.state)).toBe(before);
  const noMoney = structuredClone(f.state);
  noMoney.runner.credits = 0;
  expect(offers(noMoney, f.id)).toHaveLength(0);
  const rejected = applyAction(noMoney, {
    matchId: noMoney.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: noMoney.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  const next = nextRunnerTurn(f.state);
  expect(offers(next, f.id)).toHaveLength(0);
  replay(f.state, next);
});

it.each([0, 1, 2, 5])(
  "caps at %i stored cards and stacks the ordinary interface modifier",
  (count) => {
    const f = freshlyRiggedFixture();
    const hardware = moveRunnerCardCopyToGrip(f.state, 351);
    f.state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === hardware,
    );
    for (const id of f.state.corp.rd.splice(count)) {
      f.state.corp.archives.push(id);
      f.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    const before = structuredClone(f.state);
    const state = freshlyRiggedAccess(playFreshlyRigged(f.state, f.id, "rd"));
    if (count === 0) expect(state.run).toBeUndefined();
    else
      expect(
        state.run!.breach!.queue.filter((e) => e.zone === "rd"),
      ).toHaveLength(Math.min(4, count));
    replay(before, state);
  },
);

it.each(["redirect", "end_run", "jack_out"] as const)(
  "does not grant the chosen-fort benefit after %s",
  (mode) => {
    const f = freshlyRiggedFixture();
    const ice = addRezzedCorpIceForTest(
      f.state,
      mode === "redirect" ? 18 : 465,
      "hq",
      "fresh-deflector",
    );
    if (mode === "redirect")
      addRezzedCorpRootForTest(f.state, 7, "r1", "fresh-agenda");
    if (mode === "jack_out") {
      f.state.cardInstances[ice]!.faceup = false;
      f.state.cardInstances[ice]!.rezzed = false;
    }
    const before = structuredClone(f.state);
    let state = playFreshlyRigged(f.state, f.id);
    if (mode === "jack_out") {
      state = apply(state, "corp", (a) => a.type === "decline_rez");
      state = apply(state, "runner", (a) => a.type === "jack_out");
    } else {
      state = apply(state, "runner", (a) => a.type === "continue_run");
      state = freshlyRiggedAccess(state);
    }
    if (mode === "redirect")
      expect(state.run).toMatchObject({
        attackedServerId: "r1",
        successful: true,
        accessCount: 1,
      });
    else expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    replay(before, state);
  },
);

it("shares the condition across on-play, activated and all-of callers without inventing a missing turn", () => {
  const deps = {} as CardImplementationRuntimeDependencies;
  const condition = {
    kind: "runner_installed_program_or_hardware_this_turn",
  } as const;
  const onPlay = cardImplementationForDefinitionId(1240)!.abilities!.find(
    (a) => a.kind === "on_play",
  )!;
  const activated = {
    kind: "activated",
    timing: "runner_main",
    costs: [],
    effects: [],
    condition,
  } as const;
  for (const installed of [false, true]) {
    const { state } = freshlyRiggedFixture(installed);
    expect(cardImplementationConditionMet(deps, state, condition)).toBe(
      installed,
    );
    expect(canResolveOnPlayCardImplementationAbility(deps, state, onPlay)).toBe(
      installed,
    );
    expect(
      canResolveActivatedCardImplementationAbility(deps, state, activated),
    ).toBe(installed);
    for (const amount of [state.runner.credits, state.runner.credits + 1])
      expect(
        cardImplementationConditionMet(deps, state, {
          kind: "all_of",
          conditions: [
            condition,
            { kind: "credit_pool_at_least", side: "runner", amount },
          ],
        }),
      ).toBe(installed && amount <= state.runner.credits);
    delete state.turnSerial;
    expect(() =>
      cardImplementationConditionMet(deps, state, condition),
    ).toThrow("Zugbindung");
  }
});
