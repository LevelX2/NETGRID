import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c39_atlas.card-spec";
import { effectiveIceRunSubroutines } from "../../../packages/engine/src/game/run/effective-ice-run-subroutines";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";
import {
  removeFromAllZones,
  uninstallCorpInstalledCardToHq,
} from "../../../packages/engine/src/game/state/zone-mutation";
import { derezInstalledCorpIce } from "../../../packages/engine/src/mechanics/corp-ice-derez";
import {
  main,
  start,
  overload,
  strength,
  finish,
  assertReplay,
  apply,
  choose,
  offer,
} from "./fixture";

it("binds the approved CardSpec, exact printing and Studio source with a closed effect contract", () => {
  const spec = authoredCardSpecByDefinitionId(699)!;
  expect(spec.identity).toMatchObject({
    title: "Atlas",
    side: "corp",
    cardType: "ice",
  });
  expect(spec.engine.characteristics.numeric.rezCost).toBe(5);
  expect(spec.engine.characteristics.strength).toEqual({
    kind: "fixed",
    value: 3,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(["wall"]);
  expect(spec.engine.unique).toBeUndefined();
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c39",
    collectorNumber: "MW-C39",
    rarity: "rare",
  });
  expect(spec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-58cb4d8e-f626-48d7-8bf7-c373b63e4166:c21712ee8df780f41f9d5f5d7ea0404ea25fe390d8eacff065f3719f9e9064b7",
  );
  for (const patch of [
    { amount: 0 },
    { duration: "turn" },
    { minimumTargets: -1 },
    { target: "chosen_ice" },
  ]) {
    const invalid = structuredClone(cardSpec);
    Object.assign(invalid.engine.fortRunWindows[0]!, patch);
    expect(() => assertCardSpecContract(invalid)).toThrow(
      /requires source overload/,
    );
  }
});

it("permits paying for the fort aura with no other ICE yet", () => {
  const started = start(main({ targets: 0 }));
  const after = overload(started.state);
  expect(after.cardInstances[started.sources[0]!]!.maintenance).toBe(true);
  expect(after.run!.runIceStrengthBonuses![0]?.targetFortId).toBe(started.fort);
  expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
    runStartStrength: { serverId: started.fort, runId: started.state.run!.runId, sourceIcePosition: 0 },
    runStartStrengthTargetCount: 0,
    runStartStrengthTargetPositions: "",
  });
  assertReplay(started.initial, after);
});
it.each(["unrezzed", "overloaded"] as const)(
  "offers no overload when %s and never creates a late rez window",
  (condition) => {
    const f = main({ targets: 1 });
    const source = f.state.cardInstances[f.sources[0]!]!;
    if (condition === "unrezzed") {
      source.rezzed = false;
      source.faceup = false;
    }
    if (condition === "overloaded") source.maintenance = true;
    let { state, initial } = start(f);
    expect(
      state.pendingChoice?.options.some((o) =>
        o.id.startsWith("ice_strength_"),
      ) ?? false,
    ).toBe(false);
    if (condition === "unrezzed") {
      state = apply(
        state,
        offer(state, "corp", (a) => a.type === "rez_ice"),
      );
      expect(state.pendingChoice).toBeUndefined();
    }
    if (condition !== "overloaded")
      expect(
        effectiveIceRunSubroutines(
          state,
          f.sources[0]!,
          CARD_DEFINITIONS_BY_ID[699]!,
        ),
      ).toHaveLength(1);
    assertReplay(initial, state);
  },
);

