import { afterEach, expect, it, vi } from "vitest";
import { cardSpec as analyzer } from "../../../../cards/src/specs/maintenance-window/mw_r66_pulse-l2-logic-analyzer.card-spec";
import * as engineCards from "@netgrid/cards/engine";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  preparedIceFixture,
  measureIce,
  finishMeasurementReview,
  encounterMeasuredIce,
} from "../../test-fixtures/prepared-ice-fixture";
import {
  apply,
  applyChoices,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../game/state/zone-mutation";

import { consumePreparedIceEncounters } from "../../ability-engine/prepared-ice-encounters";
import {
  clearEncounterIceStrengthBonuses,
  currentEncounterSelfStrengthTarget,
  protectEncounterFromRunnerStrengthReductions,
} from "../../ability-engine/encounter-ice-strength";
import type { GameState } from "@netgrid/shared";
vi.mock("@netgrid/cards/engine", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@netgrid/cards/engine")>();
  return {
    ...actual,
    engineCardByDefinitionId: vi.fn(actual.engineCardByDefinitionId),
    cardSpecImplementationById: vi.fn(actual.cardSpecImplementationById),
  };
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(engineCards.engineCardByDefinitionId).mockReset();
  vi.mocked(engineCards.cardSpecImplementationById).mockReset();
});

function strength(state: GameState) {
  return getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!
    .ice[0]!.effectiveRunQuote!;
}
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result.ok, JSON.stringify(result)).toBe(true);
  expect(hashState(result.state)).toBe(hashState(after));
}

it("pays the printed install and measurement costs once, exposes without rez and spends the measurement for one encounter", () => {
  const f = preparedIceFixture(false);
  f.state.cardInstances[f.ice]!.faceup = false;
  f.state.cardInstances[f.ice]!.rezzed = false;
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.source,
  );
  const installed =
    before.runner.credits - analyzer.engine.characteristics.numeric.installCost;
  const measurement = analyzer.engine.abilities[0]!.costs.find(
    (cost) => cost.kind === "credit",
  )!;
  expect(state.runner.credits).toBe(installed);
  const offered = getLegalActions(state, "runner").find(
    (a) => a.source === f.source,
  )!;
  expect(JSON.stringify(offered)).not.toContain(f.ice);
  state = measureIce(state);
  expect(state.runner.credits).toBe(installed - measurement.amount);
  expect(state.runner.clicks).toBe(2);
  expect(state.preparedIceEncounters).toMatchObject([
    { targetIceId: f.ice, amount: -2, runId: null },
  ]);
  expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
  expect(state.pendingChoice?.source).toContain(
    "expose_installed_card_review:",
  );
  state = finishMeasurementReview(state);
  expect(state.runner.credits).toBe(installed - measurement.amount);
  state = encounterMeasuredIce(state);
  expect(state.preparedIceEncounters).toBeUndefined();
  expect(state.run?.encounterIceStrengthBonuses).toMatchObject([
    { amount: -2, targetIceId: f.ice },
  ]);
  const actual = strength(state).encounterStrength!;
  const without = structuredClone(state);
  clearEncounterIceStrengthBonuses(without);
  expect(actual).toBe(strength(without).encounterStrength! - 2);
  consumePreparedIceEncounters(state);
  expect(state.run?.encounterIceStrengthBonuses).toHaveLength(1);
  replay(before, state);
});

