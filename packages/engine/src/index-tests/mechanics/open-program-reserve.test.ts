import { afterEach, describe, expect, it, vi } from "vitest";
import { cardSpec as codeslinger } from "../../../../cards/src/specs/originalset-v1/onr_v1_015_codeslinger.card-spec";
import { cardSpec as installer } from "../../../../cards/src/specs/originalset-v1/onr_v1_075_zetatech-software-installer.card-spec";
import { cardSpec as rigDoctor } from "../../../../cards/src/specs/maintenance-window/mw_r19_rig-doctor.card-spec";
import { cardSpec as recoveryThread } from "../../../../cards/src/specs/maintenance-window/mw_r59_recovery-thread.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  validateGameState,
  replayEvents,
  hashState,
} from "../../index";
import {
  apply,
  applyChoice,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  programReserveFixture,
  installReserveSource,
  runToReserveChoice,
  finishReserveRun,
  nextRunnerTurn,
} from "../../test-fixtures/program-reserve-fixture";
import * as registry from "../../card-implementations/registry";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { definitionFor } from "../../game/state/card-server-lookup";
import { programReserveReady } from "../../game/install/program-reserve-state";
import type { GameState } from "@netgrid/shared";

afterEach(() => vi.restoreAllMocks());
const installFor = (state: GameState, target: string) =>
  getLegalActions(state, "runner").filter(
    (a) => a.type === "install_card" && a.payload?.cardId === target,
  );
function ready(
  target = 227,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const f = programReserveFixture(target, extras);
  let state = installReserveSource(f.state, f.source);
  state = applyChoice(runToReserveChoice(state), "runner", f.target);
  return { ...f, state: nextRunnerTurn(finishReserveRun(state)) };
}
function fillMemory(state: GameState) {
  for (const [id, card] of Object.entries(state.cardInstances).filter(
    ([, c]) => c.definitionId === 220,
  )) {
    removeFromAllZones(state, id);
    state.runner.rig.programs.push(id);
    card.zone = { side: "runner", zone: "rig" };
    card.faceup = true;
    card.rezzed = true;
  }
  state.runner.memoryUsed = 4;
}

