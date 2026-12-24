import { expect, it, vi } from "vitest";
const parameters = vi.hoisted(() => ({ group: 3, price: 2 }));
vi.mock("../../card-implementations/registry", async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import("../../card-implementations/registry")
    >();
  return {
    ...original,
    CARD_IMPLEMENTATIONS: original.CARD_IMPLEMENTATIONS.map((c) =>
      !c.virusCounter?.iceRezCost
        ? c
        : {
            ...c,
            virusCounter: {
              ...c.virusCounter,
              iceRezCost: {
                ...c.virusCounter.iceRezCost,
                get perCounters() {
                  return parameters.group;
                },
                get creditsPerGroup() {
                  return parameters.price;
                },
              },
            },
          },
    ),
  };
});
import {
  onrV1Game,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { assertReplay } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { quoteCorpRezCost } from "../payment/corp-rez-cost";
import { applyAction, hashState } from "../../index";

it.each([
  { group: 3, price: 2, amount: 8 },
  { group: 2, price: 0, amount: 5 },
  { group: 4, price: 3, amount: 7 },
])(
  "natively quotes, pays and consumes groups $group at price $price, preserving the remainder",
  (p) => {
    Object.assign(parameters, p);
    let state = onrV1Game("parametric-corp-virus-rez");
    state = apply(
      state,
      offered(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    const ice = putCorpIceOnServer(state, "hq", 449);
    state.corp.credits = 50;
    const base = 1; // Data Wall printed rez price, CardSpec 449.
    expect(quoteCorpRezCost(state, ice).finalCredits).toBe(base);
    state.purgeableRunnerVirusCounters = { corp: { chaos: p.amount } };
    const before = state;
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offered(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const rez = offered(
      state,
      "corp",
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    const expected = Math.floor(p.amount / p.group) * p.price;
    expect(rez.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(
      base + expected,
    );
    const poor = structuredClone(state);
    poor.corp.credits = base + expected - 1;
    const poorBefore = hashState(poor);
    expect(applyAction(poor, {
      matchId: poor.matchId, side: "corp", actionId: rez.actionId,
      clientKnownStateVersion: poor.stateVersion,
    }).ok).toBe(false);
    expect(hashState(poor)).toBe(poorBefore);
    const credits = state.corp.credits;
    state = apply(state, rez);
    expect(state.cardInstances[ice]?.rezzed).toBe(true);
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.corp.credits).toBe(credits - base - expected);
    expect(state.purgeableRunnerVirusCounters?.corp?.chaos ?? 0).toBe(
      p.amount % p.group,
    );
    assertReplay(before, state);
  },
);
