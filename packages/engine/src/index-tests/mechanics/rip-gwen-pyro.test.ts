import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  gwenFixture,
  gwenPyro,
} from "../../../../../tests/cards/gwen-pyro/fixture";

it("quotes and pays exactly two more on a fixed operation, not on install, rez or gain credit", () => {
  const f = gwenFixture();
  const offers = getLegalActions(f.state, "corp");
  const sale = offers.find(
    (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 2,
  )!;
  expect(sale.costs).toEqual([{ clicks: 1, credits: 3 }]);
  expect(sale.payload).toMatchObject({
    corpOperationSurchargeAmount: 2,
    corpOperationSurchargeBase: 1,
  });
  expect(
    offers
      .filter((a) => a.type !== "play_operation")
      .every((a) => a.payload?.corpOperationSurchargeAmount === undefined),
  ).toBe(true);
  const s = apply(f.state, "corp", (a) => a.actionId === sale.actionId);
  expect(s.corp.credits).toBe(7);
  expect(s.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(s.runner.credits).toBe(f.state.runner.credits);
  for (const side of ["corp", "runner"] as const)
    expect(
      getPlayerView(s, side).publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({
      corpOperationSurchargePaid: 2,
      corpOperationSurchargeDefinitionIds: String(gwenPyro),
    });
  expect(
    replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
it("adjusts the available X without inflating X itself", () => {
  const f = gwenFixture({ credits: 6, variable: true });
  const actions = getLegalActions(f.state, "corp").filter(
    (a) => a.source === f.x && a.type === "play_operation",
  );
  expect(actions.map((a) => [a.payload?.xValue, a.costs[0]?.credits])).toEqual([
    [1, 4],
    [2, 6],
  ]);
  const s = apply(f.state, "corp", (a) => a.actionId === actions[1]!.actionId);
  expect(s.corp.credits).toBe(0);
  expect(s.actionEconomy?.futureGrants?.at(-1)?.remainingTurns).toBe(2);
});
it("does not offer unaffordable taxed operations and immediately reverts to ordinary cost after a paid return", () => {
  const low = gwenFixture({ credits: 2 });
  expect(
    getLegalActions(low.state, "corp").some(
      (a) => a.source === low.sellOff && a.type === "play_operation",
    ),
  ).toBe(false);
  const f = gwenFixture({ credits: 8 });
  const s = apply(
    f.state,
    "corp",
    (a) =>
      a.source === f.gwen &&
      a.payload?.abilityKind === "corp_return_installed_runner_resource",
  );
  expect(s.corp.credits).toBe(2);
  expect(s.runner.grip).toContain(f.gwen);
  const sale = getLegalActions(s, "corp").find(
    (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 1,
  )!;
  expect(sale.costs).toEqual([{ clicks: 1, credits: 1 }]);
  expect(sale.payload?.corpOperationSurchargeAmount).toBeUndefined();
  const result = apply(s, "corp", (a) => a.actionId === sale.actionId);
  expect(result.corp.credits).toBe(3);
});
