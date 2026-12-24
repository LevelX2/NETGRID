import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  adaptekt,
  adaptektFixture,
  tycho,
} from "../../../../../tests/cards/adaptekt-2100/fixture";
const find = (s: ReturnType<typeof adaptektFixture>["state"], id: string) =>
  getLegalActions(s, "runner").find(
    (a) => a.source === id && a.type === "install_card",
  );
const install = (s: ReturnType<typeof adaptektFixture>["state"], id: string) =>
  apply(s, "runner", (a) => a.source === id && a.type === "install_card");
const price = (s: ReturnType<typeof adaptektFixture>["state"], id: string) =>
  find(s, id)?.costs[0]?.credits;
it("discounts only non-cybernetics chips, matching menu, native debit, replay and both public views", () => {
  const f = adaptektFixture();
  const before = f.targets.map((id) => price(f.state, id));
  expect(before.slice(0, 5)).toEqual([5, 5, 3, 1, 4]);
  const prepared = install(f.state, f.deck);
  expect(prepared.runner.credits).toBe(5);
  expect(runnerMemoryLimit(prepared)).toBe(runnerMemoryLimit(f.state) + 1);
  expect(f.targets.slice(0, 5).map((id) => price(prepared, id))).toEqual([
    2, 2, 0, 1, 4,
  ]);
  expect(price(prepared, f.targets[5]!)).toBe(before[5]);
  const quote = find(prepared, f.targets[1]!)!;
  const changed = structuredClone(prepared);
  changed.runner.rig.hardware = changed.runner.rig.hardware.filter(
    (id) => id !== f.deck,
  );
  changed.runner.heap.push(f.deck);
  changed.cardInstances[f.deck]!.zone = { side: "runner", zone: "heap" };
  changed.runner.credits = 2;
  const stale = applyAction(changed, {
    matchId: changed.matchId,
    side: "runner",
    actionId: quote.actionId,
    clientKnownStateVersion: changed.stateVersion,
    idempotencyKey: "stale-adaptekt",
  });
  expect(stale.ok).toBe(false);
  const next = install(prepared, f.targets[1]!);
  expect(next.runner.credits).toBe(3);
  expect(next.runner.rig.hardware).not.toContain(f.targets[0]);
  expect(next.runner.rig.hardware).toContain(f.targets[1]);
  expect(next.runner.grip).not.toContain(f.targets[1]);
  expect(next.runner.clicks).toBe(prepared.runner.clicks - 1);
  for (const side of ["corp", "runner"] as const)
    expect(
      getPlayerView(next, side).publicEvents.at(-1)!.publicPayload,
    ).toMatchObject({
      hardwareInstallDiscountAmount: 3,
      hardwareInstallDiscountPaidCredits: 2,
      hardwareInstallDiscountTargetDefinitionId: tycho,
      hardwareInstallDiscountSourceDefinitionIds: String(adaptekt),
    });
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
});

it("combines Adaptekt with the once-only Hardware Bundle rebate without creating credits", () => {
  const f = adaptektFixture(4, true);
  const start = install(f.state, f.deck);
  expect(start.runner.credits).toBe(0);
  const prep = apply(
    start,
    "runner",
    (a) => a.source === f.prep && a.type === "play_event",
  );
  const selected = prep.pendingChoice!.options.find(
    (o) =>
      o.value === f.targets[0] &&
      o.runnerInstallAction?.payload?.hardwareBundleUseDiscount,
  )!;
  const choice = getLegalActions(prep, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const next = applyAction(prep, {
    matchId: prep.matchId,
    side: "runner",
    actionId: choice.actionId,
    clientKnownStateVersion: prep.stateVersion,
    idempotencyKey: "adapt-bundle",
    selectedChoices: {
      choiceId: prep.pendingChoice!.choiceId,
      selectedOptionIds: [selected.id],
    },
  });
  if (!next.ok) throw Error(next.error.message);
  expect(next.state.runner.credits).toBe(0);
  expect(next.state.runner.rig.hardware).toContain(f.targets[0]);
  expect(next.state.pendingChoice?.options).toHaveLength(1);
  expect(
    getPlayerView(next.state, "corp").publicEvents.at(-1)!.publicPayload,
  ).toMatchObject({
    hardwareInstallDiscountAmount: 3,
    hardwareInstallBundleDiscountUsed: true,
    hardwareInstallBundleCredits: 0,
  });
});
