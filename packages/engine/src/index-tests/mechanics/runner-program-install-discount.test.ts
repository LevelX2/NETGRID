import { describe, expect, it } from "vitest";
import { runnerInstallCreditCost } from "../../game/payment/runner-install-cost";
import {
  apply,
  assertReplay,
  choice,
  definitionId,
  getLegalActions,
  moveRunnerCardToGrip,
  offered,
  runnerInitial,
  runnerCopyToGrip,
} from "../../../../../tests/maintenance-window/basic-native-batch/fixture";
describe("647 Rig Doctor native hand install", () => {
  it("quotes and pays the reduced credit price once, preserving click and MU", () => {
    const before = runnerInitial(),
      id = moveRunnerCardToGrip(before, definitionId("Corrosion"));
    const install = offered(
      before,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    const after = apply(before, install);
    expect(install.costs[0]!.credits).toBe(runnerInstallCreditCost(before, id));
    expect(after.runner.credits).toBe(
      before.runner.credits - install.costs[0]!.credits!,
    );
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed + 1);
    expect(after.runner.rig.programs).toContain(id);
    assertReplay(before, after);
  });
  it("does not discount hardware, resources, stack or heap prices", () => {
    const state = runnerInitial(),
      id = moveRunnerCardToGrip(state, definitionId("Corrosion"));
    const discounted = runnerInstallCreditCost(state, id);
    state.runner.grip = state.runner.grip.filter((x) => x !== id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    expect(runnerInstallCreditCost(state, id)).toBe(discounted + 3);
    state.runner.stack = state.runner.stack.filter((x) => x !== id);
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    expect(runnerInstallCreditCost(state, id)).toBe(discounted + 3);
    const doctor = runnerCopyToGrip(state, 647);
    expect(runnerInstallCreditCost(state, doctor)).toBe(4);
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.type === "install_card" && a.source === doctor,
      ),
    ).toBe(true);
  });
  it("floors the first install at zero but consumes the discount even if nothing was paid", () => {
    let state = runnerInitial();
    const imp = moveRunnerCardToGrip(state, definitionId("Imp"));
    expect(runnerInstallCreditCost(state, imp)).toBe(0);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === imp,
      ),
    );
    const program = moveRunnerCardToGrip(state, definitionId("Corrosion")),
      before = structuredClone(state);
    const action = offered(
      before,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === program &&
        a.payload?.hostOnCardId === imp,
    );
    expect(action.costs).toEqual([{ clicks: 1, credits: 3 }]);
    const after = apply(before, action);
    expect(after.cardInstances[program]?.hostedOn).toBe(imp);
    expect(after.runner.credits).toBe(before.runner.credits - 3);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.memoryUsed).toBe(before.runner.memoryUsed);
    assertReplay(before, after);
  });
  it("resolves Hijack's real hand-install choice with the reduced price and returns unused temporary credits", () => {
    let state = runnerInitial();
    moveRunnerCardToGrip(state, definitionId("Corrosion"));
    const eventId = moveRunnerCardToGrip(state, definitionId("Hijack"));
    state.runner.credits = 1;
    const before = structuredClone(state);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === eventId,
      ),
    );
    expect(state.pendingChoice?.source).toContain(
      "pro018_grip_install_temporary_credits",
    );
    const option = state.pendingChoice!.options.find(
      (option) =>
        typeof option.value === "string" &&
        state.cardInstances[option.value]?.definitionId ===
          definitionId("Corrosion"),
    )!;
    expect(option).toBeDefined();
    state = choice(state, option.id);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      temporaryCreditsSpent: 0,
      temporaryCreditsReturned: 3,
      installCostPaid: 0,
    });
    assertReplay(before, state);
  });
});

it("pays a second unique workshop and uses the ordinary cleanup before retaining its discount", () => {
  let state = runnerInitial();
  const existing = state.runner.rig.resources.find(
    (id) => state.cardInstances[id]!.definitionId === 647,
  )!;
  const source = runnerCopyToGrip(state, 647),
    before = structuredClone(state);
  const install = offered(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  state = apply(state, install);
  expect(state.runner.credits).toBe(before.runner.credits - 4);
  expect(state.runner.clicks).toBe(before.runner.clicks - 1);
  expect(state.pendingChoice?.source).toBe("rules.unique_cleanup");
  const keep = state.pendingChoice!.options.find((o) => o.value === source)!;
  state = choice(state, keep.id);
  expect(state.runner.heap).toContain(existing);
  expect(state.runner.rig.resources).toContain(source);
  const program = moveRunnerCardToGrip(state, definitionId("Corrosion"));
  expect(runnerInstallCreditCost(state, program)).toBe(0);
  // The next hand movement is a fixture change; replay the paid install and cleanup prefix separately.
  const replayState = choice(apply(before, install), keep.id);
  assertReplay(before, replayState);
});
