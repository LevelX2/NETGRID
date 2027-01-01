import { expect, it } from "vitest";
import {
  applyAction,
  createGame,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../index";
import { maintenanceDeparturePosition } from "../../test-fixtures/maintenance-departure-order";
import {
  addRunnerFixtureGripCard,
  installPreparedRunnerFixtureCard,
} from "../../test-fixtures/runner-fixture-setup";
import {
  apply,
  applyChoice,
  applyChoices,
  toRunnerTurn,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../test-fixtures/mechanic-smoke-fixtures";

// U58 prepared position with both original repair targets retained; all
// installations and legal actions use the actual native entry point.
function preparedFunding(
  targetCount: 1 | 2 | 3 | 4 | 5,
  rezzedIce = true,
  wearCopies: 0 | 1 | 2 = 2,
  sourceDefinition = 715,
  bonus = false,
) {
  const f = maintenanceDeparturePosition(wearCopies, false, bonus);
  let state = f.state;
  state.cardInstances[f.ice]!.rezzed = rezzedIce;
  state.cardInstances[f.ice]!.faceup = rezzedIce;
  if (targetCount === 1) delete state.cardInstances[f.targets[1]!]!.maintenance;
  for (let n = 2; n < targetCount; n++) {
    const id = addRunnerFixtureGripCard(state, 689, "u62-extra-target-" + n);
    state = installPreparedRunnerFixtureCard(state, id);
    state.cardInstances[id]!.maintenance = true;
    f.targets.push(id);
  }
  const kit = addRunnerFixtureGripCard(
    state,
    sourceDefinition,
    "u58-just-in-case",
  );
  return { ...f, state, kit };
}
function kitInstall(f: ReturnType<typeof preparedFunding>) {
  const before = hashState(f.state);
  const install = getLegalActions(f.state, "runner").find(
    (a) => a.type === "install_card" && a.source === f.kit,
  )!;
  expect(install).toBeDefined();
  expect(hashState(f.state)).toBe(before);
  const state = apply(
    f.state,
    "runner",
    (a) => a.actionId === install.actionId,
  );
  expect(
    getLegalActions(state, "runner").filter((a) => a.type === "repair_card")
      .length,
  ).toBeGreaterThan(0);
  return { install, state };
}
it.each([1, 2] as const)(
  "U58 prepared %s target(s): 715 offer and native installation before 1259/398 do not abort",
  (count) => {
    const f = preparedFunding(count);
    kitInstall(f);
  },
);

it("two targets with wear source but no rezzed ICE must allow automatic closure and genuine funded prefix", () => {
  const f = preparedFunding(2, false);
  const { install } = kitInstall(f);
  const quote = install.runnerNormalMaintenancePreparationQuote!;
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw Error("missing actual automatic prefix");
  expect(
    quote.fundingOptions.some((option) => option.repairTargetIds.length === 2),
  ).toBe(true);
});
it("same two-target wear boundary in existing Pit Crew discount prefix", () => {
  const f = preparedFunding(2, true, 2, 677);
  const { install } = kitInstall(f);
  expect(install.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "repair_response_required",
  });
});

it("real optional maintenance bonus-run decision excludes another repair until answered", () => {
  const f = preparedFunding(2, false, 0, 715, true);
  const { install, state } = kitInstall(f);
  const repaired = apply(
    state,
    "runner",
    (a) => a.type === "repair_card" && a.source === f.targets[0],
  );
  expect(repaired.runnerTurnFlags?.bonusRunPending).toBe(true);
  expect(
    getLegalActions(repaired, "runner").some((a) => a.type === "repair_card"),
  ).toBe(false);
  expect(install.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "repair_response_required",
  });
  const declined = apply(
    repaired,
    "runner",
    (a) => a.payload?.runnerAbility === "decline_optional_bonus_run",
  );
  expect(
    getLegalActions(declined, "runner").some(
      (a) => a.type === "repair_card" && a.source === f.targets[1],
    ),
  ).toBe(true);
});

