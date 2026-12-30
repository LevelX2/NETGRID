import { afterEach, expect, it, vi } from "vitest";
import * as transferRules from "../../ability-engine/strength-transfer-rule";
import { applyStrengthCounterTransfer } from "../../game/run/strength-counter-transfer";
import { getLegalActions, getPlayerView, hashState } from "../../index";
import { addAllAtOnceGripCard } from "../../test-fixtures/all-at-once-fixture";
import {
  encounterIce,
  breakCurrentSubroutine,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  offer,
  passed,
  target,
  response,
  assertReplay,
} from "../../../../../tests/chrysalid-matrix/chinese-finger-puzzle/fixture";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import { visibleRunnerRunContinuationBoard } from "../../game/view/runner-run-continuation-board";
import { assertStrengthCounterTransferRule } from "@netgrid/cards/engine";
afterEach(() => vi.restoreAllMocks());
it("rejects invalid quantities, strengths and prices at the shared Engine/Planning contract", () => {
  const rule = transferRules.strengthTransferRule(1021)!;
  for (const invalid of [
    { ...rule, removeAmount: 0 },
    { ...rule, transferAmount: 1.5 },
    { ...rule, alternatives: { ...rule.alternatives, credits: -1 } },
    { ...rule, counterEffect: { ...rule.counterEffect, amountPerCounter: 0 } },
  ])
    expect(() => assertStrengthCounterTransferRule(invalid)).toThrow(
      "STRENGTH_TRANSFER_RULE_INVALID",
    );
});
it("rederives relative ICE, dynamic damage and a natively hosted breaker after source removal and transfer", () => {
  let s = fixture([]).before;
  const source = s.corp.servers.find((x) => x.id === "rd")!.ice[0]!;
  const dog = addRezzedCorpIceForTest(s, 79, "rd", "relative-receiver");
  s.corp.servers.find((x) => x.id === "rd")!.ice.reverse();
  const host = addAllAtOnceGripCard(s, 213, "puzzle-afreet");
  s = apply(
    s,
    offer(s, "runner", "install_card", (a) => a.source === host),
  );
  const breaker = addAllAtOnceGripCard(s, 228, "puzzle-hosted-breaker");
  s = apply(
    s,
    offer(
      s,
      "runner",
      "install_card",
      (a) => a.source === breaker && a.payload?.hostOnCardId === host,
    ),
  );
  s = encounterIce(s, "rd", 1021);
  s.cardInstances[source]!.counters = { puzzle: 1 };
  const before = structuredClone(s);
  const dogRef = s.cardInstances[dog]!.publicInstallation;
  expect(dogRef).toBeDefined();
  expect(dogRef).not.toBe(dog);
  const currentDog = getPlayerView(s, "runner")
    .servers.find((x) => x.id === "rd")!
    .ice.find((x) => x.instanceId === dogRef)!;
  expect(currentDog.effectiveRunQuote?.effectiveStrength).toBe(1);
  expect(
    currentDog.effectiveRunQuote?.subroutines.find(
      (x) => x.type === "do_damage",
    )?.amount,
  ).toBe(1);
  s = target(passed(s));
  const accept = offer(
      s,
      "runner",
      "continue_run",
      (a) => a.payload?.decision === "accept",
    ),
    q = accept.runnerRunActionQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  const projectedDog = q.after.servers
    .find((x) => x.id === "rd")!
    .ice.find((x) => x.instanceId === dog)!;
  expect(projectedDog.effectiveRunQuote?.effectiveStrength).toBe(0);
  expect(
    projectedDog.effectiveRunQuote?.subroutines.find(
      (x) => x.type === "do_damage",
    )?.amount,
  ).toBe(0);
  expect(q.after.own.rig?.find((c) => c.instanceId === breaker)).toMatchObject({
    hostedOn: host,
    strength: 3,
  });
  s = apply(s, accept);
  // Counterfactual facts retain the offer version; the real action increments it once.
  expect(q.stateVersion).toBe(s.stateVersion - 1);
  expect(q.after).toEqual(
    visibleRunnerRunContinuationBoard({ ...s, stateVersion: q.stateVersion }),
  );
  assertReplay(before, s);
});
const combinations = [0, 3, 5].flatMap((price) =>
  [1, 2].flatMap((remove) =>
    [1, 2].map((transfer) => ({ price, remove, transfer })),
  ),
);
it.each(combinations)(
  "binds independent price $price, removal $remove and transfer $transfer in offers, execution and replay",
  ({ price, remove, transfer }) => {
    const original = transferRules.strengthTransferRule,
      rule = original(1021)!;
    vi.spyOn(transferRules, "strengthTransferRule").mockImplementation((id) =>
      id === 1021
        ? {
            ...rule,
            removeAmount: remove,
            transferAmount: transfer,
            alternatives: { ...rule.alternatives, credits: price },
          }
        : original(id),
    );
    const f = fixture();
    const before = structuredClone(f.state);
    const s = target(passed(f.state)),
      receipt = s.strengthCounterTransfer!,
      id = receipt.targetId!;
    expect(receipt.sourceCardInstanceId).toBe(f.ice);
    expect(receipt.serverId).toBe("rd");
    expect(receipt.usedBreakerIds).toContain(id);
    expect(s.runner.rig.programs).toContain(id);
    expect(s.cardInstances[id]?.counters?.puzzle ?? 0).toBe(0);
    expect(s.cardInstances[f.ice]!.counters?.puzzle ?? 0).toBe(2 - remove);
    expect(s.cardInstances[f.ice]!.zone.zone).toBe(
      remove === 2 ? "archives" : "serverIce",
    );
    const pay = offer(
      s,
      "runner",
      "continue_run",
      (a) => a.payload?.decision === "pay",
    );
    expect(pay.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(price);
    expect(pay.runnerRunActionQuote).toMatchObject({
      complete: true,
      price,
      payment: { normalCreditsSpent: price },
    });
    const belowPrice = structuredClone(s);
    belowPrice.runner.credits = Math.max(0, price - 1);
    expect(
      getLegalActions(belowPrice, "runner").some(
        (a) => a.payload?.decision === "pay",
      ),
    ).toBe(price === 0);
    const wrong = structuredClone(pay);
    wrong.payload!.paymentAmount = price + 1;
    expect(() =>
      applyStrengthCounterTransfer(structuredClone(s), wrong),
    ).toThrow("STRENGTH_TRANSFER_BINDING_CHANGED");
    const paid = apply(s, pay);
    expect(paid.runner.credits).toBe(s.runner.credits - price);
    expect(paid.cardInstances[id]!.counters?.puzzle ?? 0).toBe(0);
    assertReplay(before, paid);
    const accepted = response(s, "accept");
    expect(accepted.runner.credits).toBe(s.runner.credits);
    expect(accepted.runner.rig.programs).toEqual(s.runner.rig.programs);
    for (const other of s.runner.rig.programs.filter((programId) => programId !== id)) {
      expect(accepted.cardInstances[other]?.counters).toEqual(s.cardInstances[other]?.counters);
    }
    expect(accepted.cardInstances[id]!.counters?.puzzle).toBe(transfer);
    expect(
      getPlayerView(accepted, "runner").own.rig!.find(
        (c) => c.instanceId === id,
      )!.strength,
    ).toBe(5 - transfer);
    assertReplay(before, accepted);
  },
);
it.each([
  [3, 2, 5],
  [3, 6, 6],
  [5, 2, 5],
  [5, 6, 6],
] as const)(
  "preserves price %i and source/target bindings through hidden payment support (Swiss payout %i)",
  (price, payout, balance) => {
    const original = transferRules.strengthTransferRule,
      rule = original(1021)!;
    vi.spyOn(transferRules, "strengthTransferRule").mockImplementation((id) =>
      id === 1021
        ? { ...rule, alternatives: { ...rule.alternatives, credits: price } }
        : original(id),
    );
    let s = fixture([228]).before;
    const swiss = addAllAtOnceGripCard(s, 210, "puzzle-payment-support");
    s = apply(
      s,
      offer(s, "runner", "install_card", (a) => a.source === swiss),
    );
    s = breakCurrentSubroutine(encounterIce(s, "rd", 1021), 228, 0);
    const originalBreak = s.runnerCostPenaltySupportWindow!.originalActionId;
    s = apply(
      s,
      offer(
        s,
        "runner",
        "break_subroutine",
        (a) => a.actionId === originalBreak,
      ),
    );
    s = target(apply(s, offer(s, "runner", "continue_run")));
    s.runner.credits = 3;
    const before = structuredClone(s),
      pay = offer(
        s,
        "runner",
        "continue_run",
        (a) => a.payload?.decision === "pay",
      );
    expect(pay.runnerRunActionQuote).toMatchObject({
      complete: false,
      reason: "payment_support_choice",
      price,
    });
    expect(JSON.stringify(getPlayerView(s, "corp"))).not.toContain(
      "Swiss Bank Account",
    );
    expect(hashState(s)).toBe(hashState(before));
    s = apply(s, pay);
    expect(s.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: pay.actionId,
      amountDue: price,
    });
    s = apply(
      s,
      offer(
        s,
        "runner",
        "activated_card_ability",
        (a) => a.source === swiss && a.payload?.gainCreditsAmount === payout,
      ),
    );
    expect(s.runner.credits).toBe(balance);
    const continuation = getLegalActions(s, "runner").find(
      (a) => a.actionId === pay.actionId,
    )!;
    expect(continuation).toBeDefined();
    expect(continuation.runnerRunActionQuote).toMatchObject({
      complete: true,
      price,
      payment: { normalCreditsSpent: price },
    });
    s = apply(s, continuation);
    expect(s.runner.credits).toBe(balance - price);
    expect(s.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(s.strengthCounterTransfer).toBeUndefined();
    expect(s.runner.heap).toContain(swiss);
    assertReplay(before, s);
  },
);
it("completes the triggered transfer before a forced encounter-end jack-out consumes run-only funds", () => {
  const f = fixture();
  f.state.run!.forceJackOutAfterEncounterSourceId = f.ice;
  f.state.run!.badPublicityCredits = 5;
  const before = structuredClone(f.state);
  let s = target(passed(f.state));
  expect(s.run).toBeDefined();
  expect(
    offer(s, "runner", "continue_run", (a) => a.payload?.decision === "pay")
      .runnerRunActionQuote,
  ).toMatchObject({
    complete: true,
    condition: "after_current_action_costs_and_effects_before_run_continuation",
    continuation: "forced_jack_out",
    payment: { badPublicityCreditsSpent: 3 },
  });
  const credits = s.runner.credits;
  s = response(s, "pay");
  expect(s.run).toBeUndefined();
  expect(s.runner.credits).toBe(credits);
  expect(s.strengthCounterTransfer).toBeUndefined();
  assertReplay(before, s);
});
