import { expect, it } from "vitest";
import { runnerInstalledCardIds } from "./runner-installed-cards";
import { runnerInstalledCardIds as modifierInstalledCardIds } from "../ability-engine/card-implementation-modifiers";
import { runnerInstalledCardIds as lookupInstalledCardIds } from "../game/state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../game/state/zone-mutation";
import { addRigCard } from "../test-fixtures/juniper-samurai-fixture";
import { createMechanicFixtureGameAfterSetup } from "../test-fixtures/mechanic-smoke-fixtures";

it("returns a fresh empty physical rig list from every existing reader", () => {
  const state = createMechanicFixtureGameAfterSetup();
  for (const read of [runnerInstalledCardIds, modifierInstalledCardIds, lookupInstalledCardIds]) {
    expect(read(state)).toEqual([]);
    expect(read(state)).not.toBe(read(state));
  }
});

it("keeps installed hosted programs in rig order and excludes set-aside and departed programs", () => {
  const state = createMechanicFixtureGameAfterSetup();
  const host = addRigCard(state, 245, "host");
  const child = addRigCard(state, 660, "hosted");
  state.cardInstances[child]!.hostedOn = host;
  const hardware = addRigCard(state, 341, "hardware");
  const resource = addRigCard(state, 1315, "resource");
  const reserved = addRigCard(state, 660, "parked");
  removeFromAllZones(state, reserved);
  ensureSpecialZones(state).setAside.push(reserved);
  state.cardInstances[reserved]!.zone = { side: "special", zone: "set_aside", visibility: "public" };
  state.cardInstances[reserved]!.hostedOn = host;
  const departed = addRigCard(state, 660, "departed");
  removeFromAllZones(state, departed);
  state.runner.heap.push(departed);
  state.cardInstances[departed]!.zone = { side: "runner", zone: "heap" };

  expect(state.cardInstances[child]!.hostedOn).toBe(host);
  expect(state.cardInstances[child]!.zone).toEqual({ side: "runner", zone: "rig" });
  expect(state.specialZones!.setAside).toContain(reserved);
  expect(state.runner.heap).toContain(departed);

  const expected = [...state.runner.rig.programs, hardware, resource];
  expect(expected).toContain(child);
  expect(expected).not.toContain(reserved);
  expect(expected).not.toContain(departed);
  const rigBefore = structuredClone(state.runner.rig);
  const independent = runnerInstalledCardIds(state);
  for (const read of [runnerInstalledCardIds, modifierInstalledCardIds, lookupInstalledCardIds]) {
    const list = read(state);
    expect(list).toEqual(expected);
    list.sort().reverse();
    list.pop();
    expect(state.runner.rig).toEqual(rigBefore);
    expect(independent).toEqual(expected);
    expect(read(state)).toEqual(expected);
  }
});
