import { expect, it } from "vitest";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  assertReplay,
  surgeState,
  throughDamagingEncounter,
} from "../surge-suppressor/fixture";
import { prevent, preventionOption } from "./fixture";

function paired() {
  const f = surgeState({ installed: true, ice: 446, sidecar: true });
  const sidecar = installRunnerHardwareForTest(f.state, 1054);
  const connection = installRunnerResourceForTest(f.state, 382);
  return { ...f, sidecar, connection };
}

it("charges the selected Connection and defers only the one unprevented point", () => {
  const f = paired();
  const after = throughDamagingEncounter(
    f.state,
    (state) => preventionOption(state, f.connection, 2).id,
  );
  expect(after.runner.grip).toEqual(f.state.runner.grip);
  expect(after.runner.heap).toContain(f.connection);
  expect(after.cardInstances[f.sidecar]!.tapped).toBe(true);
  expect(after.deferredRunnerDamage?.debts).toEqual([
    expect.objectContaining({ sourceCardId: f.suppressor, amount: 1 }),
  ]);
  const end = apply(
    after,
    offer(after, "runner", (a) => a.type === "end_turn"),
  );
  expect(end.runner.grip).toHaveLength(f.state.runner.grip.length - 1);
  expect(end.deferredRunnerDamage).toBeUndefined();
  assertReplay(f.state, end);
});

it("can spend the Sidecar at repayment without deferring the Runner-owned balance again", () => {
  const f = paired();
  const after = throughDamagingEncounter(f.state);
  expect(after.deferredRunnerDamage?.debts[0]?.amount).toBe(3);
  const due = apply(
    after,
    offer(after, "runner", (a) => a.type === "end_turn"),
  );
  expect(due.runner.grip).toEqual(f.state.runner.grip);
  const end = prevent(due, f.connection, 2);
  expect(end.runner.grip).toHaveLength(f.state.runner.grip.length - 1);
  expect(end.runner.heap).toContain(f.connection);
  expect(end.cardInstances[f.sidecar]!.tapped).toBe(true);
  expect(end.deferredRunnerDamage).toBeUndefined();
  assertReplay(f.state, end);
});
