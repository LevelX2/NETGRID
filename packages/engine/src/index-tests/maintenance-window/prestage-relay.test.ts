import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  applyAction,
} from "../../index";
import { cardSpec } from "../../../../cards/src/specs/maintenance-window/mw_c72_prestage-relay.card-spec";
import { assertCardSpecContract } from "../../../../cards/src/index";
import { quoteCorpRezCost } from "../../game/payment/corp-rez-cost";
import { prepareNextInnerIceRezDiscount } from "../../mechanics/next-approach-rez-discount";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { publicNextApproachRezDiscountChanges } from "../../game/events/public-next-approach-rez-discount-context";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { putCorpIceOnServer } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  base,
  encounter,
  resolveRelay,
  approachTarget,
  apply,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/prestage-relay/fixture";

it("registers the approved bilingual card and all normal paid HQ positions", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(1249);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c72",
    collectorNumber: "MW-C72",
    rarity: "uncommon",
  });
  const f = base();
  putCorpIceOnServer(f.state, "hq", 89);
  const actions = getLegalActions(f.state, "corp").filter(
    (a) =>
      a.source === f.source &&
      a.type === "install_card" &&
      a.payload?.serverId === "hq",
  );
  expect(actions.map((a) => a.payload?.iceInstallIndex)).toEqual([0, 1]);
  for (const action of actions) {
    expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
    const state = apply(f.state, action);
    expect(
      state.corp.servers.find((s) => s.id === "hq")!.ice[
        action.payload!.iceInstallIndex as number
      ],
    ).toBe(f.source);
    expect(
      getPlayerView(state, "runner")
        .servers.find((s) => s.id === "hq")!
        .ice.every((c) => !c.known),
    ).toBe(true);
    assertReplay(f.state, state);
  }
});

it.each([{ broken: [1] }, { broken: [0] }, { broken: [] }, { broken: [0, 1] }])(
  "keeps discount and end-the-run independent with $broken broken",
  ({ broken }) => {
    const f = encounter();
    const state = resolveRelay(f.state, broken);
    if (broken.includes(1)) {
      expect(state.run).toBeDefined();
      expect(state.run!.nextApproachRezDiscounts?.length ?? 0).toBe(
        broken.includes(0) ? 0 : 1,
      );
    } else expect(state.run).toBeUndefined();
  },
);

it("resolves without a neighbour and still ends the run", () => {
  const f = encounter(false);
  const state = resolveRelay(f.state, []);
  expect(state.run).toBeUndefined();
  expect(
    state.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "no_target", amount: 2 }]);
});

it("quotes, pays and consumes the exact next-approach discount with deterministic replay", () => {
  const f = encounter();
  f.state.run!.brokenSubroutineIndexes = [1];
  const before = structuredClone(f.state);
  let state = apply(f.state, offer(f.state, "runner", "continue_run"));
  expect(quoteCorpRezCost(state, f.target!).finalCredits).toBe(6);
  state = approachTarget(state, f.target!);
  expect(quoteCorpRezCost(state, f.target!).finalCredits).toBe(4);
  const hash = hashState(state);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(state, side);
    expect(JSON.stringify(view.publicEvents)).not.toContain(
      '"targetDefinitionId":89',
    );
  }
  expect(hashState(state)).toBe(hash);
  const action = offer(state, "corp", "rez_ice", (a) => a.source === f.target);
  expect(action.costs).toEqual([{ credits: 4 }]);
  const invalid = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion - 1,
  });
  expect(invalid.ok).toBe(false);
  const credits = state.corp.credits;
  state = apply(state, action);
  expect(state.corp.credits).toBe(credits - 4);
  expect(state.cardInstances[f.target!]!.rezzed).toBe(true);
  expect(state.run?.nextApproachRezDiscounts).toBeUndefined();
  expect(
    state.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "consumed", applied: 2 }]);
  assertReplay(before, state);
});

it.each([0, 2, 9])(
  "stacks a parameterized reduction %i with matching subtype discounts, minimum zero",
  (amount) => {
    const f = encounter();
    // Controlled generic-primitive invocation, same owner used by native subroutines.
    prepareNextInnerIceRezDiscount(f.state, f.source, amount);
    f.state.run!.brokenSubroutineIndexes = [0, 1];
    let state = apply(f.state, offer(f.state, "runner", "continue_run"));
    state = approachTarget(state, f.target!);
    const station = addRezzedCorpRootForTest(
      state,
      672,
      "hq",
      "prestage-calibration",
    );
    state.cardInstances[station]!.selectedSubtype = "sentry";
    const expected = Math.max(0, 4 - amount);
    expect(quoteCorpRezCost(state, f.target!).finalCredits).toBe(expected);
    const before = state.corp.credits;
    state = apply(
      state,
      offer(state, "corp", "rez_ice", (a) => a.source === f.target),
    );
    expect(state.corp.credits).toBe(before - expected);
    expect(state.run?.nextApproachRezDiscounts).toBeUndefined();
  },
);

it("survives source departure and checks target rez state at use rather than capture", () => {
  const f = encounter();
  Object.assign(f.state.cardInstances[f.target!]!, {
    rezzed: true,
    faceup: true,
  });
  let state = resolveRelay(f.state);
  expect(state.run!.nextApproachRezDiscounts![0]!.targetIceId).toBe(f.target);
  Object.assign(state.cardInstances[f.target!]!, {
    rezzed: false,
    faceup: false,
  });
  // Controlled topology change after capture: source need no longer be present.
  removeFromAllZones(state, f.source);
  state.corp.archives.push(f.source);
  state.cardInstances[f.source]!.zone = { side: "corp", zone: "archives" };
  state = approachTarget(state, f.target!);
  expect(quoteCorpRezCost(state, f.target!).finalCredits).toBe(4);
});