it.each([-2, -4, 3])(
  "keeps independent amount %s, exposure flag and ordinary price parameters through activation and entry",
  async (amount) => {
    const actual = await vi.importActual<
      typeof import("@netgrid/cards/engine")
    >("@netgrid/cards/engine");
    const original = actual.engineCardByDefinitionId;
    for (const exposeUnrezzed of [true, false])
      for (const price of [0, 2]) {
        vi.mocked(engineCards.engineCardByDefinitionId).mockImplementation(
          (id) => {
            const card = original(id);
            return id !== 1232 || !card
              ? card
              : {
                  ...card,
                  engine: {
                    ...card.engine,
                    abilities: card.engine.abilities!.map((a) =>
                      a.kind !== "activated"
                        ? a
                        : {
                            ...a,
                            costs: a.costs.map((c) =>
                              c.kind === "credit" ? { ...c, amount: price } : c,
                            ),
                            effects: [
                              {
                                kind: "prepare_ice_encounter_strength",
                                target: "chosen_installed_ice",
                                amount,
                                exposeUnrezzed,
                                visibility: "public",
                              },
                            ],
                          },
                    ),
                  },
                };
          },
        );
        vi.mocked(engineCards.cardSpecImplementationById).mockImplementation(
          (id) => {
            const card = actual.cardSpecImplementationById(id);
            return id !== 1232 || !card
              ? card
              : {
                  ...card,
                  abilities: card.abilities!.map((a) =>
                    a.kind !== "activated"
                      ? a
                      : {
                          ...a,
                          costs: a.costs.map((c) =>
                            c.kind === "credit" ? { ...c, amount: price } : c,
                          ),
                          effects: [
                            {
                              kind: "prepare_ice_encounter_strength",
                              target: "chosen_installed_ice",
                              amount,
                              exposeUnrezzed,
                              visibility: "public",
                            },
                          ],
                        },
                  ),
                };
          },
        );
        const f = preparedIceFixture();
        f.state.cardInstances[f.ice]!.rezzed = false;
        f.state.cardInstances[f.ice]!.faceup = false;
        let state = measureIce(f.state);
        expect(state.runner.credits).toBe(12 - price);
        expect(Boolean(state.pendingChoice)).toBe(exposeUnrezzed);
        if (exposeUnrezzed) state = finishMeasurementReview(state);
        state = encounterMeasuredIce(state);
        expect(state.run?.encounterIceStrengthBonuses?.[0]?.amount).toBe(
          amount,
        );
        expect(strength(state).encounterStrength).toBe(2 + amount);
        replay(f.state, state);
        vi.restoreAllMocks();
      }
  },
);

it("shares the strain floor and the existing encounter protection owner without mutating its conditional projection", () => {
  const f = preparedIceFixture();
  f.state.cardInstances[f.ice]!.counters = { strain: 1 };
  const measured = measureIce(f.state),
    hash = hashState(measured);
  expect(strength(measured).encounterStrength).toBe(0);
  expect(hashState(measured)).toBe(hash);
  const state = encounterMeasuredIce(measured);
  expect(strength(state).encounterStrength).toBe(0);
  replay(f.state, state);
  // Controlled common-owner protection: the source is the currently encountered Corp ICE.
  protectEncounterFromRunnerStrengthReductions(
    state,
    currentEncounterSelfStrengthTarget(state, f.ice),
    f.ice,
    465,
  );
  expect(strength(state).encounterStrength).toBe(1);
  expect(state.preparedIceEncounters).toBeUndefined();
});

it("replaces only its source, stacks copies and leaves consumed strength intact after source loss", () => {
  const f = preparedIceFixture(true, 2),
    other = addRezzedCorpIceForTest(f.state, 12, "rd", "other");
  let state = measureIce(f.state, f.sources[0], "rd");
  expect(state.preparedIceEncounters?.[0]?.targetIceId).toBe(other);
  state = measureIce(state, f.sources[1]);
  state = measureIce(state, f.sources[0]);
  expect(state.preparedIceEncounters).toHaveLength(2);
  state = encounterMeasuredIce(state);
  expect(state.run?.encounterIceStrengthBonuses).toHaveLength(2);
  expect(strength(state).encounterStrength).toBe(-2);
  replay(f.state, state);
  removeFromAllZones(state, f.source);
  state.runner.heap.unshift(f.source);
  state.cardInstances[f.source]!.zone = { side: "runner", zone: "heap" };
  expect(state.run?.encounterIceStrengthBonuses).toHaveLength(2);
  clearEncounterIceStrengthBonuses(state);
  consumePreparedIceEncounters(state);
  expect(state.run?.encounterIceStrengthBonuses).toBeUndefined();
});

it("expires after the next run even on another fort, and survives a side turn before that run", () => {
  const f = preparedIceFixture();
  const other = addRezzedCorpIceForTest(f.state, 12, "rd", "unencountered");
  f.state.cardInstances[other]!.rezzed = false;
  f.state.cardInstances[other]!.faceup = false;
  let state = measureIce(f.state);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = toRunnerTurn(state);
  expect(state.preparedIceEncounters?.[0]?.runId).toBeNull();
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  state = apply(state, "runner", (a) => a.type === "jack_out");
  expect(state.preparedIceEncounters).toBeUndefined();
  expect(
    state.eventLog.at(-1)?.publicPayload.iceMeasurementChanges?.[0]?.status,
  ).toBe("run_ended");
  replay(f.state, state);
});