describe("open program reserves", () => {
  it.each([
    [220, 0],
    [232, 0],
    [226, 0],
    [227, 5],
  ])(
    "waits, pays once and replays the complete public lifecycle (program %i, price %i)",
    (definition, price) => {
      const f = programReserveFixture(definition);
      const before = structuredClone(f.state);
      let state = installReserveSource(f.state, f.source);
      state = runToReserveChoice(state);
      expect(state.pendingChoice?.source).toBe(
        "successful_run.program_reserve",
      );
      const stale = getLegalActions(state, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
      const prepareCredits = state.runner.credits;
      state = applyChoice(state, "runner", f.target);
      expect(state.runner.credits).toBe(prepareCredits);
      expect(state.runner.heap).not.toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve?.sourceCardId).toBe(
        f.source,
      );
      expect(state.runner.memoryUsed).toBe(1);
      expect(state.cardInstances[f.target]!.hostedOn).toBeUndefined();
      expect(state.cardInstances[f.target]!.rezzed).toBe(false);
      const reservePosition = state.specialZones!.setAside.indexOf(f.target);
      expect(reservePosition).toBeGreaterThanOrEqual(0);
      const sourceRef = state.cardInstances[f.source]!.publicInstallation;
      expect(sourceRef).toMatch(/^installed-position-v2:\d+$/);
      const corpView = getPlayerView(state, "corp");
      expect(
        corpView.specialZones?.setAside.find(
          (c) => c.instanceId === `hs${reservePosition.toString(36)}`,
        ),
      ).toMatchObject({
        known: true,
        definitionId: definition,
        rezzed: false,
        programReserve: { sourceCardId: sourceRef },
      });
      expect(
        getPlayerView(state, "runner").specialZones?.setAside.find(
          (c) => c.instanceId === f.target,
        ),
      ).toMatchObject({
        known: true,
        definitionId: definition,
        programReserve: { sourceCardId: f.source },
      });
      expect(JSON.stringify(corpView)).not.toContain(JSON.stringify(f.target));
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: stale.actionId,
          clientKnownStateVersion: stale.expiresAtStateVersion,
          selectedChoices: { choiceId: "old", selectedOptionIds: [f.target] },
        }).ok,
      ).toBe(false);
      state = finishReserveRun(state);
      expect(installFor(state, f.target)).toHaveLength(0);
      state = nextRunnerTurn(state);
      const install = installFor(state, f.target).find(
        (a) => !a.payload?.runnerProgramTrashBeforeInstall,
      )!;
      expect(install.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(
        price,
      );
      const credits = state.runner.credits,
        clicks = state.runner.clicks;
      state = apply(state, "runner", (a) => a.actionId === install.actionId);
      expect(state.runner.clicks).toBe(clicks - 1);
      expect(state.runner.credits).toBe(credits - price);
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      expect(state.specialZones?.setAside).not.toContain(f.target);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        expect(
          events.flatMap((e) => e.publicPayload.programReserveChanges ?? []),
        ).toEqual([
          { status: "opened", sourceDefinitionId: 1221 },
          {
            status: "prepared",
            sourceDefinitionId: 1221,
            targetDefinitionId: definition,
          },
          {
            status: "installed",
            sourceDefinitionId: 1221,
            targetDefinitionId: definition,
            credits: price,
          },
        ]);
        for (const id of state.runner.stack.slice(0, 3))
          expect(JSON.stringify(events)).not.toContain('"' + id + '"');
      }
    },
  );

  it.each([
    ["archives", 0],
    ["archives", 3],
    ["hq", 0],
    ["hq", 3],
  ] as const)(
    "keeps independent trigger and discount parameters through direct and paid MU installs (%s/%i)",
    (server, discount) => {
      const original = registry.cardImplementationForDefinitionId;
      vi.spyOn(
        registry,
        "cardImplementationForDefinitionId",
      ).mockImplementation((id) => {
        const impl = original(id);
        if (id === 1221 && !impl) throw Error("reserve_implementation_missing");
        return id === 1221 && impl
          ? {
              ...impl,
              runnerProgramReserve: {
                ...impl!.runnerProgramReserve!,
                server,
                installDiscount: discount,
              },
            }
          : impl;
      });
      for (const trashSource of [false, true]) {
        const f = programReserveFixture(
          227,
          trashSource ? [{ id: 220, quantity: 3 }] : [],
        );
        let state = installReserveSource(f.state, f.source);
        if (trashSource) fillMemory(state);
        state = runToReserveChoice(state, server);
        state = applyChoice(state, "runner", f.target);
        state = nextRunnerTurn(finishReserveRun(state));
        const action = installFor(state, f.target).find(
          (a) =>
            (a.payload?.runnerProgramTrashBeforeInstall === true) ===
            trashSource,
        )!;
        expect(action).toBeDefined();
        const credits = state.runner.credits,
          clicks = state.runner.clicks;
        state = apply(state, "runner", (a) => a.actionId === action.actionId);
        if (trashSource) {
          expect(state.pendingChoice?.continuation).toMatchObject({
            programReserve: {
              sourceCardId: f.source,
              installDiscount: discount,
            },
          });
          state = applyChoice(state, "runner", `card_${f.source}`);
          expect(state.runner.heap).toContain(f.source);
        }
        expect(state.runner.rig.programs).toContain(f.target);
        expect(state.runner.heap).not.toContain(f.target);
        expect(state.runner.credits).toBe(credits - (7 - discount));
        expect(state.runner.clicks).toBe(clicks - 1);
        expect(validateGameState(state).ok).toBe(true);
      }
    },
  );

  it("declines without moving anything and ignores other servers or aborted runs", () => {
    const f = programReserveFixture();
    let state = installReserveSource(f.state, f.source);
    state = runToReserveChoice(state);
    const heap = [...state.runner.heap];
    state = applyChoice(state, "runner", "decline");
    expect(state.runner.heap).toEqual(heap);
    expect(state.specialZones?.setAside ?? []).toHaveLength(0);
    state = finishReserveRun(state);
    state = runToReserveChoice(state, "rd");
    expect(state.pendingChoice?.source).not.toBe(
      "successful_run.program_reserve",
    );
    state = finishReserveRun(state);
    state = nextRunnerTurn(state);
    const ice = Object.keys(state.cardInstances).find(
      (id) => definitionFor(state, id).type === "ice",
    )!;
    removeFromAllZones(state, ice);
    state.corp.servers.find((s) => s.id === "archives")!.ice.push(ice);
    Object.assign(state.cardInstances[ice]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "archives" },
    });
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    for (
      let n = 0;
      n < 6 &&
      !getLegalActions(state, "runner").some((a) => a.type === "jack_out");
      n++
    )
      state = apply(
        state,
        state.activeSide,
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      );
    state = apply(state, "runner", (a) => a.type === "jack_out");
    expect(state.run).toBeUndefined();
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
  });

  it("keeps copies separate, never replaces an occupied slot, and allows recovery again after installation", () => {
    const f = programReserveFixture(227, [{ id: 226, quantity: 1 }]);
    let state = installReserveSource(f.state, f.source);
    const second = Object.keys(state.cardInstances).find(
      (id) => id !== f.source && state.cardInstances[id]!.definitionId === 1221,
    )!;
    removeFromAllZones(state, second);
    state.runner.grip.push(second);
    state.cardInstances[second]!.zone = { side: "runner", zone: "grip" };
    state = installReserveSource(state, second);
    const other = moveRunnerCardToGrip(state, 226);
    removeFromAllZones(state, other);
    state.runner.heap.push(other);
    state.cardInstances[other]!.zone = { side: "runner", zone: "heap" };
    state = runToReserveChoice(state);
    const firstOwner = state.pendingChoice!.sourceCardInstanceId;
    state = applyChoice(state, "runner", f.target);
    expect(state.pendingChoice?.options.some((o) => o.id === f.target)).toBe(
      false,
    );
    const secondOwner = state.pendingChoice!.sourceCardInstanceId;
    expect(secondOwner).not.toBe(firstOwner);
    state = applyChoice(state, "runner", other);
    state = nextRunnerTurn(finishReserveRun(state));
    const occupied = runToReserveChoice(state);
    expect(occupied.pendingChoice?.source).not.toBe(
      "successful_run.program_reserve",
    );
    state = finishReserveRun(occupied);
    state = apply(
      state,
      "runner",
      (a) => a.actionId === installFor(state, f.target)[0]!.actionId,
    );
    // A concrete new heap target can now occupy the first source only.
    const extra = Object.keys(state.cardInstances).find(
      (id) => state.cardInstances[id]!.definitionId === 264,
    )!;
    removeFromAllZones(state, extra);
    state.runner.heap.push(extra);
    state.cardInstances[extra]!.zone = { side: "runner", zone: "heap" };
    state = runToReserveChoice(state);
    expect(state.pendingChoice?.sourceCardInstanceId).toBe(firstOwner);
    state = applyChoice(state, "runner", extra);
    expect(state.cardInstances[other]!.programReserve?.sourceCardId).toBe(
      secondOwner,
    );
  });

  it("uses normal hosts and purpose-bound payments without borrowing a Grip-only discount", () => {
    const f = ready(227, [
      { id: 213, quantity: 1 },
      { id: 647, quantity: 1 },
      { id: 287, quantity: 1 },
      { id: 227, quantity: 1 },
    ]);
    let state = f.state;
    const ids: number[] = [213, 647, 287],
      installed: string[] = [];
    for (const id of ids) {
      const instance = moveRunnerCardToGrip(state, id);
      installed.push(instance);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === instance,
      );
    }
    const handCopy = Object.keys(state.cardInstances).find(
      (id) => id !== f.target && state.cardInstances[id]!.definitionId === 227,
    )!;
    removeFromAllZones(state, handCopy);
    state.runner.grip.push(handCopy);
    state.cardInstances[handCopy]!.zone = { side: "runner", zone: "grip" };
    const price = (id: string) =>
      installFor(state, id)[0]!.costs.reduce((n, c) => n + (c.credits ?? 0), 0);
    const printed = codeslinger.engine.characteristics.numeric.installCost;
    const reservePrice =
      printed - recoveryThread.engine.runnerProgramReserve.installDiscount;
    // Installing Afreet already used this turn's first program installation.
    expect(price(handCopy)).toBe(printed);
    state = nextRunnerTurn(state);
    expect(price(handCopy)).toBe(
      printed - rigDoctor.engine.modifiers[0]!.amount,
    );
    expect(price(f.target)).toBe(reservePrice);
    const unfunded = structuredClone(state);
    unfunded.runner.credits = 0;
    expect(installFor(unfunded, f.target)).toHaveLength(0);
    const contribution = installer.engine.restrictedHostedCreditSource.capacity;
    state.runner.credits = reservePrice - contribution;
    const action = installFor(state, f.target).find(
      (a) =>
        a.payload?.hostOnCardId === installed[0] &&
        a.payload?.runnerInstallPaymentSourceIds === installed[2] &&
        a.payload?.runnerInstallPaymentSourceAmounts === String(contribution),
    )!;
    expect(action).toBeDefined();
    const memoryBefore = state.runner.memoryUsed;
    state = apply(state, "runner", (a) => a.actionId === action.actionId);
    expect(state.cardInstances[f.target]!.hostedOn).toBe(installed[0]);
    expect(state.runner.memoryUsed).toBe(memoryBefore);
    expect(state.runner.credits).toBe(0);
    expect(state.eventLog.at(-1)!.publicPayload).toMatchObject({
      installCostPaid: reservePrice,
      runnerInstallNormalCreditsPaid: reservePrice - contribution,
      runnerInstallHostedCreditsPaid: contribution,
    });
    expect(validateGameState(state).ok).toBe(true);
  });

  it("returns the spare when its source leaves for another install; inactivity alone preserves it", () => {
    const f = ready(227, [{ id: 220, quantity: 3 }]);
    let state = f.state;
    const binding = structuredClone(
      state.cardInstances[f.target]!.programReserve,
    );
    state.cardInstances[f.source]!.maintenance = true;
    expect(programReserveReady(state, f.target)).toBe(false);
    expect(state.cardInstances[f.target]!.programReserve).toEqual(binding);
    delete state.cardInstances[f.source]!.maintenance;
    fillMemory(state);
    const other = moveRunnerCardToGrip(state, 264);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === other &&
        a.payload?.runnerProgramTrashBeforeInstall === true,
    );
    state = applyChoice(state, "runner", `card_${f.source}`);
    expect(state.runner.heap).toContain(f.target);
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(
      state.eventLog.at(-1)!.publicPayload.programReserveChanges,
    ).toContainEqual({
      status: "returned",
      sourceDefinitionId: 1221,
      targetDefinitionId: 227,
    });
    removeFromAllZones(state, f.source);
    state.runner.grip.push(f.source);
    state.cardInstances[f.source]!.zone = { side: "runner", zone: "grip" };
    expect(installFor(state, f.target)).toHaveLength(0);
    state = apply(
      state,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.runnerProgramTrashBeforeInstall === true,
    );
    state = applyChoice(
      state,
      "runner",
      `card_${state.runner.rig.programs[0]}`,
    );
    expect(state.runner.rig.programs).toContain(f.source);
    expect(state.runner.heap).toContain(f.target);
    expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
    expect(installFor(state, f.target)).toHaveLength(0);
    expect(validateGameState(state).ok).toBe(true);
    expect(definitionFor(state, f.source).id).toBe(1221);
  });
});