import type { GameState } from "@netgrid/shared";
import { runnerMaintenancePayment } from "@netgrid/shared";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import {
  hiddenTwin,
  playerOutput,
} from "../../test-fixtures/hidden-information-twin";
function assertReplay(initial: GameState, final: GameState) {
  const r = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(r.ok).toBe(true);
  expect(hashState(r.state)).toBe(hashState(final));
  expect(r.state.randomDrawRecords).toEqual(final.randomDrawRecords);
  expect(final.eventLog.slice(0, initial.eventLog.length)).toEqual(
    initial.eventLog,
  );
  const replayedIds = final.eventLog
    .slice(Math.max(0, initial.eventLog.length - 1))
    .map((e) => e.eventId);
  expect(r.state.eventLog.map((e) => e.eventId)).toEqual(replayedIds);
  for (const side of ["runner", "corp"] as const) {
    // replayEvents starts with the checkpoint's last event as anchor and
    // retains its exact replayed suffix. All other view/offer fields and
    // the anchor plus public suffix must match, without inventing history.
    const actual = playerOutput(final, side);
    expect(playerOutput(r.state, side)).toEqual({
      view: {
        ...actual.view,
        publicEvents: actual.view.publicEvents.filter((e) =>
          replayedIds.includes(e.eventId),
        ),
      },
      offer: {
        ...actual.offer,
        publicEvents: actual.offer.publicEvents.filter((e) =>
          replayedIds.includes(e.eventId),
        ),
      },
    });
  }
}
function repairWith(state: GameState, target: string, kitId?: string) {
  const offer = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "repair_card" &&
      a.source === target &&
      (!kitId ||
        runnerMaintenancePayment(a)?.sources.some(
          (p) => p.sourceCardId === kitId && p.amount === 2,
        )),
  )!;
  expect(offer).toBeDefined();
  return offer;
}
it("auto-closed wear sources leave a complete two-repair native funding witness, actual costs and visible board", () => {
  const f = preparedFunding(2, false);
  const firstHidden = f.state.corp.rd[0]!;
  const secondHidden = f.state.corp.rd.find(
    (id) =>
      f.state.cardInstances[id]!.definitionId !==
      f.state.cardInstances[firstHidden]!.definitionId,
  )!;
  expect(f.state.cardInstances[secondHidden]!.definitionId).not.toBe(
    f.state.cardInstances[firstHidden]!.definitionId,
  );
  const twin = hiddenTwin(f.state, firstHidden, secondHidden);
  expect(playerOutput(twin, "runner")).toEqual(playerOutput(f.state, "runner"));
  const before = hashState(f.state),
    { install, state } = kitInstall(f);
  const quote = install.runnerNormalMaintenancePreparationQuote!;
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw Error("incomplete");
  const twinQuote = getLegalActions(twin, "runner").find(
    (a) => a.source === f.kit && a.type === "install_card",
  )!.runnerNormalMaintenancePreparationQuote;
  expect(twinQuote).toEqual(quote);
  for (const side of ["runner", "corp"] as const)
    expect(
      playerOutput(f.state, side).offer.legalActions.some(
        (a) => "runnerNormalMaintenancePreparationQuote" in a,
      ),
    ).toBe(false);
  expect(hashState(f.state)).toBe(before);
  const first = repairWith(state, f.targets[0]!, f.kit);
  expect(runnerMaintenancePayment(first)).toMatchObject({
    poolCredits: 0,
    sources: [{ sourceCardId: f.kit, amount: 2 }],
  });
  const afterFirst = apply(
    state,
    "runner",
    (a) => a.actionId === first.actionId,
  );
  expect(afterFirst.pendingNormalMaintenanceFollowup).toBeUndefined();
  expect(afterFirst.pendingChoice).toBeUndefined();
  expect(afterFirst.runner.heap).toContain(f.kit);
  expect(afterFirst.cardInstances[f.targets[0]!]!.maintenance).toBeUndefined();
  expect(afterFirst.runner.credits).toBe(state.runner.credits);
  expect(afterFirst.runner.clicks).toBe(state.runner.clicks - 1);
  const second = repairWith(afterFirst, f.targets[1]!);
  expect(
    runnerMaintenancePayment(second)?.poolCredits ??
      second.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0),
  ).toBe(2);
  const final = apply(
    afterFirst,
    "runner",
    (a) => a.actionId === second.actionId,
  );
  expect(final.runner.credits).toBe(state.runner.credits - 2);
  expect(final.runner.clicks).toBe(state.runner.clicks - 2);
  expect(final.cardInstances[f.targets[1]!]!.maintenance).toBeUndefined();
  const option = quote.fundingOptions.find(
    (o) =>
      o.repairTargetIds.join(",") === f.targets.join(",") &&
      o.targetCardId === f.targets[0] &&
      o.repairCost.poolCredits === 2 &&
      o.fundingSourceCredits === 2,
  )!;
  expect(option).toBeDefined();
  expect(option.repairCost).toEqual({ clicks: 2, credits: 4, poolCredits: 2 });
  expect(option.boardStateVersion).toBe(final.stateVersion);
  expect(option.clicksAfterPreparation).toBe(final.runner.clicks);
  expect(option.prepared).toEqual(visibleRunnerRunContinuationBoard(final));
  for (const id of [firstHidden, secondHidden])
    expect(JSON.stringify(quote)).not.toContain(JSON.stringify(id));
  const stale = applyAction(final, {
    matchId: final.matchId,
    side: "runner",
    actionId: first.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(stale.ok).toBe(false);
  expect(hashState(stale.state)).toBe(hashState(final));
  assertReplay(f.state, final);
});
it.each([true, false])(
  "actual wear choices interrupt, then remaining repair and new quote are current (take=%s)",
  (take) => {
    const f = preparedFunding(2, true);
    const secondKit = addRunnerFixtureGripCard(f.state, 715, "u62-second-kit");
    const { install, state } = kitInstall(f);
    expect(install.runnerNormalMaintenancePreparationQuote).toMatchObject({
      complete: false,
      reason: "repair_response_required",
    });
    const first = repairWith(state, f.targets[0]!, f.kit);
    let after = apply(state, "runner", (a) => a.actionId === first.actionId);
    for (const source of [...f.wear].sort()) {
      expect(after.pendingChoice?.sourceCardInstanceId).toBe(source);
      expect(after.pendingChoice?.options.map((o) => o.id).sort()).toEqual(
        [f.ice, "decline"].sort(),
      );
      expect(
        getLegalActions(after, "runner").every(
          (a) => a.type === "resolve_choice",
        ),
      ).toBe(true);
      after = applyChoice(after, "runner", take ? f.ice : "decline");
    }
    expect(after.pendingNormalMaintenanceFollowup).toBeUndefined();
    expect(after.runner.clicks).toBe(state.runner.clicks - 1);
    expect(after.runner.credits).toBe(state.runner.credits);
    expect(after.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(
      take ? 4 : 0,
    );
    expect(after.runner.heap.filter((id) => f.wear.includes(id))).toHaveLength(
      take ? 2 : 0,
    );
    const fresh = getLegalActions(after, "runner");
    expect(
      fresh.some((a) => a.type === "repair_card" && a.source === f.targets[1]),
    ).toBe(true);
    const secondOffer = fresh.find(
      (a) => a.type === "install_card" && a.source === secondKit,
    )!;
    expect(secondOffer.runnerNormalMaintenancePreparationQuote?.complete).toBe(
      take,
    );
    if (take)
      expect(after.runner.heap.filter((id) => id === f.kelp)).toHaveLength(1);
    assertReplay(f.state, after);
  },
);
it.each([true, false])(
  "real mandatory hardware-trash prevention interrupts quote and reopens actual repairs (prevent=%s)",
  (prevent) => {
    const f = preparedFunding(2, false);
    let prepared = f.state;
    for (const [definition, id] of [
      [1259, "u62-wutech"],
      [398, "u62-umbrella"],
    ] as const) {
      addRunnerFixtureGripCard(prepared, definition, id);
      prepared = installPreparedRunnerFixtureCard(prepared, id);
    }
    const bound = kitInstall({ ...f, state: prepared });
    expect(bound.install.runnerNormalMaintenancePreparationQuote).toMatchObject(
      { complete: false, reason: "repair_response_required" },
    );
    const repair = repairWith(bound.state, f.targets[0]!, f.kit);
    let after = apply(
      bound.state,
      "runner",
      (a) => a.actionId === repair.actionId,
    );
    expect(after.runner.heap).toContain(f.kit);
    expect(after.eventModificationWindow).toBeDefined();
    const candidate = after.eventModificationWindow!.candidates.find(
      (c) =>
        c.sourceRef.kind === "card" &&
        c.sourceRef.instanceId === "u62-umbrella",
    )!;
    expect(candidate.preventedTrashTargetIds).toContain("u62-wutech");
    after = applyChoice(
      after,
      "runner",
      prevent ? candidate.candidateId : "pass",
    );
    if (prevent && after.pendingChoice) {
      const option = after.pendingChoice.options.find(
        (o) => o.value === "u62-wutech" || o.id === "u62-wutech",
      )!;
      expect(option).toBeDefined();
      after = applyChoice(after, "runner", option.id);
    }
    expect(after.eventModificationWindow).toBeUndefined();
    expect(after.pendingChoice).toBeUndefined();
    expect(after.pendingNormalMaintenanceFollowup).toBeUndefined();
    expect(after.runner.heap.includes("u62-wutech")).toBe(!prevent);
    expect(after.runner.heap.includes("u62-umbrella")).toBe(prevent);
    expect(after.runner.credits).toBe(bound.state.runner.credits);
    expect(after.runner.clicks).toBe(bound.state.runner.clicks - 1);
    expect(after.runner.coreDamage).toBe(bound.state.runner.coreDamage);
    expect(after.runner.grip).toEqual(bound.state.runner.grip);
    expect(after.randomDrawRecords).toEqual(bound.state.randomDrawRecords);
    const second = repairWith(after, f.targets[1]!);
    const final = apply(after, "runner", (a) => a.actionId === second.actionId);
    expect(final.cardInstances[f.targets[1]!]!.maintenance).toBeUndefined();
    assertReplay(prepared, final);
  },
);
it("real funding and discount prefixes keep depth three and explicit 64-visit budget", () => {
  const four = preparedFunding(4, false, 0, 677);
  const fourOffer = getLegalActions(four.state, "runner").find(
    (a) => a.type === "install_card" && a.source === four.kit,
  )!;
  const q = fourOffer.runnerNormalMaintenancePreparationQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  expect(q.discountOptions?.some((o) => o.repairTargetIds.length === 3)).toBe(
    true,
  );
  expect(q.discountOptions?.every((o) => o.repairTargetIds.length <= 3)).toBe(
    true,
  );
  const five = preparedFunding(5, false, 0, 677);
  const fiveOffer = getLegalActions(five.state, "runner").find(
    (a) => a.type === "install_card" && a.source === five.kit,
  )!;
  expect(fiveOffer.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "preparation_budget_exhausted",
  });
  const three = preparedFunding(3, false, 0);
  const pit = addRunnerFixtureGripCard(three.state, 677, "u62-bound-pit");
  const discounted = installPreparedRunnerFixtureCard(three.state, pit);
  discounted.runner.credits = 1; // controlled available pool; 2 hosted + 1 ordinary
  const fund = kitInstall({ ...three, state: discounted }).install
    .runnerNormalMaintenancePreparationQuote!;
  expect(fund.complete).toBe(true);
  if (!fund.complete) throw Error(fund.reason);
  expect(
    fund.fundingOptions.some(
      (o) =>
        o.repairTargetIds.length === 3 &&
        o.repairCost.credits === 3 &&
        o.fundingSourceCredits === 2,
    ),
  ).toBe(true);
  expect(fund.fundingOptions.every((o) => o.repairTargetIds.length <= 3)).toBe(
    true,
  );
  const budget = preparedFunding(5, false, 0);
  const budgetOffer = getLegalActions(budget.state, "runner").find(
    (a) => a.type === "install_card" && a.source === budget.kit,
  )!;
  expect(budgetOffer.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "preparation_budget_exhausted",
  });
});
it("insufficient or exhausted clicks keep only actually payable repairs", () => {
  const f = preparedFunding(2, false, 0);
  f.state.runner.clicks = 1;
  const offer = getLegalActions(f.state, "runner").find(
    (a) => a.type === "install_card" && a.source === f.kit,
  )!;
  expect(offer.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: true,
    fundingOptions: [],
  });
  const g = preparedFunding(2, false, 0);
  g.state.runner.credits = 0;
  const installed = kitInstall(g).state;
  const first = repairWith(installed, g.targets[0]!, g.kit);
  const after = apply(
    installed,
    "runner",
    (a) => a.actionId === first.actionId,
  );
  expect(after.runner.credits).toBe(0);
  expect(after.runner.heap).toContain(g.kit);
  expect(
    getLegalActions(after, "runner").some(
      (a) => a.type === "repair_card" && a.source === g.targets[1],
    ),
  ).toBe(false);
  assertReplay(g.state, after);
});