it("keeps the original target through an intervening ICE and forbids using it on another fort", () => {
  const f = encounter(true, 78);
  const atTarget = approachTarget(resolveRelay(f.state), f.target!);
  const other = putCorpIceOnServer(atTarget, "hq", 89);
  const server = atTarget.corp.servers.find((s) => s.id === "hq")!;
  // Controlled same-installation reordering after capture, preserving the current target position.
  server.ice = [f.target!, other, f.source];
  expect(quoteCorpRezCost(atTarget, other).finalCredits).toBe(6);
  expect(atTarget.run!.nextApproachRezDiscounts![0]!.targetIceId).toBe(
    f.target,
  );
  expect(
    quoteCorpRezCost(atTarget, f.target!).publicPayload
      .nextApproachRezDiscountApplied,
  ).toBeDefined();
  const foreign = atTarget.corp.servers.find((s) => s.id === "rd")!;
  atTarget.corp.servers.find((s) => s.id === "hq")!.ice = atTarget.corp.servers
    .find((s) => s.id === "hq")!
    .ice.filter((id) => id !== f.target);
  foreign.ice.push(f.target!);
  atTarget.cardInstances[f.target!]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "rd",
  };
  expect(
    quoteCorpRezCost(atTarget, f.target!).publicPayload
      .nextApproachRezDiscountApplied,
  ).toBeUndefined();
});

it("expires an already-rezzed target at the next approach and rejects missing geometry", () => {
  const f = encounter();
  const state = resolveRelay(f.state);
  Object.assign(state.cardInstances[f.target!]!, {
    rezzed: true,
    faceup: true,
  });
  let after = state;
  for (let n = 0; n < 4 && after.run?.nextApproachRezDiscounts; n++)
    after = apply(after, offer(after, "runner", "continue_run"));
  expect(after.run?.encounteredIceId).toBe(f.target);
  expect(after.run?.nextApproachRezDiscounts).toBeUndefined();
  expect(
    after.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "approach_ended" }]);
  const temporary = structuredClone(f.state);
  removeFromAllZones(temporary, f.source);
  expect(() => prepareNextInnerIceRezDiscount(temporary, f.source, 2)).toThrow(
    "next_approach_rez_discount_source_invalid",
  );
  expect(() =>
    prepareNextInnerIceRezDiscount(temporary, f.source, 2, undefined, {
      kind: "temporary",
    }),
  ).not.toThrow();
  expect(temporary.run?.nextApproachRezDiscounts).toBeUndefined();
  for (const amount of [-1, 0.5, NaN])
    expect(() =>
      prepareNextInnerIceRezDiscount(f.state, f.source, amount),
    ).toThrow();
});

it.each([78, 97])(
  "carries a saturating discount through variable rez %i and its native payment",
  (targetId) => {
    const f = encounter(true, targetId);
    prepareNextInnerIceRezDiscount(f.state, f.source, 15);
    let state = approachTarget(resolveRelay(f.state, [0, 1]), f.target!);
    state.corp.credits = 0;
    const action = offer(
      state,
      "corp",
      "rez_ice",
      (a) => a.source === f.target && a.payload?.variableRezValue === 1,
    );
    expect(action.costs).toEqual([{ credits: 0 }]);
    state = apply(state, action);
    expect(state.cardInstances[f.target!]!.rezzed).toBe(true);
    expect(state.corp.credits).toBe(0);
    expect(
      state.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
    ).toMatchObject([{ status: "consumed" }]);
  },
);

it("retains the discount through the optional hosted-credit payment and consumes it exactly once", () => {
  const f = encounter();
  let state = approachTarget(resolveRelay(f.state), f.target!);
  const pool = addRezzedCorpRootForTest(state, 657, "r20", "prestage-reserve");
  state.cardInstances[pool]!.counters = { bit: 5 };
  state.corp.credits = 2;
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === f.target),
  );
  expect(state.pendingChoice?.source).toBe("corp.ice_rez_payment");
  expect(state.run!.nextApproachRezDiscounts).toHaveLength(1);
  expect(state.cardInstances[f.target!]!.rezzed).toBe(false);
  expect(state.corp.credits).toBe(2);
  state = apply(state, offer(state, "corp", "resolve_choice"), {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [`ice_rez_credit:${pool}`],
    selectedOptionAmounts: [2],
  });
  expect(state.corp.credits).toBe(0);
  expect(state.cardInstances[pool]!.counters?.bit).toBe(3);
  expect(state.run?.nextApproachRezDiscounts).toBeUndefined();
  expect(
    state.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "consumed", applied: 2 }]);
  assertReplay(before, state);
});

it("expires on decline, target installation loss and run end, never saving a missed window", () => {
  const f = encounter();
  let state = approachTarget(resolveRelay(f.state), f.target!);
  state = apply(state, offer(state, "corp", "decline_rez"));
  expect(state.run?.nextApproachRezDiscounts).toBeUndefined();
  expect(
    state.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "approach_ended" }]);
  const lost = resolveRelay(f.state);
  const beforeLoss = structuredClone(lost);
  const lossAction = offer(lost, "runner", "continue_run");
  removeFromAllZones(lost, f.target!);
  expect(lost.run!.nextApproachRezDiscounts).toBeUndefined();
  expect(
    publicNextApproachRezDiscountChanges(beforeLoss, lost, lossAction),
  ).toMatchObject([{ status: "target_left", iceIndex: 0 }]);
  const ended = resolveRelay(f.state, []);
  expect(ended.run).toBeUndefined();
  expect(
    ended.eventLog.at(-1)!.publicPayload.nextApproachRezDiscountChanges,
  ).toMatchObject([{ status: "prepared" }, { status: "run_ended" }]);
});