it("pays shutdown once, binds concealed ICE without leaking identity, survives JSON reconnect and clears only the bonus at run end", () => {
  const f = start(main({ hidden: true }));
  const base = f.targets.map((id) => strength(f.state, id)!);
  const before = hashState(f.state);
  expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
  expect(
    JSON.stringify(getPlayerView(f.state, "runner").publicEvents.at(-1)),
  ).not.toContain(f.targets[0]!);
  let state = overload(f.state);
  expect(hashState(f.state)).toBe(before);
  expect(state.corp.credits).toBe(f.state.corp.credits);
  expect(state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
  expect(
    effectiveIceRunSubroutines(
      state,
      f.sources[0]!,
      CARD_DEFINITIONS_BY_ID[699]!,
    ),
  ).toHaveLength(0);
  expect(strength(state, f.targets[1]!)).toBe(base[1]! + 3);
  expect(state.run!.runIceStrengthBonuses).toMatchObject([
    { targetFortId: f.fort, sourceCardInstanceId: f.sources[0] },
  ]);
  const hiddenIndex = state.corp.servers
    .find((s) => s.id === f.fort)!
    .ice.indexOf(f.targets[0]!);
  const hidden = getPlayerView(state, "runner").servers.find(
    (s) => s.id === f.fort,
  )!.ice[hiddenIndex]!;
  expect(hidden.known).toBe(false);
  expect(hidden.definitionId).toBeUndefined();
  expect(hidden.strength).toBeUndefined();
  const event = getPlayerView(state, "runner").publicEvents.at(-1)!;
  expect(event.publicPayload).toMatchObject({
    runStartStrength: { serverId: f.fort, runId: f.state.run!.runId, sourceIcePosition: 2 },
    runStartStrengthAmount: 3,
    runStartStrengthTargetCount: 2,
  });
  expect(JSON.stringify(event)).not.toContain(f.targets[0]!);
  expect(JSON.stringify(event)).not.toContain('"targetDefinitionId":491');
  const restored = JSON.parse(JSON.stringify(state)) as typeof state;
  expect(hashState(restored)).toBe(hashState(state));
  expect(f.targets.map((id) => strength(restored, id))).toEqual(
    f.targets.map((id) => strength(state, id)),
  );
  state = finish(state);
  expect(f.targets.map((id) => strength(state, id))).toEqual(base);
  expect(state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  assertReplay(f.initial, state);
});

it("stacks independent copies without restoring their subroutines, including an already overloaded target", () => {
  const f = main({ copies: 2, targets: 1, targetDefinition: 699 });
  f.state.cardInstances[f.targets[0]!]!.maintenance = true;
  f.state.cardInstances[f.targets[0]!]!.counters = { strain: 8 };
  const begun = start(f);
  expect(strength(begun.state, f.targets[0]!)).toBe(0);
  let state = overload(begun.state, f.sources[0]);
  for (const side of ["corp", "runner"] as const) {
    const [opened, paid] = getPlayerView(state, side).publicEvents.slice(-2);
    const origin = { serverId: f.fort, runId: begun.state.run!.runId };
    const first = { sourceDefinitionId: 699, icePosition: 1 };
    const second = { sourceDefinitionId: 699, icePosition: 2 };
    expect(opened!.publicPayload.runStartStrength).toEqual({ ...origin, sources: [first, second] });
    expect(paid!.publicPayload.runStartStrength).toEqual({
      ...origin, sourceDefinitionId: 699, sourceIcePosition: 1, sources: [second],
    });
  }
  state = overload(state, f.sources[1]);
  // Clamp only the total: printed 3 + two paid bonuses of 3 - eight strain = 1.
  expect(strength(state, f.targets[0]!)).toBe(1);
  expect(state.cardInstances[f.targets[0]!]!.counters).toEqual({ strain: 8 });
  for (const id of f.sources) {
    expect(strength(state, id)).toBe(6);
    expect(
      effectiveIceRunSubroutines(state, id, CARD_DEFINITIONS_BY_ID[699]!),
    ).toHaveLength(0);
  }
  assertReplay(begun.initial, state);
});

it("keeps the paid bonus on the fort when ICE moves or new ICE arrives, even after source loss", () => {
  const f = start(main());
  const state = overload(f.state);
  const target = f.targets[0]!;

  const original = state.corp.servers.find((s) => s.id === f.fort)!;
  original.ice = original.ice.filter((id) => id !== target);
  state.corp.servers.find((s) => s.id === "hq")!.ice.push(target);
  state.cardInstances[target]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  expect(strength(state, target)).toBe(2);
  uninstallCorpInstalledCardToHq(state, f.sources[0]!);
  expect(strength(state, target)).toBe(2);
  const added = Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === 491 &&
      c.zone.side === "corp" &&
      (c.zone.zone === "hq" || c.zone.zone === "rd"),
  )!.instanceId;
  removeFromAllZones(state, added);
  original.ice.push(added);
  Object.assign(state.cardInstances[added]!, {
    rezzed: true,
    zone: { side: "corp", zone: "serverIce", serverId: f.fort },
  });
  expect(strength(state, added)).toBe(5);
  uninstallCorpInstalledCardToHq(state, target);
  state.corp.hq = state.corp.hq.filter((id) => id !== target);
  state.corp.servers.find((s) => s.id === "hq")!.ice.push(target);
  Object.assign(state.cardInstances[target]!, {
    rezzed: true,
    zone: { side: "corp", zone: "serverIce", serverId: "hq" },
  });
  expect(strength(state, target)).toBe(2);
});

it.each(["jack", "success"] as const)(
  "ends every bonus on %s without clearing overload or carrying it to the next run",
  (end) => {
    const f = main({
      targets: 1,
      fort: "archives",
      targetDefinition: end === "success" ? 699 : 491,
    });
    if (end === "success") {
      f.state.cardInstances[f.targets[0]!]!.maintenance = true;
    }
    const begun = start(f);
    let state = finish(overload(begun.state), end === "jack");
    expect(state.cardInstances[f.sources[0]!]!.maintenance).toBe(true);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === f.fort,
      ),
    );
    expect(state.run?.runIceStrengthBonuses).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    assertReplay(begun.initial, state);
  },
);

it("revalidates full targets and stateVersion before paying and rejects a subset forged into the choice", () => {
  const f = start(main());
  const choice = f.state.pendingChoice!;
  const option = choice.options.find((o) => o.id.startsWith("ice_strength_"))!;
  const action = offer(f.state, "corp", (a) => a.type === "resolve_choice");
  const stale = applyAction(f.state, {
    matchId: f.state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: f.state.stateVersion - 1,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [option.id],
    },
  });
  expect(stale.ok).toBe(false);
  const forged = structuredClone(f.state);
  forged.pendingChoice!.options.find(
    (o) => o.id === option.id,
  )!.metadata!.targetCardIds = f.targets[0]!;
  const before = hashState(forged);
  expect(() => choose(forged, option.id)).toThrow();
  expect(hashState(forged)).toBe(before);
  expect(forged.cardInstances[f.sources[0]!]!.maintenance).toBeUndefined();
});

it("uses ordinary paid maintenance, respects its costs and never rezzes the derezzed source", () => {
  const f = main();
  const id = f.sources[0]!;
  f.state.cardInstances[id]!.maintenance = true;
  derezInstalledCorpIce(f.state, id);
  f.state.corp.credits = 2;
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "repair_card" && a.source === id,
    ),
  ).toBe(false);
  f.state.corp.credits = 3;
  const before = structuredClone(f.state);
  const state = apply(
    f.state,
    offer(f.state, "corp", (a) => a.type === "repair_card" && a.source === id),
  );
  expect(state.corp.credits).toBe(0);
  expect(state.corp.clicks).toBe(before.corp.clicks - 1);
  expect(state.cardInstances[id]!.maintenance).toBeUndefined();
  expect(state.cardInstances[id]!.rezzed).toBe(false);
  assertReplay(before, state);
});
