import { grantRunnerTagAvoidanceForTest, runnerTagAvoidanceRemaining } from "../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  abilities,
  apply,
  assertReplay,
  exposures,
  profile,
  rez,
} from "./fixture";
it("checks the tag when rezzing and again when using the paid tag ability", () => {
  const off = profile({ tagged: false });
  expect(
    getLegalActions(off.state, "corp").some(
      (a) => a.type === "rez_card" && a.source === off.source,
    ),
  ).toBe(false);
  const f = profile();
  let s = rez(f.state, f.source);
  const add = abilities(s, f.source).find((a) =>
    a.costs.some((c) => c.credits === 5),
  )!;
  expect(add).toBeDefined();
  const after = apply(s, add);
  expect(after.runner.tags).toBe(2);
  expect(after.corp.credits).toBe(s.corp.credits - 5);
  expect(after.corp.clicks).toBe(s.corp.clicks);
  assertReplay(f.state, after);
  s = structuredClone(s);
  s.runner.tags = 0;
  expect(
    abilities(s, f.source).some((a) => a.costs.some((c) => c.credits === 5)),
  ).toBe(false);
  expect(exposures(s, f.source)).toHaveLength(2);
  const old = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: add.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  expect(old.ok).toBe(false);
});

it("binds two same-name concealed copies to distinct slots and exposes only the chosen one", () => {
  const f = profile();
  const rezzed = rez(f.state, f.source);
  const slots = getPlayerView(rezzed, "corp")
    .opponent.rig!.filter((card) => !card.known && card.hiddenRunnerResource)
    .map((card) => card.instanceId);
  const [firstSlot, secondSlot] = slots;
  const offers = exposures(rezzed, f.source);
  expect(offers).toHaveLength(2);
  expect(new Set(offers.map((a) => a.actionId)).size).toBe(2);
  expect(offers.map((a) => a.payload?.hiddenResourceSlotId).sort()).toEqual(
    slots.slice().sort(),
  );
  expect(new Set(slots).size).toBe(2);
  for (const id of [f.a, f.b]) expect(JSON.stringify(offers)).not.toContain(id);
  expect(JSON.stringify(offers)).not.toContain("Bolt-hole");
  const second = offers.find(
    (a) => a.payload?.hiddenResourceSlotId === secondSlot,
  )!;
  const after = apply(rezzed, second);
  expect(after.corp.clicks).toBe(rezzed.corp.clicks - 1);
  expect(after.corp.credits).toBe(rezzed.corp.credits);
  expect(after.cardInstances[f.b]!.faceup).toBe(false);
  for (const side of ["runner", "corp"] as const) {
    const receipt = getPlayerView(after, side).publicEvents.at(
      -1,
    )?.publicPayload;
    expect(receipt).toMatchObject({
      concealedRunnerResourceExposed: true,
      publicRevealDefinitionId: 190,
      hiddenResourceSlotId: secondSlot,
    });
  }
  assertReplay(f.state, after);
  const alt = apply(
    rezzed,
    offers.find((a) => a.payload?.hiddenResourceSlotId === firstSlot)!,
  );
  expect(
    getPlayerView(alt, "corp").publicEvents.at(-1)?.publicPayload
      .hiddenResourceSlotId,
  ).toBe(firstSlot);
  assertReplay(f.state, alt);
});

it("makes no action offer for face-up resources", () => {
  const f = profile({ hidden: false });
  const s = rez(f.state, f.source);
  expect(exposures(s, f.source)).toHaveLength(0);
});

it("pays the five credits once and honors ordinary tag avoidance", () => {
  const f = profile();
  grantRunnerTagAvoidanceForTest(f.state);
  const s = rez(f.state, f.source);
  const add = abilities(s, f.source).find((a) =>
    a.costs.some((c) => c.credits === 5),
  )!;
  const after = apply(s, add);
  expect(after.runner.tags).toBe(1);
  expect(runnerTagAvoidanceRemaining(after)).toBe(0);
  expect(after.corp.credits).toBe(s.corp.credits - 5);
  assertReplay(f.state, after);
});
