import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { validateIceCounterRemoval } from "../../../packages/engine/src/ability-engine/installed-ice-counters";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  repairs,
  selection,
  apply,
  offer,
  assertReplay,
} from "./fixture";

const effect = {
  kind: "remove_all_counters_from_own_ice",
  counterType: "strain",
  visibility: "public",
  maxTargets: 2,
} as const;

it("binds the approved CardSpec, printing, and exact Studio revision", () => {
  const spec = authoredCardSpecByDefinitionId(708)!;
  expect(spec.identity).toMatchObject({
    title: "Mara Voss, Field Service",
    side: "corp",
    cardType: "asset",
  });
  expect(spec.text.localizations?.de?.title).toBe("Mara Voss, Außendienst");
  expect(spec.engine.characteristics.numeric).toMatchObject({
    rezCost: 1,
    trashCost: 3,
  });
  expect(spec.engine.unique).toBeUndefined();
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c47",
    collectorNumber: "MW-C47",
    rarity: "uncommon",
  });
  expect(spec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-dd7818a7-6738-4f39-860a-2bd63ed8bc7e:332e76ed669d5f9d96e78ebde28d5a6f3c4c95863dfd3f86ac3a8789466031fb",
  });
});

it.each([
  [false, false],
  [true, false],
  [true, true],
])(
  "repairs the complete selection once (pair %s, same fort %s), preserving other markers and replay",
  (pair, sameFort) => {
    const f = fixture(sameFort);
    const before = f.state;
    const ids = pair ? [f.ice, f.other] : [f.ice];
    const action = selection(before, f.source, ids);
    const strength = (s: typeof before, id: string) =>
      getPlayerView(s, "corp")
        .servers.flatMap((fort) => fort.ice)
        .find((c) => c.instanceId === id)!.strength!;
    before.cardInstances[f.ice]!.strengthModifier = 2;
    const initialHash = hashState(before);
    const beforeStrength = strength(before, f.ice);
    const after = apply(before, action);
    expect(after.corp.credits).toBe(before.corp.credits - 2);
    expect(after.corp.clicks).toBe(before.corp.clicks - 1);
    expect(after.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
    expect(strength(after, f.ice)).toBe(beforeStrength + 3);
    expect(after.cardInstances[f.other]!.counters?.strain ?? 0).toBe(
      pair ? 0 : 1,
    );
    expect(after.cardInstances[f.untouched]).toEqual(
      before.cardInstances[f.untouched],
    );
    const changes =
      after.eventLog
        .at(-1)!
        .publicPayload.resolvedEffects?.filter(
          (e) => e.kind === "counter_change",
        ) ?? [];
    expect(changes).toHaveLength(ids.length);
    expect(
      changes.map((e) => ({
        scope: e.counterMutation?.scope,
        amount: e.counterMutation?.amount,
      })),
    ).toEqual(
      expect.arrayContaining(
        ids.map((id) => {
          const fort = before.corp.servers.find((s) => s.ice.includes(id))!;
          return {
            scope: {
              kind: "installed_corp_card",
              serverId: fort.id,
              area: "ice",
              positionKey: `ice:${fort.ice.indexOf(id)}`,
            },
            amount: before.cardInstances[id]!.counters!.strain,
          };
        }),
      ),
    );
    expect(after.randomCounter).toBe(before.randomCounter);
    expect(hashState(before)).toBe(initialHash);
    assertReplay(before, after);
    const again = apply(after, selection(after, f.source, [f.untouched]));
    expect(again.corp.credits).toBe(before.corp.credits - 4);
    expect(again.corp.clicks).toBe(before.corp.clicks - 2);
    assertReplay(before, again);
  },
);

it("repairs unrezzed and overloaded ICE without rezzing, maintenance, or revealing hidden identities", () => {
  const f = fixture();
  f.state.cardInstances[f.ice]!.maintenance = true;
  f.state.cardInstances[f.ice]!.counters = { strain: 20, power: 2 };
  f.state.cardInstances[f.other]!.rezzed = false;
  f.state.cardInstances[f.other]!.faceup = false;
  const after = apply(f.state, selection(f.state, f.source, [f.ice, f.other]));
  expect(after.cardInstances[f.ice]!.maintenance).toBe(true);
  expect(after.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
  expect(after.cardInstances[f.other]!.rezzed).toBe(false);
  expect(after.cardInstances[f.other]!.counters?.strain ?? 0).toBe(0);
  for (const side of ["corp", "runner"] as const) {
    const payload = JSON.stringify(
      getPlayerView(after, side).publicEvents.at(-1),
    );
    expect(payload).not.toContain("corpIceCounterRepair");
    expect(payload).not.toContain("iceCounterTargetBindingJson");
    expect(payload).not.toContain("Ice Wall");
  }
  assertReplay(f.state, after);
});

it.each([
  "credits",
  "clicks",
  "unrezzed",
  "inactive",
  "runner",
  "timing",
  "no_targets",
] as const)("does not offer an unaffordable or inactive repair: %s", (kind) => {
  const f = fixture();
  if (kind === "credits") f.state.corp.credits = 1;
  if (kind === "clicks") f.state.corp.clicks = 0;
  if (kind === "unrezzed") f.state.cardInstances[f.source]!.rezzed = false;
  if (kind === "inactive") {
    const action = selection(f.state, f.source, [f.ice]);
    f.state.cardInstances[f.source]!.maintenance = true;
    // This card cannot itself enter maintenance; exercise the neutral source
    // guard without manufacturing a normal maintenance action for it.
    expect(() =>
      validateIceCounterRemoval(f.state, f.source, action, effect),
    ).toThrow("ICE_COUNTER_TARGET_INVALID");
    return;
  }
  if (kind === "runner") f.state.activeSide = "runner";
  if (kind === "timing") f.state.timingPoint = "runner_action.main";
  if (kind === "no_targets")
    for (const id of [f.ice, f.other, f.untouched])
      delete f.state.cardInstances[id]!.counters!.strain;
  expect(repairs(f.state, f.source)).toEqual([]);
});

it("rejects malformed, changed and stale complete bindings before any payment or partial mutation", () => {
  const f = fixture();
  const action = selection(f.state, f.source, [f.ice, f.other]);
  for (const change of [
    "duplicate",
    "missing",
    "definition",
    "counter",
    "moved",
    "hq",
    "extra",
  ] as const) {
    const state = structuredClone(f.state);
    const broken = structuredClone(action);
    if (change === "duplicate")
      broken.payload!.iceCounterSecondTargetId = broken.payload!.targetCardId!;
    if (change === "missing") delete broken.payload!.iceCounterSecondTargetId;
    if (change === "definition")
      broken.payload!.iceCounterSecondTargetDefinitionId = 691;
    if (change === "counter")
      delete state.cardInstances[f.other]!.counters!.strain;
    if (change === "moved") {
      const rd = state.corp.servers.find((s) => s.id === "rd")!;
      rd.ice = rd.ice.filter((id) => id !== f.other);
      state.corp.servers.find((s) => s.id === "hq")!.ice.push(f.other);
      state.cardInstances[f.other]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: "hq",
      };
    }
    if (change === "hq")
      broken.payload!.iceCounterSecondTargetId = addCorpCardToHqForTest(
        state,
        691,
        "not-installed",
      );
    if (change === "extra") broken.payload!.iceCounterTargetBindingJson = "[]";
    const hash = hashState(state);
    expect(() =>
      validateIceCounterRemoval(state, f.source, broken, effect),
    ).toThrow(/ICE_COUNTER/);
    expect(hashState(state)).toBe(hash);
  }
  const next = apply(f.state, offer(f.state, "corp", "gain_credit"));
  const rejected = applyAction(next, {
    matchId: next.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion,
  });
  expect(rejected.ok).toBe(false);
  expect(next.cardInstances[f.ice]!.counters?.strain).toBe(3);
  expect(next.cardInstances[f.other]!.counters?.strain).toBe(1);
});
