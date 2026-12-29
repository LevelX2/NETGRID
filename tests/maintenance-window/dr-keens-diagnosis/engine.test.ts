import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r43_dr-keens-diagnosis.card-spec";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../../../packages/cards/src/card-spec-validation";
import { icebreakerStrengthModifier } from "../../../packages/engine/src/ability-engine/icebreaker-strength-modifiers";
import { moveRunnerCardToGrip } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  choose,
  offer,
  fixture,
  strength,
  strengthChanges,
  assertReplay,
  DIAGNOSIS,
} from "./fixture";

it("binds the approved bilingual Uncommon, values and exact studio source; validates the closed modifier", () => {
  const spec = finalizeCardSpec(cardSpec);
  expect(spec.identity.cardDefinitionId).toBe(713);
  expect(spec.text.localizations?.de?.title).toBe("Dr. Keens Diagnose");
  expect(spec.engine.characteristics).toMatchObject({
    subtypes: [],
    numeric: { installCost: 1, memoryCost: 1 },
    strength: { kind: "not_applicable" },
  });
  expect(spec.engine.unique).toBeUndefined();
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r43",
    collectorNumber: "MW-R43",
    rarity: "uncommon",
  });
  expect(spec.rules.references[0]!.reference).toBe(
    "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-b5718873-bf5f-4186-b443-2bc5ab2023e0:e1c7be3b68824cdc13edcfa3bfbdc18a9bc4c3aff68a02bb185ab6f519190cc6",
  );
  for (const change of [
    { minimum: 0 },
    { counterType: "virus" },
    { snapshot: true },
  ]) {
    const bad = structuredClone(cardSpec);
    Object.assign(bad.engine.modifiers[0]!.condition, change);
    expect(() => assertCardSpecContract(bad)).toThrow();
  }
});

it("recomputes the threshold, stacks copies and excludes other markers and inactive recipients/sources", () => {
  const f = fixture({ strain: 1, copies: 2 });
  expect(strength(f.before, f.breaker)).toBe(2);
  expect(strength(f.state, f.breaker)).toBe(6);
  expect(strength(f.state, f.sources[0]!)).toBeUndefined();
  const ice = f.state.cardInstances[f.ice]!;
  ice.counters = { strain: 8 };
  expect(strength(f.state, f.breaker)).toBe(6);
  expect(getPlayerView(f.state, "runner").run?.encounteredIce?.strength).toBe(
    0,
  );
  ice.counters = { virus: 3 };
  expect(strength(f.state, f.breaker)).toBe(2);
  ice.maintenance = true;
  expect(icebreakerStrengthModifier(f.state, f.breaker)).toBe(0);
  ice.counters = { strain: 1 };
  expect(strength(f.state, f.breaker)).toBe(6);
  delete ice.maintenance;
  f.state.cardInstances[f.sources[0]!]!.maintenance = true;
  expect(strength(f.state, f.breaker)).toBe(4);
  f.state.cardInstances[f.breaker]!.maintenance = true;
  expect(strength(f.state, f.breaker)).toBe(2);
  delete f.state.cardInstances[f.breaker]!.maintenance;
  expect(strength(f.state, f.breaker)).toBe(4);
  moveRunnerCardToGrip(f.state, DIAGNOSIS);
  // One active copy remains; a card in Grip contributes nothing.
  expect(strength(f.state, f.breaker)).toBe(4);
  ice.counters = {};
  expect(strength(f.state, f.breaker)).toBe(2);
});

it("offers and pays a newly possible native multi-break; rejects stale strength without charging and replays", () => {
  const f = fixture({ strain: 1 });
  const action = offer(
    f.state,
    "runner",
    "break_subroutine",
    (a) => a.source === f.breaker && a.subroutineIndexes?.length === 2,
  );
  expect(action.costs).toEqual([{ credits: 1 }]);
  const stale = structuredClone(f.state);
  moveRunnerCardToGrip(stale, DIAGNOSIS);
  const hash = hashState(stale);
  expect(
    applyAction(stale, {
      matchId: stale.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: stale.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(stale)).toBe(hash);
  expect(
    getLegalActions(stale, "runner").some((a) => a.type === "break_subroutine"),
  ).toBe(false);
  const after = apply(f.state, action);
  expect(after.runner.credits).toBe(f.state.runner.credits - 1);
  expect(after.run!.brokenSubroutineIndexes).toEqual([0, 1]);
  const ended = apply(after, offer(after, "runner", "continue_run"));
  expect(strength(ended, f.breaker)).toBe(2);
  expect(
    strengthChanges(ended).map((e) => [
      e.sourceCardInstanceId,
      e.targetCardInstanceId,
      e.amount,
    ]),
  ).toEqual([
    [publicInstallationOf(f.state, f.sources[0]!), publicInstallationOf(f.state, f.breaker), 2],
    [publicInstallationOf(f.state, f.sources[0]!), publicInstallationOf(f.state, f.breaker), -2],
  ]);
  assertReplay(f.before, ended);
  expect(after.runner.rig.programs).toContain(f.breaker);
  expect(strength(structuredClone(after), publicInstallationOf(after, f.breaker), "corp")).toBe(4);
});

it.each([false, true])(
  "applies Maultier's immediate counter in installed/temporary encounter (temporary=%s)",
  (temporary) => {
    const f = fixture({ ice: 691, temporary });
    expect(strength(f.state, f.breaker)).toBe(2);
    expect(strength(choose(f.state, "decline"), f.breaker)).toBe(2);
    let state = choose(f.state, "use");
    expect(strength(state, f.breaker)).toBe(4);
    expect(state.cardInstances[f.ice]!.counters?.strain).toBe(1);
    // Diagnosis never changes the code-gate breaker's subtype restriction.
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "break_subroutine",
      ),
    ).toBe(false);
    if (temporary) {
      expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
      expect(state.corp.servers.every((s) => !s.ice.includes(f.ice))).toBe(
        true,
      );
    }
    // Resolve the native trash subroutine and remove the source; the bonus ends immediately.
    state = apply(state, offer(state, "runner", "continue_run"));
    state = choose(
      state,
      state.pendingChoice!.options.find((o) => o.value === f.sources[0])!.id,
    );
    expect(strength(state, f.breaker)).toBe(2);
    while (state.run?.phase === "encounter_ice") {
      state = apply(state, offer(state, "runner", "continue_run"));
    }
    expect(strength(state, f.breaker)).toBe(2);
    if (temporary)
      expect(state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    assertReplay(f.before, state);
  },
);

it("does not grant a bonus for delayed strain until the next encounter", () => {
  const f = fixture({ ice: 703 });
  f.state.runner.clicks = 2;
  const before = structuredClone(f.state);
  let state = choose(f.state, "use");
  expect(strength(state, f.breaker)).toBe(2);
  state = apply(state, offer(state, "runner", "continue_run"));
  expect(state.run).toBeUndefined();
  expect(state.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(strength(state, f.breaker)).toBe(2);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = choose(state, "decline");
  expect(strength(state, f.breaker)).toBe(4);
  assertReplay(before, state);
});