it.each(["source", "target"] as const)(
  "permanently cancels on %s installation loss; movement and derez retain it",
  (which) => {
    const f = preparedIceFixture();
    const state = measureIce(f.state);
    const hq = state.corp.servers.find((s) => s.id === "hq")!;
    const rd = state.corp.servers.find((s) => s.id === "rd")!;
    hq.ice = hq.ice.filter((id) => id !== f.ice);
    rd.ice.push(f.ice);
    state.cardInstances[f.ice]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
    state.cardInstances[f.ice]!.rezzed = false;
    expect(state.preparedIceEncounters?.[0]?.targetIceId).toBe(f.ice);
    const id = which === "source" ? f.source : f.ice;
    removeFromAllZones(state, id);
    if (which === "source") state.runner.rig.hardware.push(id);
    else rd.ice.push(id);
    expect(state.preparedIceEncounters).toBeUndefined();
  },
);

it("follows the same installation through native run-start relocation into the attacked fort", () => {
  const f = preparedIceFixture();
  addRezzedCorpRootForTest(f.state, 652, "rd", "measurement_switchyard");
  let state = measureIce(f.state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const option = state.pendingChoice!.options.find((o) =>
    o.id.startsWith("ice_move_"),
  )!;
  state = applyChoices(state, "corp", [option.id]);
  expect(state.corp.servers.find((s) => s.id === "rd")!.ice).toContain(f.ice);
  for (let n = 0; n < 8 && state.run?.phase !== "encounter_ice"; n++)
    state = apply(
      state,
      state.activeSide,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  expect(state.run?.encounteredIceId).toBe(f.ice);
  expect(state.run?.encounterIceStrengthBonuses).toMatchObject([
    { amount: -2, targetIceId: f.ice },
  ]);
  expect(state.preparedIceEncounters).toBeUndefined();
  replay(f.state, state);
});

it("cancels the measurement when a native Corp ability trashes its target", () => {
  const f = preparedIceFixture();
  const trader = addRezzedCorpRootForTest(
    f.state,
    134,
    "rd",
    "measurement_trader",
  );
  let state = measureIce(f.state);
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(
    state,
    "corp",
    (a) => a.source === trader && a.payload?.targetCardId === f.ice,
  );
  expect(state.preparedIceEncounters).toBeUndefined();
  expect(
    state.eventLog.at(-1)?.publicPayload.iceMeasurementChanges,
  ).toMatchObject([
    {
      status: "target_left",
      sourceDefinitionId: 1232,
      targetDefinitionId: 465,
      serverId: "hq",
      iceIndex: 0,
    },
  ]);
  replay(f.state, state);
});

it("revalidates before payment or replacement and preserves unknown target identity through prevented exposure", () => {
  const f = preparedIceFixture();
  f.state.cardInstances[f.ice]!.rezzed = false;
  f.state.cardInstances[f.ice]!.faceup = false;
  const department = addRezzedCorpRootForTest(f.state, 114, "rd", "prevention");
  const offered = getLegalActions(f.state, "runner").find(
    (a) => a.source === f.source,
  )!;
  const stale = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "runner",
    actionId: offered.actionId,
    clientKnownStateVersion: f.state.stateVersion - 1,
  });
  expect(stale.ok).toBe(false);
  const empty = structuredClone(f.state);
  empty.runner.credits = 0;
  expect(
    getLegalActions(empty, "runner").some((a) => a.source === f.source),
  ).toBe(false);
  let state = measureIce(f.state);
  expect(state.pendingChoice?.source).toContain("corp.expose_prevention:");
  expect(
    JSON.stringify(getPlayerView(state, "runner").publicEvents.at(-1)),
  ).not.toContain(f.ice);
  state = applyChoices(state, "corp", ["department_" + department]);
  expect(state.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
      .known,
  ).toBe(false);
  expect(
    getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
      .effectiveRunQuote,
  ).toBeUndefined();
  expect(state.preparedIceEncounters).toHaveLength(1);
  expect(state.runner.credits).toBe(11);
  replay(f.state, state);
});
