import { expect, it } from "vitest";
import {
  apply,
  assertReplay,
  corpTrash,
  install,
  kelpFixture,
  nextRunner,
  offer,
  toCorp,
} from "./fixture";

const bits = (state: ReturnType<typeof kelpFixture>["s"], id: string) =>
  state.cardInstances[id]!.counters?.bit ?? 0;

it("loads at the following start, pays exactly one next time, and loads again without an extra action", () => {
  const f = kelpFixture();
  const tank = f.tanks[0]!;
  const installed = install(f.s, tank);
  expect(bits(installed, tank)).toBe(0);
  const a = nextRunner(installed);
  expect(a.pendingChoice).toBeUndefined();
  expect(bits(a, tank)).toBe(1);
  expect(a.runner.credits).toBe(installed.runner.credits);
  const b = nextRunner(a);
  expect(bits(b, tank)).toBe(0);
  expect(b.runner.credits).toBe(installed.runner.credits + 1);
  const c = nextRunner(b);
  expect(bits(c, tank)).toBe(1);
  expect(c.runner.credits).toBe(b.runner.credits);
  assertReplay(installed, c);
});

it("resolves independent copies in one turn even when one pays and the other only loads", () => {
  const f = kelpFixture();
  const [first, second] = f.tanks as [string, string];
  const a = nextRunner(install(f.s, first));
  const later = install(a, second);
  const b = nextRunner(later);
  expect(b.pendingChoice).toBeUndefined();
  expect(bits(b, first)).toBe(0);
  expect(bits(b, second)).toBe(1);
  expect(b.runner.credits).toBe(later.runner.credits + 1);
  assertReplay(later, b);
});

it("when Corp actually trashes another resource, all still-installed tanks leave; a tank leaving by itself doesn't trash twice", () => {
  const f = kelpFixture();
  const [first, second] = f.tanks as [string, string];
  const twice = install(install(install(f.s, first), second), f.ordinary);
  twice.runner.tags = 1;
  const corp = toCorp(twice);
  const paired = corpTrash(corp, f.ordinary);
  expect(paired.runner.heap).toEqual(
    expect.arrayContaining([first, second, f.ordinary]),
  );
  assertReplay(corp, paired);
  const firstIsCause = corpTrash(corp, first);
  expect(firstIsCause.runner.heap.filter((id) => id === first)).toHaveLength(1);
  expect(firstIsCause.runner.heap).toContain(second);
  expect(firstIsCause.runner.rig.resources).toContain(f.ordinary);
  assertReplay(corp, firstIsCause);
});

it("returning a different installed resource to grip is a real departure, not just a trash trigger", () => {
  const f = kelpFixture();
  const tank = f.tanks[0]!;
  const corp = toCorp(install(install(f.s, tank), f.returnable));
  const returned = apply(
    corp,
    offer(
      corp,
      "corp",
      (a) =>
        a.type === "trigger_ability" &&
        a.source === f.returnable &&
        a.payload?.abilityKind === "corp_return_installed_runner_resource",
    ),
  );
  expect(returned.runner.grip).toContain(f.returnable);
  expect(returned.runner.heap).not.toContain(f.returnable);
  expect(returned.runner.heap).toContain(tank);
  assertReplay(corp, returned);
});

it("a concealed resource can trigger the Tank without publishing the cause identity in the Tank receipt", async () => {
  const { getPlayerView } = await import("../../../packages/engine/src/index");
  const { moveRunnerCardToGrip } =
    await import("../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures");
  const f = kelpFixture();
  const tank = f.tanks[0]!;
  const hidden = moveRunnerCardToGrip(f.s, 203);
  const withHidden = install(install(f.s, tank), hidden);
  withHidden.runner.tags = 1;
  const corp = toCorp(withHidden);
  expect(JSON.stringify(getPlayerView(corp, "corp"))).not.toContain(
    "Mercenary Subcontract",
  );
  const moved = apply(
    corp,
    offer(
      corp,
      "corp",
      (a) =>
        a.type === "trash_resource" && a.payload?.hiddenRunnerResource === true,
    ),
  );
  expect(moved.runner.heap).toContain(tank);
  const receipt = getPlayerView(moved, "corp")
    .publicEvents.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .find(
      (e) =>
        e.reason === "another_runner_resource_left_play" &&
        e.cardDefinitionId === 1055,
    );
  expect(receipt).toBeDefined();
  expect(receipt?.sourceDefinitionId).toBeUndefined();
  expect(receipt?.sourceCardInstanceId).toBeUndefined();
  assertReplay(corp, moved);
});
