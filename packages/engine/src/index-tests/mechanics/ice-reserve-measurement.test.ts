import { expect, it } from "vitest";
import { getPlayerView, validateGameState } from "../../index";
import {
  apply,
  moveCorpCardToHq,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  measureIce,
  preparedIceFixture,
} from "../../test-fixtures/prepared-ice-fixture";
import { doDamage } from "../../game/damage/damage-core";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import {
  fixture,
  choose,
  assertReplay,
} from "../../../../../tests/maintenance-window/replacement-by-parts-list/fixture";

it("keeps a measurement through reserve return and clears it on the target's native removal", () => {
  const f = fixture(1229, [672]);
  const spare = moveCorpCardToHq(f.state, 635);
  removeFromAllZones(f.state, spare);
  f.state.corp.archives.push(spare);
  Object.assign(f.state.cardInstances[spare]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  const hidden = moveCorpCardToHq(f.state, 578);
  removeFromAllZones(f.state, hidden);
  f.state.corp.archives.push(hidden);
  Object.assign(f.state.cardInstances[hidden]!, {
    faceup: false,
    rezzed: false,
    zone: { side: "corp", zone: "archives" },
  });
  const measurement = "reserve_measurement_source";
  f.state.cardInstances[measurement] = {
    instanceId: measurement,
    definitionId: 1232,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  f.state.runner.rig.hardware.push(measurement);
  f.state.runner.credits = 12;
  const ice = addRezzedCorpIceForTest(f.state, 465, "hq", "measured_ice");
  const trader = addRezzedCorpRootForTest(f.state, 134, "rd", "ice_trader");
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "corp",
    (a) =>
      a.payload?.corpIceReserveAction === "prepare" &&
      a.source === f.predecessor &&
      a.payload.targetCardId === spare,
  );
  state = toRunnerTurnFromCorpMain(state);
  state = measureIce(state, measurement);
  const measurementRef = state.cardInstances[measurement]!.publicInstallation;
  expect(measurementRef).toMatch(/^installed-position-v2:\d+$/);
  expect(
    getPlayerView(state, "runner").own.rig!.find(
      (c) => c.instanceId === measurement,
    ),
  ).toMatchObject({ definitionId: 1232, known: true });
  expect(
    getPlayerView(state, "corp").opponent.rig!.find(
      (c) => c.instanceId === measurementRef,
    ),
  ).toMatchObject({ definitionId: 1232, known: true });
  expect(state.preparedIceEncounters).toMatchObject([
    { sourceCardInstanceId: measurement, targetIceId: ice, runId: null },
  ]);
  expect(state.cardInstances[spare]!.iceReserve).toEqual({
    sourceCardId: f.predecessor,
  });
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === f.source &&
      a.payload?.targetCardId === f.predecessor,
  );
  state = choose(state, f.targets[0]);
  expect(state.cardInstances[spare]!.iceReserve).toBeUndefined();
  expect(state.corp.archives.filter((id) => id === spare)).toEqual([spare]);
  expect(state.cardInstances[spare]!.faceup).toBe(true);
  expect(state.preparedIceEncounters).toMatchObject([
    { sourceCardInstanceId: measurement, targetIceId: ice, runId: null },
  ]);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(state, side).publicEvents.at(-1)!;
    expect(event.publicPayload.iceReserveChanges).toEqual([
      { status: "returned", sourceDefinitionId: 1229, targetDefinitionId: 635 },
    ]);
    expect(event.publicPayload.iceMeasurementChanges).toBeUndefined();
  }
  state = apply(
    state,
    "corp",
    (a) => a.source === trader && a.payload?.targetCardId === ice,
  );
  expect(state.preparedIceEncounters).toBeUndefined();
  expect(state.corp.archives).toContain(ice);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(state, side).publicEvents.slice(
      before.eventLog.length,
    );
    expect(events.at(-1)!.publicPayload.iceMeasurementChanges).toEqual([
      {
        status: "target_left",
        sourceCardInstanceId: side === "runner" ? measurement : measurementRef,
        sourceDefinitionId: 1232,
        targetDefinitionId: 465,
        serverId: "hq",
        iceIndex: 0,
        amount: -2,
      },
    ]);
    expect(events.at(-1)!.publicPayload.iceReserveChanges).toBeUndefined();
    expect(
      events
        .flatMap((e) => e.publicPayload.iceReserveChanges ?? [])
        .map((c) => c.status),
    ).toEqual(["prepared", "returned"]);
    expect(
      events
        .flatMap((e) => e.publicPayload.iceMeasurementChanges ?? [])
        .map((c) => c.status),
    ).toEqual(["prepared", "target_left"]);
    if (side === "corp")
      expect(JSON.stringify(events)).not.toContain(JSON.stringify(measurement));
    expect(JSON.stringify(events)).not.toContain(hidden);
    expect(JSON.stringify(events)).not.toContain('"targetDefinitionId":578');
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  assertReplay(before, state);
});

it("drops the measurement of a run that a flatline ends", () => {
  const f = preparedIceFixture();
  const state = apply(
    measureIce(f.state),
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  expect(state.preparedIceEncounters).toMatchObject([
    { targetIceId: f.ice, runId: state.run!.runId },
  ]);

  doDamage(state, {
    damageId: "flatline",
    damageType: "net",
    amount: 1,
    source: "test",
    randomSource: ["g", 0],
  });

  expect(state.winner).toBe("corp");
  expect(state.run).toBe(undefined);
  expect(state.preparedIceEncounters).toBe(undefined);
  expect(validateGameState(state)).toMatchObject({ ok: true });
});