it("bounded ordinary keep setup: actual Mailbox Zero overloads lead to a funded two-repair quote", () => {
  // A small explicit test deck; no hand/rig/click/maintenance mutation and
  // no simulation of full matches. The bounded seed screen is setup-only.
  const runnerDeck = {
    ...ONR_V1_1_2K_RUNNER_DECK,
    id: "u62-regular-test",
    cards: [
      { id: 689, quantity: 3 },
      { id: 715, quantity: 3 },
      { id: 1257, quantity: 3 },
      { id: 595, quantity: 6 },
    ],
  };
  // The retained setup-only screen found the first matching seed at 14.
  const initial = createGame({
    seed: "u62-regular-14",
    runnerDeck,
    corpDeck: ONR_V1_1_2K_CORP_DECK,
  });
  const initialDefinitions = initial.runner.grip.map(
    (id) => initial.cardInstances[id]!.definitionId,
  );
  expect(initialDefinitions.filter((id) => id === 689)).toHaveLength(2);
  expect(initialDefinitions).toContain(715);
  expect(initialDefinitions).toContain(1257);
  let s = applyChoice(initial, "runner", "keep");
  s = applyChoice(s, "corp", "keep");
  s = toRunnerTurn(s);
  const ids = s.runner.grip
    .filter((id) => s.cardInstances[id]!.definitionId === 689)
    .slice(0, 2);
  const kit = s.runner.grip.find(
    (id) => s.cardInstances[id]!.definitionId === 715,
  )!;
  const wear = s.runner.grip.find(
    (id) => s.cardInstances[id]!.definitionId === 1257,
  )!;
  for (const id of ids)
    s = apply(s, "runner", (a) => a.type === "install_card" && a.source === id);
  for (const id of ids)
    s = apply(
      s,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === id,
    );
  expect(ids.every((id) => s.cardInstances[id]!.maintenance)).toBe(true);
  s = apply(s, "runner", (a) => a.type === "end_turn");
  while (s.pendingChoice?.source === "discard_phase") {
    const options = s.pendingChoice.options
      .filter((o) => o.value !== kit && o.value !== wear)
      .slice(0, s.pendingChoice.minSelections)
      .map((o) => o.id);
    expect(options).toHaveLength(s.pendingChoice.minSelections);
    s = applyChoices(s, "runner", options);
  }
  s = toRunnerTurn(s);
  expect(s.runner.grip).toContain(kit);
  expect(s.runner.grip).toContain(wear);
  s = apply(s, "runner", (a) => a.type === "install_card" && a.source === wear);
  const quote = getLegalActions(s, "runner").find(
    (a) => a.type === "install_card" && a.source === kit,
  )!;
  expect(quote.runnerNormalMaintenancePreparationQuote?.complete).toBe(true);
  if (!quote.runnerNormalMaintenancePreparationQuote?.complete)
    throw Error("no native quote");
  expect(
    quote.runnerNormalMaintenancePreparationQuote.fundingOptions.some(
      (o) => o.repairTargetIds.length === 2,
    ),
  ).toBe(true);
  s = apply(s, "runner", (a) => a.actionId === quote.actionId);
  s = apply(
    s,
    "runner",
    (a) => a.actionId === repairWith(s, ids[0]!, kit).actionId,
  );
  s = apply(
    s,
    "runner",
    (a) => a.type === "repair_card" && a.source === ids[1],
  );
  expect(ids.every((id) => !s.cardInstances[id]!.maintenance)).toBe(true);
  expect(s.runner.heap).toContain(kit);
  assertReplay(initial, s);
});

