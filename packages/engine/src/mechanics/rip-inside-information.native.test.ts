import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { insideInformation, insideInformationFixture, preventSubroutine } from "../../../../tests/cards/inside-information/fixture";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";

it("prevents the real copied Trace once, without breaking it or exposing another resource", () => {
  const f = insideInformationFixture({ copies: 2 });
  const initial = f.encountered, before = getPlayerView(initial, "corp");
  expect(initial.cardInstances[f.resource]).toMatchObject({ faceup: false });
  expect(JSON.stringify(before)).not.toContain('"definitionId":1314');
  const alternate = apply(initial, "runner", (a) => a.type === "continue_run");
  expect(alternate.trace).toMatchObject({ sourceCardInstanceId: f.source, sourceRunId: initial.run!.runId });
  const offer = getLegalActions(initial, "runner").find((a) => a.source === f.resource && a.payload?.runnerAbility === preventSubroutine)!;
  expect(offer.type).toBe("trigger_ability");
  expect(offer.costs).toEqual([{ credits: 2, trashInstalledCardId: f.resource }]);
  const index = offer.payload!.insideInformationSubroutineIndex as number;
  expect(offer.payload).toMatchObject({ targetIceId: f.source, insideInformationSubroutineType: "initiate_trace" });
  const used = apply(initial, "runner", (a) => a.actionId === offer.actionId);
  expect(used.cardInstances[f.resource]).toMatchObject({ faceup: true, zone: { zone: "heap" } });
  expect(used.runner.rig.resources).not.toContain(f.resource);
  expect(used.cardInstances[f.resources[1]!]?.faceup).toBe(false);
  expect(used.runner.credits).toBe(initial.runner.credits - 2);
  expect(used.run?.ignoredSubroutineIndexes).toContain(index);
  expect(used.run?.brokenSubroutineIndexes ?? []).not.toContain(index);
  expect(getLegalActions(used, "runner").some((a) => a.payload?.runnerAbility === preventSubroutine && a.payload.insideInformationSubroutineIndex === index)).toBe(false);
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(used, side).publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])).toContainEqual(expect.objectContaining({
      kind: "prevent_ice_subroutine", sourceDefinitionId: insideInformation, targetCardDefinitionId: 1312,
      subroutineType: "initiate_trace", subroutineIndex: index, paidCredits: 2,
    }));
  const passed = apply(used, "runner", (a) => a.type === "continue_run");
  expect(passed.trace).toBeUndefined();
  expect(validateGameState(passed).ok).toBe(true);
  expect(replayEvents(initial, passed.eventLog.slice(initial.eventLog.length)).actualFinalStateHash).toBe(hashState(passed));
});

it("does not offer prevention outside the encounter or without two credits", () => {
  const f = insideInformationFixture({ credits: 1 });
  for (const state of [f.state, f.approach, f.encountered])
    expect(getLegalActions(state, "runner").some((a) => a.payload?.runnerAbility === preventSubroutine)).toBe(false);
  expect(f.encountered.cardInstances[f.resource]?.faceup).toBe(false);
});

it("quotes Laser Wire's two effects independently and leaves the untargeted subroutine intact", () => {
  const f = insideInformationFixture({ temporary: false, target: "mixed" });
  const before = f.encountered;
  const offers = getLegalActions(before, "runner").filter((a) => a.payload?.runnerAbility === preventSubroutine);
  expect(offers.map((a) => a.payload!.insideInformationSubroutineType).sort()).toEqual(["do_damage", "end_the_run"]);
  expect(new Set(offers.map((a) => a.actionId)).size).toBe(2);
  const damage = offers.find((a) => a.payload?.targetIceId === f.source && a.payload?.insideInformationSubroutineType === "do_damage")!;
  const end = offers.find((a) => a.payload?.targetIceId === f.source && a.payload?.insideInformationSubroutineType === "end_the_run")!;
  expect(damage).toBeDefined();
  expect(end).toBeDefined();
  const noDamage = apply(before, "runner", (a) => a.actionId === damage!.actionId);
  expect(noDamage.runner.clicks).toBe(before.runner.clicks);
  expect(noDamage.run?.ignoredSubroutineIndexes).toEqual([damage.payload!.insideInformationSubroutineIndex]);
  expect(noDamage.runner.heap).toContain(f.resource);
  const ended = apply(noDamage, "runner", (a) => a.type === "continue_run");
  expect(ended.runner.grip).toEqual(before.runner.grip);
  expect(ended.run).toBeUndefined();
  const noEnd = apply(before, "runner", (a) => a.actionId === end!.actionId);
  expect(noEnd.run?.ignoredSubroutineIndexes).toEqual([end.payload!.insideInformationSubroutineIndex]);
  const damageResolves = apply(noEnd, "runner", (a) => a.type === "continue_run");
  expect(damageResolves.runner.grip.length).toBeLessThan(before.runner.grip.length);
  expect(damageResolves.run).toBeDefined();
});
