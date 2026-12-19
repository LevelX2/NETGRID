import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  createRunnerInstalledTrashImminentEvent,
  openEventModificationWindow,
} from "../../../packages/engine/src/game/damage/damage-core";
import { collectRuntimeTrashPreventionCandidates } from "../../../packages/engine/src/game/damage/prevention-sources";
import {
  fixture,
  encounter,
  threaten,
  protect,
  apply,
  choose,
  offer,
  assertReplay,
} from "./fixture";
import type { GameState } from "../../../packages/shared/src/index";

// Direct common-owner fixture: binds a complete hypothetical ICE packet, then uses native choices.
function packet(state: GameState, targets: string[], ice: string) {
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    targets,
    "test_ice_packet",
    "sequential",
    ice,
    state.cardInstances[ice]!.definitionId,
  );
  const action = structuredClone(offer(state, "runner", "continue_run"));
  expect(openEventModificationWindow(state, event, action)).toBe(true);
  state.stateVersion++;
  return state;
}
it("protects only one target per copy and permits other copies in the same packet", () => {
  const f = fixture([712, 712, 224, 686]),
    [first, second] = f.installed[712]!,
    a = f.installed[224]![0]!,
    b = f.installed[686]![0]!;
  let s = packet(encounter(f), [a, b], f.ice);
  const before = structuredClone(s);
  s = protect(s, first!, a);
  expect(s.pendingChoice).toBeDefined();
  expect(s.runner.rig.programs).toContain(a);
  expect(s.runner.rig.programs).toContain(b);
  expect(
    s.pendingChoice!.options.some(
      (o) => o.metadata?.sourceCardInstanceId === first,
    ),
  ).toBe(false);
  s = protect(s, second!, b);
  expect(s.runner.rig.programs).toEqual(expect.arrayContaining([a, b]));
  expect(s.runner.credits).toBe(before.runner.credits - 2);
  assertReplay(before, s);
});
it("resolves unprotected targets once and gives no protection to a separate later effect", () => {
  const f = fixture([712, 224, 686]),
    source = f.installed[712]![0]!,
    a = f.installed[224]![0]!,
    b = f.installed[686]![0]!;
  let s = packet(encounter(f), [a, b], f.ice);
  const before = structuredClone(s);
  s = protect(s, source, a);
  expect(s.runner.rig.programs).toContain(a);
  expect(s.runner.heap.filter((id) => id === b)).toHaveLength(1);
  const later = createRunnerInstalledTrashImminentEvent(
    s,
    [a],
    "separate_effect",
    "sequential",
    f.ice,
    691,
  );
  expect(collectRuntimeTrashPreventionCandidates(s, later)).toEqual([]);
  assertReplay(before, s);
});
it("protects hidden programs from ICE and non-ICE sources only during a run", () => {
  const f = fixture([712, 224], 97),
    target = f.installed[224]![0]!,
    source = f.installed[712]![0]!;
  let s = encounter(f);
  s.cardInstances[target]!.faceup = false;
  const event = createRunnerInstalledTrashImminentEvent(
    s,
    [target],
    "non_sentry_packet",
    "sequential",
    f.ice,
    97,
  );
  expect(collectRuntimeTrashPreventionCandidates(s, event)).toHaveLength(1);
  expect(
    collectRuntimeTrashPreventionCandidates(s, {
      ...event,
      source: { kind: "card", instanceId: source, definitionId: 712 },
    }),
  ).toHaveLength(1);
  const outside = structuredClone(s);
  delete outside.run;
  outside.phase = "runner_action_phase";
  expect(collectRuntimeTrashPreventionCandidates(outside, event)).toEqual([]);
  s = packet(s, [target], f.ice);
  const before = structuredClone(s);
  s = protect(s, source, target);
  expect(s.cardInstances[target]!.faceup).toBe(false);
  for (const side of ["runner", "corp"] as const) {
    const last = getPlayerView(s, side).publicEvents.at(-1)!;
    expect(last.publicPayload.preventedPublicCardDefinitionIds).toBe("");
  }
  assertReplay(before, s);
});
it("finishes the same target choice through normal bank support before paying or overloading", () => {
  const f = fixture([712, 224, 191]),
    source = f.installed[712]![0]!,
    target = f.installed[224]![0]!,
    bank = f.installed[191]![0]!;
  f.state.runner.credits = 1;
  const before = structuredClone(f.state);
  let s = protect(threaten(encounter(f), target), source, target);
  expect(s.runnerCostPenaltySupportWindow).toBeDefined();
  expect(s.cardInstances[source]!.maintenance).toBeUndefined();
  expect(s.runner.rig.programs).toContain(target);
  s = apply(
    s,
    offer(s, "runner", "activated_card_ability", (a) => a.source === bank),
  );
  s = choose(s, target);
  expect(s.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(s.cardInstances[source]!.maintenance).toBe(true);
  expect(s.runner.rig.programs).toContain(target);
  expect(s.runner.credits).toBe(3);
  assertReplay(before, s);
});
it("maintains the overload across a turn, applies Pit Crew's normal repair discount and opens Back Online", () => {
  const f = fixture([712, 224, 677, 694]),
    source = f.installed[712]![0]!,
    target = f.installed[224]![0]!;
  let s = protect(threaten(encounter(f), target), source, target);
  while (s.run) s = apply(s, offer(s, "runner", "continue_run"));
  s = apply(s, offer(s, "runner", "end_turn"));
  s = apply(s, offer(s, "corp", "mandatory_draw"));
  s = apply(s, offer(s, "corp", "end_turn"));
  if (s.pendingChoice?.source === "discard_phase")
    s = choose(s, s.pendingChoice.options[0]!.id);
  expect(s.cardInstances[source]!.maintenance).toBe(true);
  const before = structuredClone(s),
    credits = s.runner.credits,
    clicks = s.runner.clicks;
  s = apply(
    s,
    offer(s, "runner", "repair_card", (a) => a.source === source),
  );
  expect(s.runner.credits).toBe(credits - 1);
  expect(s.runner.clicks).toBe(clicks - 1);
  expect(s.runnerTurnFlags?.maintenanceBonusRunSource).toBe(694);
  s = apply(
    s,
    offer(
      s,
      "runner",
      "start_run",
      (a) => a.payload?.optionalBonusRun === true,
    ),
  );
  expect(s.run).toBeDefined();
  expect(s.runner.clicks).toBe(clicks - 1);
  expect(s.cardInstances[source]!.maintenance).toBeUndefined();
  assertReplay(before, s);
});