it("actual two-pool shared funding consumes exact hosted and pool contributions across repairs", () => {
  const f = preparedFunding(2, false, 0);
  const existing = addRunnerFixtureGripCard(f.state, 715, "u62-existing-kit");
  const prepared = installPreparedRunnerFixtureCard(f.state, existing);
  // Prepared remaining-pool position after previous spend, not a played history.
  prepared.cardInstances[existing]!.counters!.bit = 1;
  prepared.runner.credits = 1;
  const { install, state } = kitInstall({ ...f, state: prepared });
  const quote = install.runnerNormalMaintenancePreparationQuote!;
  expect(quote.complete).toBe(true);
  if (!quote.complete) throw Error(quote.reason);
  const first = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "repair_card" &&
      a.source === f.targets[0] &&
      runnerMaintenancePayment(a)?.sources.filter((p) => p.amount === 1)
        .length === 2,
  )!;
  expect(first).toBeDefined();
  const after = apply(state, "runner", (a) => a.actionId === first.actionId);
  expect(after.runner.heap).toContain(existing);
  expect(after.cardInstances[f.kit]!.counters?.bit).toBe(1);
  expect(after.runner.credits).toBe(1);
  const second = repairWith(after, f.targets[1]!);
  expect(runnerMaintenancePayment(second)).toMatchObject({
    poolCredits: 1,
    sources: [{ sourceCardId: f.kit, amount: 1 }],
  });
  const final = apply(after, "runner", (a) => a.actionId === second.actionId);
  expect(final.runner.heap).toContain(f.kit);
  expect(final.runner.credits).toBe(0);
  expect(final.runner.clicks).toBe(state.runner.clicks - 2);
  const option = quote.fundingOptions.find(
    (o) =>
      o.repairTargetIds.join(",") === f.targets.join(",") &&
      o.targetCardId === f.targets[0] &&
      o.fundingSourceCredits === 2 &&
      o.repairCost.poolCredits === 1,
  )!;
  expect(option).toBeDefined();
  expect(option.repairCost).toEqual({ clicks: 2, credits: 4, poolCredits: 1 });
  expect(option.prepared).toEqual(visibleRunnerRunContinuationBoard(final));
  assertReplay(prepared, final);
});
